/**
 * Lazy PDF-cover and video-poster rendering for the Digital Library.
 * Rendering is throttled to keep thumbnail generation responsive on mobile.
 */
export function createThumbnailRenderer({ getAssetUrl, maxConcurrentRenders = 2 } = {}) {
    if (typeof getAssetUrl !== "function") {
        throw new TypeError("createThumbnailRenderer requires a getAssetUrl function.");
    }

    let pdfjsLibPromise = null;
    function getPdfJs() {
        if (!pdfjsLibPromise) {
            pdfjsLibPromise = (async () => {
                const pdfjs = await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
                pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
                return pdfjs;
            })();
        }
        return pdfjsLibPromise;
    }
    
    const thumbnailCache = new Map();
    const thumbnailPromiseCache = new Map();
    const thumbnailRenderQueue = [];
    let activeThumbnailRenders = 0;
    const MAX_THUMBNAIL_RENDERS = Math.max(1, Number(maxConcurrentRenders) || 2);
    let thumbnailRenderObserver = null;
    
    function getThumbnailRenderObserver() {
        if (thumbnailRenderObserver) return thumbnailRenderObserver;
    
        thumbnailRenderObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
    
                const canvas = entry.target;
                thumbnailRenderObserver.unobserve(canvas);
    
                const itemId = canvas.dataset.thumbnailItemId;
                const category = canvas.dataset.thumbnailCategory;
                const targetWidth = Number(canvas.dataset.thumbnailWidth) || 440;
    
                if (!canvas.isConnected || !itemId || !category) return;
    
                if (category === "book") {
                    void renderPdfCoverToCanvas(canvas, itemId, targetWidth);
                } else if (category === "video") {
                    void renderVideoPosterToCanvas(canvas, itemId, targetWidth);
                }
            });
        }, {
            root: null,
            rootMargin: "320px 0px",
            threshold: 0.01
        });
    
        return thumbnailRenderObserver;
    }
    
    function scheduleThumbnailRender(canvas, itemId, category, targetWidth = 440) {
        if (!canvas || !itemId || !category) return;
        if (canvas.dataset.thumbnailScheduled === "true") return;
    
        canvas.dataset.thumbnailScheduled = "true";
        canvas.dataset.thumbnailItemId = itemId;
        canvas.dataset.thumbnailCategory = category;
        canvas.dataset.thumbnailWidth = String(targetWidth);
    
        getThumbnailRenderObserver().observe(canvas);
    }
    
    function enqueueThumbnailRender(task) {
        return new Promise((resolve, reject) => {
            thumbnailRenderQueue.push({ task, resolve, reject });
            drainThumbnailRenderQueue();
        });
    }
    
    async function drainThumbnailRenderQueue() {
        while (activeThumbnailRenders < MAX_THUMBNAIL_RENDERS && thumbnailRenderQueue.length) {
            const job = thumbnailRenderQueue.shift();
            activeThumbnailRenders++;
            Promise.resolve()
                .then(job.task)
                .then(job.resolve, job.reject)
                .finally(() => {
                    activeThumbnailRenders--;
                    drainThumbnailRenderQueue();
                });
        }
    }
    
    async function renderPdfCoverToCanvas(canvas, itemId, targetWidth = 440) {
        if (!canvas) return;
    
        if (thumbnailCache.has("pdf_" + itemId)) {
            const cached = thumbnailCache.get("pdf_" + itemId);
            const ctx = canvas.getContext("2d");
            canvas.width = cached.width;
            canvas.height = cached.height;
            ctx.drawImage(cached, 0, 0);
            canvas.classList.add("loaded");
            return;
        }
    
        try {
            await enqueueThumbnailRender(async () => {
            const pdfjs = await getPdfJs();
            const fileUrl = getAssetUrl(itemId);
            const loadingTask = pdfjs.getDocument({
                url: fileUrl,
                withCredentials: false
            });
    
            const docProxy = await loadingTask.promise;
            const page = await docProxy.getPage(1);
            const unscaled = page.getViewport({ scale: 1 });
            const scale = Math.min(2.5, Math.max(1, targetWidth / unscaled.width));
            const viewport = page.getViewport({ scale });
    
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            const ctx = canvas.getContext("2d");
    
            await page.render({ canvasContext: ctx, viewport }).promise;
            canvas.classList.add("loaded");
    
            const img = new Image();
            img.src = canvas.toDataURL("image/jpeg", 0.88);
            img.width = canvas.width;
            img.height = canvas.height;
            thumbnailCache.set("pdf_" + itemId, img);
            });
        } catch (err) {
            console.warn(`[PDF Cover] Could not render cover for ${itemId}:`, err.message);
        }
    }
    
    async function renderVideoPosterToCanvas(canvas, itemId, targetWidth = 440) {
        if (!canvas) return;
    
        const cacheKey = "vid_" + itemId;
    
        if (thumbnailCache.has(cacheKey)) {
            const cached = thumbnailCache.get(cacheKey);
            const ctx = canvas.getContext("2d");
            canvas.width = cached.width;
            canvas.height = cached.height;
            ctx.drawImage(cached, 0, 0);
            canvas.classList.add("loaded");
            return;
        }
    
        if (thumbnailPromiseCache.has(cacheKey)) {
            await thumbnailPromiseCache.get(cacheKey);
            return renderVideoPosterToCanvas(canvas, itemId, targetWidth);
        }
    
        const task = enqueueThumbnailRender(async () => {
            try {
                const fileUrl = getAssetUrl(itemId);
                const video = document.createElement("video");
                video.crossOrigin = "anonymous";
                video.src = fileUrl;
                video.muted = true;
                video.playsInline = true;
                video.preload = "metadata";
    
                await new Promise((resolve, reject) => {
                    video.onloadedmetadata = () => resolve();
                    video.onerror = () => reject(new Error("Video metadata load failed"));
                    setTimeout(() => resolve(), 3500);
                });
    
                if (!video.videoWidth || !video.videoHeight) return;
    
                // Never allocate a full-resolution canvas for a thumbnail.
                // A 4K frame can otherwise consume tens of MB of RAM on iPhone.
                const scale = Math.min(1, targetWidth / video.videoWidth);
                const width = Math.max(1, Math.round(video.videoWidth * scale));
                const height = Math.max(1, Math.round(video.videoHeight * scale));
    
                video.currentTime = 0.5;
                await new Promise(resolve => {
                    const done = () => resolve();
                    video.onseeked = done;
                    setTimeout(done, 2500);
                });
    
                const canvasForCache = document.createElement("canvas");
                canvasForCache.width = width;
                canvasForCache.height = height;
                const ctx = canvasForCache.getContext("2d", { alpha: false });
                ctx.drawImage(video, 0, 0, width, height);
    
                const img = new Image();
                img.src = canvasForCache.toDataURL("image/jpeg", 0.72);
                img.width = width;
                img.height = height;
                thumbnailCache.set(cacheKey, img);
            } catch (err) {
                console.warn("[Video Poster] Could not capture frame:", err.message);
            } finally {
                thumbnailPromiseCache.delete(cacheKey);
            }
        });
    
        thumbnailPromiseCache.set(cacheKey, task);
        await task;
    
        const cached = thumbnailCache.get(cacheKey);
        if (cached && canvas.isConnected) {
            const ctx = canvas.getContext("2d");
            canvas.width = cached.width;
            canvas.height = cached.height;
            ctx.drawImage(cached, 0, 0);
            canvas.classList.add("loaded");
        }
    }

    return {
        scheduleThumbnailRender,
        getPdfJs,
        disconnectThumbnailObserver() {
            if (thumbnailRenderObserver) thumbnailRenderObserver.disconnect();
        }
    };
}
