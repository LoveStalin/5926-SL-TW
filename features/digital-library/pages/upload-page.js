import { libraryAuth } from "../scripts/firebase.js";
import { i18n, setLanguage, getLanguageMode } from "../i18n/index.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const WORKER_API_BASE_URL = "https://a5-digital-library-api.thanhnguyenxuan917.workers.dev";
const uploadGate = document.getElementById("uploadGate");
const uploadGateMessage = document.getElementById("uploadGateMessage");
const publishPanel = document.getElementById("publishPanel");
const publishForm = document.getElementById("publishForm");
const publishSubmit = document.getElementById("publishSubmit");
const publishStatus = document.getElementById("publishStatus");
const publishTypeSelect = document.getElementById("publishType");
const publishFileInput = document.getElementById("publishFile");
const publishFileName = document.getElementById("publishFileName");
const audienceSelection = document.getElementById("audienceSelection");
const audienceStatus = document.getElementById("audienceStatus");
const audienceButtons = [...document.querySelectorAll("[data-audience]")];
let profileCheckRun = 0;

function showGate(message) {
    uploadGate.hidden = false;
    publishPanel.hidden = true;
    uploadGateMessage.textContent = message;
}

async function checkProfile(user) {
    const runId = ++profileCheckRun;
    showGate("Đang kiểm tra hồ sơ tài khoản...");
    if (!user) {
        showGate("Đăng nhập và hoàn tất hồ sơ thư viện để đóng góp tài liệu.");
        audienceSelection.hidden = true;
        return;
    }
    await user.reload();
    if (!user.emailVerified) {
        showGate("Email chưa được xác minh. Hãy xác minh email rồi đăng nhập lại.");
        audienceSelection.hidden = true;
        return;
    }
    try {
        const token = await user.getIdToken();
        const response = await fetch(WORKER_API_BASE_URL.replace(/\/$/, "") + "/api/v1/me", {
            method: "GET",
            headers: { authorization: "Bearer " + token, accept: "application/json" }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Không thể xác minh hồ sơ.");
        if (runId !== profileCheckRun) return;
        if (data.needsAudienceSelection) {
            showGate("Tài khoản đã xác minh. Hãy chọn Guest hoặc Student để hoàn tất hồ sơ.");
            audienceSelection.hidden = false;
            return;
        }
        const profile = data.user || {};
        const allowedRoles = ["viewer", "student", "project_member", "teacher", "admin"];
        if (!allowedRoles.includes(profile.role)) {
            showGate("Hồ sơ hiện tại chưa có quyền đóng góp tài liệu.");
            audienceSelection.hidden = true;
            return;
        }
        audienceSelection.hidden = true;
        uploadGate.hidden = true;
        publishPanel.hidden = false;
        publishStatus.textContent = "";
    } catch (error) {
        if (runId !== profileCheckRun) return;
        showGate(error.message || "Không thể kiểm tra hồ sơ. Hãy tải lại trang.");
        audienceSelection.hidden = true;
    }
}

audienceButtons.forEach(button => {
    button.addEventListener("click", async () => {
        audienceButtons.forEach(item => item.disabled = true);
        audienceStatus.textContent = "Đang lưu lựa chọn...";
        try {
            const user = libraryAuth.currentUser;
            if (!user) throw new Error("Vui lòng đăng nhập lại.");
            const token = await user.getIdToken();
            const response = await fetch(WORKER_API_BASE_URL.replace(/\/$/, "") + "/api/v1/me/audience", {
                method: "POST",
                headers: {
                    authorization: "Bearer " + token,
                    "content-type": "application/json",
                    accept: "application/json"
                },
                body: JSON.stringify({ audienceType: button.dataset.audience })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.error || "Không thể lưu lựa chọn.");
            audienceStatus.textContent = "Đã lưu lựa chọn. Đang cập nhật hồ sơ...";
            await checkProfile(user);
        } catch (error) {
            audienceStatus.textContent = error.message || "Không thể lưu lựa chọn.";
        } finally {
            audienceButtons.forEach(item => item.disabled = false);
        }
    });
});

if (publishFileInput && publishTypeSelect) {
    publishFileInput.addEventListener("change", () => {
        const file = publishFileInput.files?.[0];
        if (!file) {
            publishFileName.textContent = "Nhấp vào đây để chọn file";
            return;
        }
        publishFileName.textContent = file.name;
        publishFileName.title = file.name;
        const ext = file.name.split(".").pop()?.toLowerCase() || "";
        const mime = file.type?.toLowerCase() || "";
        if (["mp4", "webm", "mov", "m4v"].includes(ext) || mime.startsWith("video/")) {
            publishTypeSelect.value = "video";
        } else if (["mp3", "wav", "m4a", "ogg", "flac"].includes(ext) || mime.startsWith("audio/")) {
            publishTypeSelect.value = "podcast";
        } else if (ext === "pdf" || mime === "application/pdf") {
            publishTypeSelect.value = "ebook";
        } else if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext) || mime.startsWith("image/")) {
            publishTypeSelect.value = "artwork";
        }
    });
}

publishForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!libraryAuth.currentUser) {
        showGate("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.");
        return;
    }
    publishSubmit.disabled = true;
    publishStatus.textContent = "Đang xử lý tài liệu...";
    try {
        const user = libraryAuth.currentUser;
        const token = await user.getIdToken();
        const formData = new FormData(publishForm);
        const file = formData.get("file");
        if (file instanceof File && file.size > 100000000) {
            throw new Error("File vượt quá 100 MB. Hãy dùng file nhỏ hơn.");
        }
        let contentType = String(formData.get("contentType") || "").trim();
        const aliases = { image: "artwork", other: "digital_product" };
        contentType = aliases[contentType] || contentType;
        if (file instanceof File && file.size > 0) {
            const ext = file.name.split(".").pop()?.toLowerCase() || "";
            if (["mp4", "webm", "mov", "m4v"].includes(ext)) contentType = "video";
            else if (["mp3", "wav", "m4a", "ogg"].includes(ext)) contentType = "podcast";
            else if (ext === "pdf" && contentType !== "document") contentType = "ebook";
        }

        publishStatus.textContent = "Đang tạo thông tin tài liệu...";
        const response = await fetch(WORKER_API_BASE_URL.replace(/\/$/, "") + "/api/v1/library", {
            method: "POST",
            headers: {
                authorization: "Bearer " + token,
                "content-type": "application/json",
                accept: "application/json"
            },
            body: JSON.stringify({
                title: String(formData.get("title") || "").trim(),
                description: String(formData.get("description") || "").trim(),
                contentType,
                categoryId: String(formData.get("categoryId") || "").trim(),
                language: "vi"
            })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Không thể tạo tài liệu.");

        if (file instanceof File && file.size > 0) {
            const format = String(file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 20) || "bin";
            publishStatus.textContent = "Đang tải " + file.name + " (" + Math.ceil(file.size / 1024 / 1024) + " MB) lên thư viện...";
            const uploadResponse = await fetch(
                WORKER_API_BASE_URL.replace(/\/$/, "") + "/api/v1/library/" + encodeURIComponent(data.id) +
                "/upload?assetType=original&format=" + encodeURIComponent(format) + "&isPrimary=true",
                {
                    method: "PUT",
                    headers: {
                        authorization: "Bearer " + token,
                        "content-type": file.type || "application/octet-stream",
                        "x-file-name": encodeURIComponent(file.name),
                        accept: "application/json"
                    },
                    body: file
                }
            );
            const uploadData = await uploadResponse.json().catch(() => ({}));
            if (!uploadResponse.ok) throw new Error("Upload file thất bại: " + (uploadData.error || "Worker từ chối file."));
            publishStatus.textContent = "Đã thêm tài liệu và upload file thành công!";
        } else {
            publishStatus.textContent = "Đã thêm tài liệu vào thư viện.";
        }
        publishForm.reset();
        publishFileName.textContent = "Nhấp vào đây để chọn file";
    } catch (error) {
        publishStatus.textContent = error.message || "Không thể thêm tài liệu. Hãy thử lại.";
    } finally {
        publishSubmit.disabled = false;
    }
});

