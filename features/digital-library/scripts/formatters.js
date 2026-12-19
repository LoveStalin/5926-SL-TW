/**
 * Pure formatting and asset-selection helpers for Digital Library.
 * Keep browser-independent utilities here so the main page module
 * can focus on application state and UI behavior.
 */

export function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "—";
    const units = ["B", "KB", "MB", "GB"];
    let value = bytes;
    let index = 0;

    while (value >= 1024 && index < units.length - 1) {
        value /= 1024;
        index++;
    }

    return value >= 10 || index === 0
        ? value.toFixed(0) + " " + units[index]
        : value.toFixed(1) + " " + units[index];
}

export function formatRatio(width, height) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return "—";
    }

    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    const divisor = gcd(Math.round(width), Math.round(height));

    return Math.round(width / divisor) + ":" + Math.round(height / divisor);
}

export function getPrimaryAsset(assets = []) {
    return assets.find(asset => asset.isPrimary === true)
        || assets.find(asset => asset.assetType === "original")
        || assets[0]
        || null;
}

function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "—";
    const total = Math.round(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hours > 0) return hours + " giờ " + minutes + " phút " + secs + " giây";
    if (minutes > 0) return minutes + " phút " + secs + " giây";
    return secs + " giây";
}

function formatRatingSummary(ratingCount, averageRating) {
    if (!ratingCount) return "Chưa có đánh giá";
    return averageRating.toFixed(1) + "/5-" + ratingCount + " đánh giá";
}

function getItemCategory(item) {
    if (!item) return "other";

    const format = String(item.format || item.primaryAsset?.format || "").trim().toLowerCase();
    const mime = String(item.mimeType || item.primaryAsset?.mimeType || "").trim().toLowerCase();
    const contentType = String(item.contentType || "").trim().toLowerCase();
    const legacyType = String(item.type || "").trim().toLowerCase();
    const cat = String(item.categoryId || "").trim().toLowerCase();
    const title = String(item.title || "").trim().toLowerCase();
    const desc = String(item.description || "").trim().toLowerCase();

    const isVideoFormat = ["mp4", "webm", "mov", "m4v", "mkv", "avi", "flv"].includes(format);
    const isVideoMime = mime.startsWith("video/") || mime.includes("mp4");
    const isVideoType = contentType === "video" || legacyType === "video";
    const isVideoText = title.endsWith(".mp4")
        || title.endsWith(".webm")
        || title.endsWith(".mov")
        || cat.includes("video")
        || cat.includes("phim")
        || cat.includes("clip")
        || desc.includes("mp4")
        || desc.includes("video");

    if (isVideoFormat || isVideoMime || isVideoType || isVideoText) {
        return "video";
    }

    const isAudioFormat = ["mp3", "wav", "m4a", "ogg", "flac", "aac", "wma"].includes(format);
    const isAudioMime = mime.startsWith("audio/") || mime.includes("mpeg") || mime.includes("audio");
    const isAudioType = ["podcast", "audio"].includes(contentType) || legacyType === "audio";
    const isAudioText = title.endsWith(".mp3")
        || title.endsWith(".wav")
        || title.endsWith(".m4a")
        || cat.includes("podcast")
        || cat.includes("audio")
        || cat.includes("am-thanh")
        || cat.includes("radio");

    if (isAudioFormat || isAudioMime || isAudioType || isAudioText) {
        return "podcast";
    }

    const isPdfFormat = format === "pdf" || mime.includes("pdf");
    const isBookType = ["ebook", "document"].includes(contentType) || ["pdf", "document"].includes(legacyType);
    const isBookText = title.endsWith(".pdf")
        || cat.includes("book")
        || cat.includes("sach")
        || cat.includes("tai-lieu")
        || cat.includes("văn học")
        || cat.includes("pdf");

    if (isPdfFormat || isBookType || isBookText) {
        return "book";
    }

    const isImageFormat = ["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(format) || mime.startsWith("image/");
    const isImageType = ["postcard", "artwork", "design", "image"].includes(contentType) || legacyType === "image";

    if (isImageFormat || isImageType) {
        return "other";
    }

    return "other";
}
