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

export function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "—";
    const total = Math.round(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hours > 0) return hours + " giờ " + minutes + " phút " + secs + " giây";
    if (minutes > 0) return minutes + " phút " + secs + " giây";
    return secs + " giây";
}

export function formatRatingSummary(ratingCount, averageRating) {
    if (!ratingCount) return "Chưa có đánh giá";
    return averageRating.toFixed(1) + "/5-" + ratingCount + " đánh giá";
}

export function getItemCategory(item) {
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

const BOOK_THEMES = [
    {
        cover: "linear-gradient(145deg, #1d4332 0%, #0d2118 70%)",
        spine: "#183b2c",
        back: "#0f261c",
        accent: "#72f0ae"
    },
    {
        cover: "linear-gradient(145deg, #a3722b 0%, #4a3411 70%)",
        spine: "#8c6020",
        back: "#38270c",
        accent: "#fed7aa"
    },
    {
        cover: "linear-gradient(145deg, #873e31 0%, #3e1b13 70%)",
        spine: "#753428",
        back: "#2b130d",
        accent: "#fecaca"
    },
    {
        cover: "linear-gradient(145deg, #2b4b6b 0%, #112233 70%)",
        spine: "#23405c",
        back: "#0d1b29",
        accent: "#bae6fd"
    },
    {
        cover: "linear-gradient(145deg, #5b4069 0%, #2a1b33 70%)",
        spine: "#4c3558",
        back: "#201426",
        accent: "#e9d5ff"
    },
    {
        cover: "linear-gradient(145deg, #445943 0%, #1e2b1d 70%)",
        spine: "#374936",
        back: "#162015",
        accent: "#d9f99d"
    },
    {
        cover: "linear-gradient(145deg, #884852 0%, #3d2025 70%)",
        spine: "#763d46",
        back: "#2b1619",
        accent: "#fbcfe8"
    },
    {
        cover: "linear-gradient(145deg, #374151 0%, #111827 70%)",
        spine: "#2a323f",
        back: "#0e131b",
        accent: "#e5e7eb"
    }
];

export function getDeterministicTheme(str = "") {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    const idx = Math.abs(hash) % BOOK_THEMES.length;
    return {
        ...BOOK_THEMES[idx],
        height: 295 + (Math.abs(hash) % 22) + "px",
        spineWidth: 38 + (Math.abs(hash >> 3) % 10) + "px"
    };
}

export function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * Convert Firestore Timestamp, date strings, or missing values into a
 * comparable millisecond value.
 */
function getLibraryTimestamp(value) {
    if (value?.toMillis) return value.toMillis();
    const parsed = Date.parse(value || "");
    return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Sorts published library items newest-first, preferring publishedAt and
 * falling back to createdAt when the publication timestamp is unavailable.
 */
export function sortLibraryItemsByPublishedDate(items) {
    if (!Array.isArray(items)) return items;
    items.sort((a, b) =>
        (getLibraryTimestamp(b.publishedAt) || getLibraryTimestamp(b.createdAt))
        - (getLibraryTimestamp(a.publishedAt) || getLibraryTimestamp(a.createdAt))
    );
    return items;
}