onAuthStateChanged(libraryAuth, user => { void checkProfile(user); });

const languageSwitcher = document.getElementById("languageSwitcher");
if (languageSwitcher) {
    languageSwitcher.value = getLanguageMode();
    languageSwitcher.addEventListener("change", event => setLanguage(event.target.value));
}
window.addEventListener("digital-library:language-change", () => {
    if (languageSwitcher) languageSwitcher.value = getLanguageMode();
    if (publishFileInput && !publishFileInput.files?.length) {
        publishFileName.textContent = i18n.t("interface.nhap-vao-day-de-chon-file");
    }
});

const themeToggle = document.getElementById("themeToggle");
const themeToggleLabel = document.getElementById("themeToggleLabel");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const THEME_STORAGE_KEY = "a5DigitalLibraryTheme";
function applyTheme(theme, persist = true) {
    const normalized = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = normalized;
    if (themeColorMeta) themeColorMeta.content = normalized === "dark" ? "#050505" : "#F5F5F7";
    if (themeToggleLabel) themeToggleLabel.textContent = i18n.t(normalized === "dark" ? "interface.dark-mode" : "interface.light-mode");
    if (themeToggle) {
        themeToggle.setAttribute("aria-pressed", String(normalized === "dark"));
        themeToggle.setAttribute("aria-label", i18n.t(normalized === "dark" ? "interface.switch-to-light-mode" : "interface.switch-to-dark-mode"));
        themeToggle.title = themeToggle.getAttribute("aria-label");
    }
    if (persist) {
        try { localStorage.setItem(THEME_STORAGE_KEY, normalized); } catch {}
    }
}
let savedTheme = "light";
try { savedTheme = localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light"; } catch {}
applyTheme(savedTheme, false);
themeToggle?.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

const siteMenuToggle = document.getElementById("siteMenuToggle");
const siteMenu = document.getElementById("siteMenu");
if (siteMenuToggle && siteMenu) {
    siteMenuToggle.addEventListener("click", () => {
        const open = siteMenu.classList.toggle("active");
        siteMenu.inert = !open;
        siteMenuToggle.setAttribute("aria-expanded", String(open));
    });
    siteMenu.addEventListener("click", event => {
        if (event.target.closest("a")) {
            siteMenu.classList.remove("active");
            siteMenu.inert = true;
            siteMenuToggle.setAttribute("aria-expanded", "false");
        }
    });
}
i18n.translatePage();
