(() => {
    "use strict";

    const PRODUCTION_API = "https://a5-digital-library-api.thanhnguyenxuan917.workers.dev";
    const params = new URLSearchParams(window.location.search);
    const itemId = params.get("item");
    const apiBase = params.get("api") === "local" ? "http://127.0.0.1:8787" : PRODUCTION_API;

    const titleEl = document.getElementById("trackTitle");
    const authorEl = document.getElementById("trackAuthor");
    const descriptionEl = document.getElementById("trackDescription");
    const formatEl = document.getElementById("trackFormat");
    const durationEl = document.getElementById("trackDuration");
    const sizeEl = document.getElementById("trackFileSize");
    const statusEl = document.getElementById("playerStatus");
    const audio = document.getElementById("audioPlayer");
    const card = document.querySelector(".player-card");
    const backLink = document.getElementById("backToLibrary");
    const itemLink = document.getElementById("openLibraryItem");

    function setStatus(message, isError = false) {
        statusEl.textContent = message;
        statusEl.classList.toggle("error", isError);
    }

    function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes <= 0) return "";
        const units = ["B", "KB", "MB", "GB"];
        let value = bytes;
        let index = 0;
        while (value >= 1024 && index < units.length - 1) { value /= 1024; index++; }
        return (value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)) + " " + units[index];
    }

    function formatTime(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
        const total = Math.floor(seconds);
        const hours = Math.floor(total / 3600);
        const minutes = Math.floor((total % 3600) / 60);
        const secs = total % 60;
        return hours ? [hours, String(minutes).padStart(2, "0"), String(secs).padStart(2, "0")].join(":")
            : [minutes, String(secs).padStart(2, "0")].join(":");
    }

    function getPrimaryAsset(assets) {
        return assets.find(asset => asset.isPrimary === true)
            || assets.find(asset => asset.assetType === "original")
            || assets[0]
            || null;
    }

    function getAuthors(item) {
        if (Array.isArray(item.authors) && item.authors.length) return item.authors.join(", ");
        if (typeof item.author === "string" && item.author.trim()) return item.author.trim();
        return "A5-K68 Digital Library";
    }

    async function init() {
        if (!itemId || !/^[a-zA-Z0-9_-]+$/.test(itemId)) {
            titleEl.textContent = "Không tìm thấy podcast";
            setStatus("Đường dẫn podcast không hợp lệ.", true);
            audio.hidden = true;
            return;
        }

        const itemUrl = "./digital-library.html?item=" + encodeURIComponent(itemId) +
            (params.get("api") === "local" ? "&api=local" : "");
        backLink.href = itemUrl;
        itemLink.href = itemUrl;

        try {
            const response = await fetch(apiBase.replace(/\/$/, "") + "/api/v1/library/" + encodeURIComponent(itemId), {
                headers: { accept: "application/json" }
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Không thể tải thông tin podcast.");

            const item = data.item || {};
            const asset = getPrimaryAsset(Array.isArray(data.assets) ? data.assets : []);
            if (!asset || asset.access === "private") throw new Error("Podcast chưa có file công khai.");

            void fetch(apiBase.replace(/\\/$/, "") + "/api/v1/library/" + encodeURIComponent(itemId) + "/view", {
                method: "POST",
                headers: { accept: "application/json" }
            }).catch(error => console.warn("[Digital Library] View count failed:", error));

            const format = String(asset.format || "").toLowerCase();
            const audioFormats = ["mp3", "wav", "m4a", "ogg", "oga", "flac", "aac", "opus", "weba"];
            if (!audioFormats.includes(format) && !String(asset.mimeType || "").startsWith("audio/")) {
                throw new Error("Tài liệu này không phải file âm thanh được hỗ trợ.");
            }

            titleEl.textContent = item.title || "Podcast";
            authorEl.textContent = getAuthors(item);
            descriptionEl.textContent = item.description || "";
            formatEl.textContent = "PODCAST-" + (format || "AUDIO").toUpperCase();
            sizeEl.textContent = formatBytes(Number(asset.sizeBytes || 0));
            document.title = (item.title || "Podcast") + "-A5 Digital Library";

            audio.src = apiBase.replace(/\/$/, "") + "/api/v1/library/" + encodeURIComponent(itemId) + "/file";
            audio.preload = "metadata";
            audio.load();
            setStatus("Đang sẵn sàng phát podcast...");

            audio.addEventListener("loadedmetadata", () => {
                durationEl.textContent = "Thời lượng: " + formatTime(audio.duration);
                setStatus("Podcast đã sẵn sàng.Nhấn phát để bắt đầu nghe.");
                if ("mediaSession" in navigator) {
                    try {
                        navigator.mediaSession.metadata = new MediaMetadata({
                            title: item.title || "Podcast",
                            artist: getAuthors(item),
                            album: "A5-K68 Digital Library"
                        });
                    } catch { /* Media Session is optional. */ }
                }
            }, { once: true });

            audio.addEventListener("durationchange", () => {
                if (Number.isFinite(audio.duration)) durationEl.textContent = "Thời lượng: " + formatTime(audio.duration);
            });
            audio.addEventListener("playing", () => {
                card.classList.add("is-playing");
                setStatus("Đang phát podcast.");
            });
            audio.addEventListener("pause", () => card.classList.remove("is-playing"));
            audio.addEventListener("ended", () => {
                card.classList.remove("is-playing");
                setStatus("Podcast đã phát xong.");
            });
            audio.addEventListener("error", () => {
                card.classList.remove("is-playing");
                setStatus("Không thể phát file âm thanh. Hãy tải lại trang hoặc thử lại sau.", true);
            });
        } catch (error) {
            titleEl.textContent = "Không thể mở podcast";
            setStatus(error.message || "Đã xảy ra lỗi khi tải podcast.", true);
            audio.hidden = true;
        }
    }

    void init();
})();