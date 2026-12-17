(() => {
    "use strict";

    const PRODUCTION_API = "https://a5-digital-library-api.thanhnguyenxuan917.workers.dev";
    const params = new URLSearchParams(window.location.search);
    const itemId = params.get("item");
    const apiBase = params.get("api") === "local" ? "http://127.0.0.1:8787" : PRODUCTION_API;

    const video = document.getElementById("videoPlayer");
    const titleEl = document.getElementById("videoTitle");
    const authorEl = document.getElementById("videoAuthor");
    const descriptionEl = document.getElementById("videoDescription");
    const formatEl = document.getElementById("videoFormat");
    const durationEl = document.getElementById("videoDuration");
    const sizeEl = document.getElementById("videoFileSize");
    const statusEl = document.getElementById("videoStatus");
    const loadingEl = document.getElementById("videoLoading");
    const backLink = document.getElementById("backToLibrary");
    const itemLink = document.getElementById("openLibraryItem");

    function setStatus(message, isError = false) {
        statusEl.textContent = message;
        statusEl.classList.toggle("error", isError);
    }
    function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes <= 0) return "";
        const units = ["B", "KB", "MB", "GB"]; let value = bytes; let index = 0;
        while (value >= 1024 && index < units.length - 1) { value /= 1024; index++; }
        return (value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)) + " " + units[index];
    }
    function formatTime(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
        const total = Math.floor(seconds), hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60), secs = total % 60;
        return hours ? [hours, String(minutes).padStart(2,"0"), String(secs).padStart(2,"0")].join(":")
            : [minutes, String(secs).padStart(2,"0")].join(":");
    }
    function getPrimaryAsset(assets) {
        return assets.find(asset => asset.isPrimary === true)
            || assets.find(asset => asset.assetType === "original") || assets[0] || null;
    }
    function getAuthors(item) {
        if (Array.isArray(item.authors) && item.authors.length) return item.authors.join(", ");
        if (typeof item.author === "string" && item.author.trim()) return item.author.trim();
        return "A5-K68 Digital Library";
    }
    async function init() {
        if (!itemId || !/^[a-zA-Z0-9_-]+$/.test(itemId)) {
            titleEl.textContent = "Không tìm thấy video"; setStatus("Đường dẫn video không hợp lệ.", true); video.hidden = true; return;
        }
        const itemUrl = "./digital-library.html?item=" + encodeURIComponent(itemId)
            + (params.get("api") === "local" ? "&api=local" : "");
        backLink.href = itemUrl; itemLink.href = itemUrl;
        try {
            const base = apiBase.replace(/\/$/, "");
            const response = await fetch(base + "/api/v1/library/" + encodeURIComponent(itemId), {
                headers: { accept: "application/json" }
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Không thể tải thông tin video.");
            const item = data.item || {};
            const asset = getPrimaryAsset(Array.isArray(data.assets) ? data.assets : []);
            if (!asset || asset.access === "private") throw new Error("Video chưa có file công khai.");
            void fetch(apiBase.replace(/\\/$/, "") + "/api/v1/library/" + encodeURIComponent(itemId) + "/view", {
                method: "POST",
                headers: { accept: "application/json" }
            }).catch(error => console.warn("[Digital Library] View count failed:", error));

            const format = String(asset.format || "").toLowerCase();
            const videoFormats = ["mp4","webm","mov","m4v","ogv","avi"];
            if (!videoFormats.includes(format) && !String(asset.mimeType || "").startsWith("video/")) {
                throw new Error("Tài liệu này không phải file video được hỗ trợ.");
            }
            titleEl.textContent = item.title || "Video";
            authorEl.textContent = getAuthors(item);
            descriptionEl.textContent = item.description || "";
            formatEl.textContent = "VIDEO-" + (format || "MEDIA").toUpperCase();
            sizeEl.textContent = formatBytes(Number(asset.sizeBytes || 0));
            document.title = (item.title || "Video") + "-A5 Digital Library";
            video.src = base + "/api/v1/library/" + encodeURIComponent(itemId) + "/file";
            video.preload = "metadata";
            video.load();
            setStatus("Đang tải video...");
            video.addEventListener("loadedmetadata", () => {
                durationEl.textContent = "Thời lượng: " + formatTime(video.duration);
                loadingEl.hidden = true;
                setStatus("Video đã sẵn sàng. Nhấn phát để xem.");
            }, { once: true });
            video.addEventListener("durationchange", () => {
                if (Number.isFinite(video.duration)) durationEl.textContent = "Thời lượng: " + formatTime(video.duration);
            });
            video.addEventListener("playing", () => { loadingEl.hidden = true; setStatus("Đang phát video."); });
            video.addEventListener("waiting", () => { loadingEl.hidden = false; loadingEl.textContent = "Đang tải..."; });
            video.addEventListener("canplay", () => { loadingEl.hidden = true; });
            video.addEventListener("error", () => {
                loadingEl.hidden = true;
                setStatus("Không thể phát video. Hãy tải lại trang hoặc thử lại sau.", true);
            });
        } catch (error) {
            titleEl.textContent = "Không thể mở video";
            loadingEl.hidden = true;
            setStatus(error.message || "Đã xảy ra lỗi khi tải video.", true);
            video.hidden = true;
        }
    }
    void init();
})();