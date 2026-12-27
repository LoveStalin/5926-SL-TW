/**
 * Lazy PDF-cover and video-poster rendering for the Digital Library.
 * Rendering and decoded-image caching are bounded for mobile browsers.
 */
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.platform)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const MAX_THUMBNAIL_CACHE_ENTRIES = 12;
const MAX_THUMBNAIL_CACHE_BYTES = 24 * 1024 * 1024;

export function createThumbnailRenderer({ getAssetUrl, maxConcurrentRenders = IS_IOS ? 1 : 2 } = {}) {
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
    let thumbnailCacheBytes = 0;
    let activeThumbnailRenders = 0;
    const MAX_THUMBNAIL_RENDERS = Math.max(1, Number(maxConcurrentRenders) || 1);
    let thumbnailRenderObserver = null;

    function getCachedThumbnail(key) {
        const cached = thumbnailCache.get(key);
        if (!cached) return null;
        thumbnailCache.delete(key);
        thumbnailCache.set(key, cached);
        return cached;
    }

    function cacheThumbnail(key, image, width, height) {
        const bytes = Math.max(1, width * height * 4);
        const previous = thumbnailCache.get(key);
        if (previous) {
            thumbnailCacheBytes -= previous.bytes;
            thumbnailCache.delete(key);
            previous.image.src = "";
        }

        thumbnailCache.set(key, { image, width, height, bytes });
        thumbnailCacheBytes += bytes;

        while (
            thumbnailCache.size > MAX_THUMBNAIL_CACHE_ENTRIES
            || thumbnailCacheBytes > MAX_THUMBNAIL_CACHE_BYTES
        ) {
            const oldestKey = thumbnailCache.keys().next().value;
            const oldest = thumbnailCache.get(oldestKey);
            thumbnailCache.delete(oldestKey);
            thumbnailCacheBytes -= oldest.bytes;
            oldest.image.src = "";
        }
    }

    function drawCachedThumbnail(canvas, cached) {
        if (!canvas || !cached || !canvas.isConnected) return;
        canvas.width = cached.width;
        canvas.height = cached.height;
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;
        ctx.drawImage(cached.image, 0, 0);
        canvas.classList.add("loaded");
    }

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
                if (category === "book") void renderPdfCoverToCanvas(canvas, itemId, targetWidth);
                else if (category === "video") void renderVideoPosterToCanvas(canvas, itemId, targetWidth);
            });
        }, {
            root: null,
            rootMargin: IS_IOS ? "120px 0px" : "240px 0px",
            threshold: 0.01
        });

        return thumbnailRenderObserver;
    }

    function scheduleThumbnailRender(canvas, itemId, category, targetWidth = 440) {
        if (!canvas || !itemId || !category || canvas.dataset.thumbnailScheduled === "true") return;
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

    function drainThumbnailRenderQueue() {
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
        const cacheKey = "pdf_" + itemId;
        const cached = getCachedThumbnail(cacheKey);
        if (cached) {
            drawCachedThumbnail(canvas, cached);
            return;
        }

        if (thumbnailPromiseCache.has(cacheKey)) {
            await thumbnailPromiseCache.get(cacheKey);
            const ready = getCachedThumbnail(cacheKey);
            if (ready) drawCachedThumbnail(canvas, ready);
            return;
        }

        const task = enqueueThumbnailRender(async () => {
            let loadingTask;
            let docProxy;
            let page;
            try {
                const pdfjs = await getPdfJs();
                loadingTask = pdfjs.getDocument({
                    url: getAssetUrl(itemId),
                    withCredentials: false
                });
                docProxy = await loadingTask.promise;
                page = await docProxy.getPage(1);
                const unscaled = page.getViewport({ scale: 1 });
                const scale = Math.min(2, Math.max(1, targetWidth / unscaled.width));
                const viewport = page.getViewport({ scale });

                canvas.width = Math.ceil(viewport.width);
                canvas.height = Math.ceil(viewport.height);
                const ctx = canvas.getContext("2d", { alpha: false });
                if (!ctx) return;
                await page.render({ canvasContext: ctx, viewport }).promise;
                canvas.classList.add("loaded");

                const img = new Image();
                img.src = canvas.toDataURL("image/jpeg", 0.76);
                img.width = canvas.width;
                img.height = canvas.height;
                await img.decode();
                cacheThumbnail(cacheKey, img, canvas.width, canvas.height);
            } finally {
                if (page) page.cleanup();
                if (docProxy) await docProxy.destroy();
                else if (loadingTask) await loadingTask.destroy();
            }
        });

        thumbnailPromiseCache.set(cacheKey, task);
        try {
            await task;
        } catch (err) {
            console.warn(`[PDF Cover] Could not render cover for ${itemId}:`, err.message);
        } finally {
            thumbnailPromiseCache.delete(cacheKey);
        }

        const ready = getCachedThumbnail(cacheKey);
        if (ready) drawCachedThumbnail(canvas, ready);
    }

    async function renderVideoPosterToCanvas(canvas, itemId, targetWidth = 440) {
        if (!canvas) return;
        const cacheKey = "vid_" + itemId;
        const cached = getCachedThumbnail(cacheKey);
        if (cached) {
            drawCachedThumbnail(canvas, cached);
            return;
        }

        if (thumbnailPromiseCache.has(cacheKey)) {
            await thumbnailPromiseCache.get(cacheKey);
            const ready = getCachedThumbnail(cacheKey);
            if (ready) drawCachedThumbnail(canvas, ready);
            return;
        }

        const task = enqueueThumbnailRender(async () => {
            const video = document.createElement("video");
            try {
                video.crossOrigin = "anonymous";
                video.src = getAssetUrl(itemId);
                video.muted = true;
                video.playsInline = true;
                video.preload = "metadata";

                await new Promise((resolve, reject) => {
                    const timeout = setTimeout(resolve, 3500);
                    video.onloadedmetadata = () => {
                        clearTimeout(timeout);
                        resolve();
                    };
                    video.onerror = () => {
                        clearTimeout(timeout);
                        reject(new Error("Video metadata load failed"));
                    };
                });

                if (!video.videoWidth || !video.videoHeight) return;
                const scale = Math.min(1, targetWidth / video.videoWidth);
                const width = Math.max(1, Math.round(video.videoWidth * scale));
                const height = Math.max(1, Math.round(video.videoHeight * scale));

                video.currentTime = Math.min(0.5, Math.max(0, (video.duration || 1) / 2));
                await new Promise(resolve => {
                    const timeout = setTimeout(resolve, 1800);
                    video.onseeked = () => {
                        clearTimeout(timeout);
                        resolve();
                    };
                });

                const posterCanvas = document.createElement("canvas");
                posterCanvas.width = width;
                posterCanvas.height = height;
                const ctx = posterCanvas.getContext("2d", { alpha: false });
                if (!ctx) return;
                ctx.drawImage(video, 0, 0, width, height);

                const img = new Image();
                img.src = posterCanvas.toDataURL("image/jpeg", 0.68);
                img.width = width;
                img.height = height;
                await img.decode();
                cacheThumbnail(cacheKey, img, width, height);
                posterCanvas.width = 0;
                posterCanvas.height = 0;
            } catch (err) {
                console.warn("[Video Poster] Could not capture frame:", err.message);
            } finally {
                video.pause();
                video.removeAttribute("src");
                video.load();
            }
        });

        thumbnailPromiseCache.set(cacheKey, task);
        try {
            await task;
        } finally {
            thumbnailPromiseCache.delete(cacheKey);
        }

        const ready = getCachedThumbnail(cacheKey);
        if (ready) drawCachedThumbnail(canvas, ready);
    }

    return {
        scheduleThumbnailRender,
        getPdfJs,
        disconnectThumbnailObserver() {
            if (thumbnailRenderObserver) thumbnailRenderObserver.disconnect();
        }
    };
}
