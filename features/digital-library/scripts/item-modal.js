/**
 * Item detail modal and media preview rendering.
 * Keeps modal DOM behavior together while injecting app-level services.
 */
export function createItemModal({
    itemPreview,
    itemMetadata,
    itemModal,
    itemModalType,
    itemModalTitle,
    itemModalDescription,
    itemModalStatus,
    itemRatingSummary,
    itemRatingStatus,
    itemRatingStars,
    qrTargetUrl,
    itemOpenButton,
    qrCanvas,
    itemMetadata,
    libraryAuth,
    i18n,
    getPrimaryAsset,
    assetUrl,
    formatDuration,
    formatRatio,
    formatBytes,
    getPdfJs,
    formatViewCount,
    paintRatingStars,
    loadItemRating,
    buildLibraryItemUrl,
    audioPlayerUrl,
    videoPlayerUrl,
    recordItemView,
    QRCode,
    workerApiBaseUrl,
    getActiveItemId,
    setActiveItemId
}) {
function appendMetadata(label, value) {
    const row = document.createElement("div");
    row.className = "item-meta-row";
    const labelElement = document.createElement("dt");
    labelElement.textContent = label;
    const valueElement = document.createElement("dd");
    valueElement.textContent = value || "—";
    row.append(labelElement, valueElement);
    itemMetadata.append(row);
}

async function renderItemPreview(itemId, item, assets) {
    itemPreview.replaceChildren();
    const asset = getPrimaryAsset(assets);
    const type = String(item.contentType || item.type || "").toLowerCase();
    const fileUrl = assetUrl(itemId);

    if (!asset) {
        const empty = document.createElement("div");
        empty.className = "preview-placeholder";
        empty.innerHTML = "<strong>Chưa có file</strong><small>Tài liệu này chưa được upload file đính kèm.</small>";
        itemPreview.append(empty);
        return;
    }

    const format = String(asset.format || "").toLowerCase();

    if (type === "video" || ["mp4", "webm", "mov", "m4v"].includes(format)) {
        const video = document.createElement("video");
        video.className = "item-preview-media";
        video.crossOrigin = "anonymous";
        video.src = fileUrl;
        video.preload = "metadata";
        video.controls = true;
        video.playsInline = true;

        video.addEventListener("loadedmetadata", () => {
            if (Number.isFinite(video.duration)) appendMetadata("Thời lượng", formatDuration(video.duration));
            if (video.videoWidth && video.videoHeight) appendMetadata("Tỷ lệ", formatRatio(video.videoWidth, video.videoHeight));
        }, { once: true });

        itemPreview.append(video);
        appendMetadata("Dung lượng", formatBytes(asset.sizeBytes));
        return;
    }

    if (type === "audio" || type === "podcast" || ["mp3", "wav", "m4a", "ogg", "flac", "aac", "opus"].includes(format)) {
        const holder = document.createElement("div");
        holder.className = "preview-placeholder";
        holder.innerHTML = "<strong>Podcast sẵn sàng</strong><small>Mở trình phát riêng để nghe trực tiếp trong tab mới.</small>";
        itemPreview.append(holder);
        appendMetadata("Dung lượng", formatBytes(asset.sizeBytes));
        appendMetadata("Định dạng", format.toUpperCase() || "AUDIO");
        return;
    }

    if (type === "ebook" || type === "document" || format === "pdf") {
        const canvas = document.createElement("canvas");
        canvas.className = "pdf-first-page";
        itemPreview.append(canvas);
        appendMetadata("Dung lượng", formatBytes(asset.sizeBytes));
        appendMetadata("Trang", i18n.t("interface.ang-tai"));

        try {
            const pdfjs = await getPdfJs();
            const docProxy = await pdfjs.getDocument({ url: fileUrl }).promise;
            const page = await docProxy.getPage(1);
            const viewport = page.getViewport({ scale: 1 });
            const scale = Math.min(2, 540 / viewport.width);
            const scaled = page.getViewport({ scale });
            canvas.width = Math.ceil(scaled.width);
            canvas.height = Math.ceil(scaled.height);
            await page.render({ canvasContext: canvas.getContext("2d"), viewport: scaled }).promise;

            const pageRow = itemMetadata.querySelector(".item-meta-row:last-child dd");
            if (pageRow) pageRow.textContent = String(docProxy.numPages) + " trang";
        } catch (error) {
            console.warn("PDF preview fallback:", error);
            itemPreview.innerHTML = '<div class="preview-placeholder"><strong>Tài liệu PDF</strong><small>Bấm "Mở tài liệu" để xem đầy đủ.</small></div>';
        }
        return;
    }

    if (["image", "png", "jpg", "jpeg", "webp", "gif", "svg"].includes(format) ||
        ["postcard", "artwork", "design"].includes(type)) {
        const image = document.createElement("img");
        image.className = "item-preview-media";
        image.src = fileUrl;
        image.alt = item.title || "Ảnh tài liệu";
        image.addEventListener("load", () => {
            appendMetadata("Kích thước", image.naturalWidth + " × " + image.naturalHeight + " px");
            appendMetadata("Tỷ lệ", formatRatio(image.naturalWidth, image.naturalHeight));
        }, { once: true });
        itemPreview.append(image);
        appendMetadata("Dung lượng", formatBytes(asset.sizeBytes));
        return;
    }

    const fallback = document.createElement("div");
    fallback.className = "preview-placeholder";
    fallback.innerHTML = '<strong>' + (asset.format || "Tệp số").toUpperCase() + '</strong><small>Xem tài liệu để mở nội dung đầy đủ.</small>';
    itemPreview.append(fallback);
    appendMetadata("Định dạng", String(asset.format || "Không xác định").toUpperCase());
    appendMetadata("Dung lượng", formatBytes(asset.sizeBytes));
}

async function openItemModal(itemId) {
    setActiveItemId(itemId);
    itemModal.hidden = false;
    document.body.classList.add("modal-open");
    itemModalType.textContent = i18n.t("interface.ang-tai-tai-lieu");
    itemModalTitle.textContent = i18n.t("interface.ang-tai");
    itemModalDescription.textContent = "";
    itemMetadata.replaceChildren();
    itemPreview.innerHTML = '<div class="preview-loading">Đang tải bản xem trước...</div>';
    itemModalStatus.textContent = "";
    itemRatingSummary.textContent = "Chưa có đánh giá";
    itemRatingStatus.textContent = "";
    paintRatingStars(0);
    itemRatingStars.forEach(button => button.disabled = true);

    try {
        const response = await fetch(
            workerApiBaseUrl.replace(/\/$/, "") + "/api/v1/library/" + encodeURIComponent(itemId),
            { headers: { accept: "application/json" } }
        );
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || i18n.t("interface.khong-the-tai-thong-tin-tai-lieu"));

        const item = data.item || {};
        const assets = Array.isArray(data.assets) ? data.assets : [];
        const targetUrl = buildLibraryItemUrl(itemId);
        const primaryAsset = getPrimaryAsset(assets);

        itemModalType.textContent = String(item.contentType || item.type || "TÀI LIỆU SỐ").toUpperCase();
        itemModalTitle.textContent = item.title || "Tài liệu";
        itemModalDescription.textContent = item.description || i18n.t("interface.chua-co-mo-ta");
        const modalViewCount = document.getElementById("itemViewCount");
        if (modalViewCount) modalViewCount.textContent = formatViewCount(item.viewCount);
        appendMetadata("Thể loại", item.categoryId || item.contentType || item.type || "—");
        if (Array.isArray(item.authors) && item.authors.length) appendMetadata("Tác giả", item.authors.join(", "));
        if (item.language) appendMetadata("Ngôn ngữ", item.language.toUpperCase());

        qrTargetUrl.textContent = targetUrl;
        itemOpenButton.disabled = !primaryAsset;
        const primaryFormat = String(primaryAsset?.format || "").toLowerCase();
        const primaryMime = String(primaryAsset?.mimeType || "").toLowerCase();
        const primaryType = String(item.contentType || item.type || "").toLowerCase();
        const audioFormats = ["mp3", "wav", "m4a", "ogg", "oga", "flac", "aac", "opus", "weba"];
        const videoFormats = ["mp4", "webm", "mov", "m4v", "ogv", "avi"];
        const isAudioItem = primaryType === "audio" || primaryType === "podcast" ||
            audioFormats.includes(primaryFormat) || primaryMime.startsWith("audio/");
        const isVideoItem = primaryType === "video" ||
            videoFormats.includes(primaryFormat) || primaryMime.startsWith("video/");

        // The modal is reused; always reset its action label for the current item.
        itemOpenButton.textContent = isAudioItem
            ? "Nghe podcast / Mở trình phát"
            : isVideoItem
                ? "Xem video / Mở trình phát"
                : "Mở tài liệu / Đọc ngay";

        itemOpenButton.onclick = event => {
            event?.preventDefault();
            if (!primaryAsset) return;

            // Open directly from the click handler so browsers do not block the new tab.
            if (isAudioItem) {
                window.open(audioPlayerUrl(itemId), "_blank");
                return;
            }

            if (isVideoItem) {
                window.open(videoPlayerUrl(itemId), "_blank");
                return;
            }

            void recordItemView(itemId);
            window.open(assetUrl(itemId), "_blank");
        };

        await QRCode.toCanvas(qrCanvas, targetUrl, {
            width: 180,
            margin: 2,
            errorCorrectionLevel: "M"
        });

        await renderItemPreview(itemId, item, assets);
        await loadItemRating(itemId);
    } catch (error) {
        itemModalStatus.textContent = error.message || i18n.t("interface.khong-the-tai-thong-tin-tai-lieu");
        itemPreview.innerHTML = '<div class="preview-placeholder"><strong>Không thể tải bản xem trước</strong><small>Hãy thử lại sau.</small></div>';
    }
}

function closeItemModal() {
    itemModal.hidden = true;
    setActiveItemId(null);
    document.body.classList.remove("modal-open");
    itemModalStatus.textContent = "";
}

    return { appendMetadata, renderItemPreview, openItemModal, closeItemModal };
}
