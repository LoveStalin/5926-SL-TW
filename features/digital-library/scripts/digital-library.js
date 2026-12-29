import { libraryAuth, libraryDb } from "./firebase.js";
import { recordLibraryView } from "./view-counter.js";
import { i18n, setLanguage, getLanguageMode } from "../i18n/index.js";
import { formatBytes, formatRatio, getPrimaryAsset, formatDuration, formatRatingSummary, getItemCategory, getDeterministicTheme, escapeHtml, sortLibraryItemsByPublishedDate } from "./formatters.js";
import { createThumbnailRenderer } from "./thumbnail-renderer.js";
import { createRatingManager } from "./ratings.js";
import { createAccountManager } from "./account-manager.js";
import { createLibraryView } from "./library-view.js";
import { createItemModal } from "./item-modal.js";
import QRCode from "https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm";
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    sendEmailVerification,
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    limit,
    query,
    setDoc,
    serverTimestamp,
    where
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authSubmit = document.getElementById("authSubmit");
const authStatus = document.getElementById("authStatus");
const libraryStatus = document.getElementById("libraryStatus");
const libraryGrid = document.getElementById("libraryGrid");
const accountPanel = document.getElementById("accountPanel");
const accountDisplayName = document.getElementById("accountDisplayName");
const accountEmail = document.getElementById("accountEmail");
const accountRole = document.getElementById("accountRole");
const diagnosticsList = document.getElementById("diagnosticsList");
const diagnosticsMessage = document.getElementById("diagnosticsMessage");
const refreshDiagnosticsButton = document.getElementById("refreshDiagnostics");
const signOutButton = document.getElementById("signOutButton");
const audienceSelection = document.getElementById("audienceSelection");
const audienceStatus = document.getElementById("audienceStatus");
const audienceButtons = [...document.querySelectorAll("[data-audience]")];
const publishPanel = document.getElementById("publishPanel");
const publishForm = document.getElementById("publishForm");
const publishSubmit = document.getElementById("publishSubmit");
const publishStatus = document.getElementById("publishStatus");
const publishTypeSelect = document.getElementById("publishType");
const publishFileInput = document.getElementById("publishFile");
const publishFileName = document.getElementById("publishFileName");
const modeButtons = [...document.querySelectorAll("[data-mode]")];

const itemModal = document.getElementById("itemModal");
const itemModalClose = document.getElementById("itemModalClose");
const itemModalType = document.getElementById("itemModalType");
const itemModalTitle = document.getElementById("itemModalTitle");
const itemModalDescription = document.getElementById("itemModalDescription");
const itemMetadata = document.getElementById("itemMetadata");
const itemPreview = document.getElementById("itemPreview");
const itemModalStatus = document.getElementById("itemModalStatus");
const qrCanvas = document.getElementById("qrCanvas");
const qrTargetUrl = document.getElementById("qrTargetUrl");
const qrCopyButton = document.getElementById("qrCopyButton");
const qrDownloadButton = document.getElementById("qrDownloadButton");
const itemOpenButton = document.getElementById("itemOpenButton");
const itemRatingSummary = document.getElementById("itemRatingSummary");
const itemRatingStars = [...document.querySelectorAll(".rating-star")];
const itemRatingStatus = document.getElementById("itemRatingStatus");
const contentReportModal = document.getElementById("contentReportModal");
const contentReportClose = document.getElementById("contentReportClose");
const contentReportCancel = document.getElementById("contentReportCancel");
const contentReportForm = document.getElementById("contentReportForm");
const contentReportItemTitle = document.getElementById("contentReportItemTitle");
const contentReportReason = document.getElementById("contentReportReason");
const contentReportDetails = document.getElementById("contentReportDetails");
const contentReportStatus = document.getElementById("contentReportStatus");
const contentReportSubmit = document.getElementById("contentReportSubmit");
let currentReportItem = null;

const shelfTrack = document.getElementById("shelfTrack");
const shelfPrevBtn = document.getElementById("shelfPrevBtn");
const shelfNextBtn = document.getElementById("shelfNextBtn");
const spotlightTitle = document.getElementById("spotlightTitle");
const spotlightCoverFrame = document.getElementById("spotlightCoverFrame");
const spotlightCoverCanvas = document.getElementById("spotlightCoverCanvas");
const spotlightCategoryBadge = document.getElementById("spotlightCategoryBadge");
const spotlightFormatBadge = document.getElementById("spotlightFormatBadge");
const spotlightYearBadge = document.getElementById("spotlightYearBadge");
const spotlightAuthor = document.getElementById("spotlightAuthor");
const spotlightCategory = document.getElementById("spotlightCategory");
const spotlightRatingStars = document.getElementById("spotlightRatingStars");
const spotlightRatingSummary = document.getElementById("spotlightRatingSummary");
const spotlightDescription = document.getElementById("spotlightDescription");
const spotlightOpenBtn = document.getElementById("spotlightOpenBtn");
const spotlightDetailsBtn = document.getElementById("spotlightDetailsBtn");
const spotlightRateBtn = document.getElementById("spotlightRateBtn");
const shelfCounter = document.getElementById("shelfCounter");
const categoryPills = [...document.querySelectorAll(".category-pill")];
const librarySearchInput = document.getElementById("librarySearchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const siteMenuToggle = document.getElementById("siteMenuToggle");
const siteMenu = document.getElementById("siteMenu");
const themeToggle = document.getElementById("themeToggle");
const themeToggleLabel = document.getElementById("themeToggleLabel");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const particlesContainer = document.getElementById("particlesContainer");

const countAllEl = document.getElementById("countAll");
const countBookEl = document.getElementById("countBook");
const countPodcastEl = document.getElementById("countPodcast");
const countVideoEl = document.getElementById("countVideo");
const countOtherEl = document.getElementById("countOther");

const PUBLIC_LIBRARY_PATH = "/features/digital-library/digital-library.html";
const LOCAL_LAN_LIBRARY_URL = "https://a5-k68-website.pages.dev" + PUBLIC_LIBRARY_PATH; // Public URL used in QR codes.
const PUBLIC_LIBRARY_URL = LOCAL_LAN_LIBRARY_URL;
const PRODUCTION_WORKER_API_BASE_URL = "https://a5-digital-library-api.thanhnguyenxuan917.workers.dev";
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.platform)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const IS_SMALL_SCREEN = window.matchMedia("(max-width: 768px)").matches;
const USE_LOCAL_WORKER = new URLSearchParams(window.location.search).get("api") === "local";
const WORKER_API_BASE_URL = USE_LOCAL_WORKER
    ? "http://127.0.0.1:8787"
    : PRODUCTION_WORKER_API_BASE_URL;

let authMode = "login";
let activeItemId = null;
let currentFilter = "all";
let currentSearchQuery = "";
let allLibraryItems = [];
let filteredLibraryItems = [];

const { scheduleThumbnailRender, getPdfJs, disconnectThumbnailObserver } = createThumbnailRenderer({
    getAssetUrl: assetUrl,
    maxConcurrentRenders: IS_SMALL_SCREEN ? 1 : 2
});

function buildLibraryItemUrl(itemId) {
    return PUBLIC_LIBRARY_URL + "?item=" + encodeURIComponent(itemId) + "&source=qr";
}

function assetUrl(itemId) {
    return WORKER_API_BASE_URL.replace(/\/$/, "") +
        "/api/v1/library/" + encodeURIComponent(itemId) + "/file";
}

function audioPlayerUrl(itemId) {
    const query = "?item=" + encodeURIComponent(itemId);
    return "./pages/audio-player.html" + query + (USE_LOCAL_WORKER ? "&api=local" : "");
}

function videoPlayerUrl(itemId) {
    const query = "?item=" + encodeURIComponent(itemId);
    return "./pages/video-player.html" + query + (USE_LOCAL_WORKER ? "&api=local" : "");
}

function pdfReaderUrl(itemId) {
    const query = "?item=" + encodeURIComponent(itemId);
    return "./pages/reader.html" + query + (USE_LOCAL_WORKER ? "&api=local" : "");
}


const THEME_STORAGE_KEY = "a5DigitalLibraryTheme";

function getSavedTheme() {
    try {
        return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
    } catch {
        return "light";
    }
}

function updateThemeToggleText() {
    if (!themeToggle) return;
    const isDark = document.documentElement.dataset.theme === "dark";
    const actionLabel = i18n.t(isDark ? "interface.switch-to-light-mode" : "interface.switch-to-dark-mode");
    if (themeToggleLabel) {
        themeToggleLabel.textContent = i18n.t(isDark ? "interface.dark-mode" : "interface.light-mode");
    }
    themeToggle.setAttribute("aria-label", actionLabel);
    themeToggle.setAttribute("title", actionLabel);
    themeToggle.setAttribute("aria-pressed", String(isDark));
}

function applyTheme(theme, persist = true) {
    const normalizedTheme = theme === "dark" ? "dark" : "light";
    document.documentElement.dataset.theme = normalizedTheme;
    if (themeColorMeta) {
        themeColorMeta.setAttribute("content", normalizedTheme === "dark" ? "#0b0d12" : "#F5F5F7");
    }
    if (persist) {
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, normalizedTheme);
        } catch {
            // Theme remains active for the current page when storage is unavailable.
        }
    }
    updateThemeToggleText();
}

if (themeToggle) {
    themeToggle.addEventListener("click", () => {
        applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
    });
}
applyTheme(getSavedTheme(), false);

function formatViewCount(value) {
    const count = Number.isSafeInteger(Number(value)) && Number(value) >= 0
        ? Number(value)
        : 0;
    const viewLabel = count === 1
        ? i18n.t("interface.luot-xem-so-it")
        : i18n.t("interface.luot-xem");
    return new Intl.NumberFormat(i18n.language).format(count) + " " + viewLabel;
}

function updateLocalViewCount(itemId, count) {
    const requestedCount = Number.isSafeInteger(Number(count)) && Number(count) >= 0
        ? Number(count)
        : 0;
    const matchingItems = [...allLibraryItems, ...filteredLibraryItems]
        .filter(item => item && item.id === itemId);
    const knownCount = matchingItems.reduce(
        (highest, item) => Math.max(highest, Number(item.viewCount) || 0),
        0
    );
    const normalizedCount = Math.max(requestedCount, knownCount);

    matchingItems.forEach(item => { item.viewCount = normalizedCount; });

    document.querySelectorAll("[data-view-count-for]").forEach(element => {
        if (element.dataset.viewCountFor === itemId) {
            element.textContent = formatViewCount(normalizedCount);
        }
    });

    const modalCount = document.getElementById("itemViewCount");
    if (activeItemId === itemId && modalCount) {
        modalCount.textContent = formatViewCount(normalizedCount);
    }
}

async function recordItemView(itemId) {
    try {
        const knownCount = [...allLibraryItems, ...filteredLibraryItems]
            .filter(item => item && item.id === itemId)
            .reduce((highest, item) => Math.max(highest, Number(item.viewCount) || 0), 0);
        await recordLibraryView(itemId);
        updateLocalViewCount(itemId, knownCount + 1);
        return knownCount + 1;
    } catch (error) {
        console.warn("[Digital Library] Không thể ghi nhận lượt xem:", error);
        return null;
    }
}

function paintRatingStars(rating) {
    itemRatingStars.forEach(button => {
        const value = Number(button.dataset.rating);
        button.classList.toggle("selected", value <= rating);
    });
}

// Prefer file format and MIME type when classifying content.
// Render the first PDF page for the book cover.
// Capture a video frame for its cover.
const { fetchSpotlightRating, loadItemRating, saveItemRating } = createRatingManager({
    libraryDb, libraryAuth, collection, getDocs, doc, getDoc, setDoc,
    serverTimestamp, i18n, itemRatingStatus, itemRatingSummary,
    itemRatingStars, spotlightRatingSummary, spotlightRatingStars,
    paintRatingStars, formatRatingSummary
});

const {
    setAuthMode,
    addDiagnostic,
    addDiagnosticValue,
    chooseAudience,
    refreshAccountDiagnostics,
    invalidateDiagnostics
} = createAccountManager({
    libraryAuth,
    i18n,
    workerApiBaseUrl: WORKER_API_BASE_URL,
    modeButtons,
    authSubmit,
    authPassword,
    authStatus,
    setAuthModeValue: mode => { authMode = mode; },
    audienceButtons,
    audienceStatus,
    refreshDiagnosticsButton,
    diagnosticsList,
    diagnosticsMessage,
    accountDisplayName,
    accountEmail,
    accountRole,
    audienceSelection,
    publishPanel,
    loadPublishedItems
});

const {
    appendMetadata,
    renderItemPreview,
    openItemModal,
    closeItemModal
} = createItemModal({
    itemPreview, itemMetadata, itemModal, itemModalType, itemModalTitle,
    itemModalDescription, itemModalStatus, itemRatingSummary, itemRatingStatus,
    itemRatingStars, qrTargetUrl, itemOpenButton, qrCanvas, i18n,
    getPrimaryAsset, assetUrl, formatDuration, formatRatio, formatBytes,
    getPdfJs, formatViewCount, paintRatingStars, loadItemRating,
    buildLibraryItemUrl, audioPlayerUrl, videoPlayerUrl, pdfReaderUrl, recordItemView,
    QRCode, workerApiBaseUrl: WORKER_API_BASE_URL,
    setActiveItemId: value => { activeItemId = value; }
});

function closeContentReport() {
    if (!contentReportModal) return;
    contentReportModal.hidden = true;
    contentReportForm?.reset();
    contentReportStatus.textContent = "";
    currentReportItem = null;
}

function openContentReport(item) {
    const user = libraryAuth.currentUser;
    if (!user || !user.emailVerified || !["guest", "student"].includes(accountRole.dataset.audience) || accountRole.dataset.role !== "viewer") {
        contentReportStatus.textContent = i18n.t("contentReport.loginRequired");
        contentReportModal.hidden = false;
        return;
    }
    currentReportItem = item;
    contentReportItemTitle.textContent = item?.title || i18n.t("interface.tai-lieu-chua-co-tieu-de");
    contentReportReason.value = "";
    contentReportDetails.value = "";
    contentReportStatus.textContent = "";
    contentReportSubmit.disabled = false;
    contentReportSubmit.textContent = i18n.t("contentReport.submit");
    contentReportModal.hidden = false;
    contentReportReason.focus();
}

contentReportClose?.addEventListener("click", closeContentReport);
contentReportCancel?.addEventListener("click", closeContentReport);
contentReportModal?.addEventListener("click", event => {
    if (event.target === contentReportModal) closeContentReport();
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape" && contentReportModal && !contentReportModal.hidden) closeContentReport();
});
contentReportForm?.addEventListener("submit", async event => {
    event.preventDefault();
    const user = libraryAuth.currentUser;
    if (!currentReportItem || !user || !user.emailVerified || !["guest", "student"].includes(accountRole.dataset.audience) || accountRole.dataset.role !== "viewer") {
        contentReportStatus.textContent = i18n.t("contentReport.loginRequired");
        return;
    }
    const reason = contentReportReason.value;
    if (!["incorrect", "broken", "copyright", "inappropriate", "other"].includes(reason)) {
        contentReportReason.reportValidity();
        return;
    }
    contentReportSubmit.disabled = true;
    contentReportStatus.textContent = "";
    try {
        const reportId = String(currentReportItem.id) + "_" + user.uid;
        await setDoc(doc(libraryDb, "contentReports", reportId), {
            itemId: String(currentReportItem.id),
            itemTitle: String(currentReportItem.title || "Untitled").slice(0, 160),
            itemCategory: String(getItemCategory(currentReportItem) || "other").slice(0, 40),
            reason,
            details: String(contentReportDetails.value || "").trim().slice(0, 1000),
            status: "pending",
            reporterUid: user.uid,
            reporterName: String(accountDisplayName.textContent || user.displayName || "Guest").slice(0, 100),
            createdAt: serverTimestamp()
        });
        contentReportStatus.textContent = i18n.t("contentReport.success");
        contentReportForm.reset();
        window.setTimeout(closeContentReport, 1500);
    } catch (error) {
        console.error("Digital Library content report:", error);
        contentReportStatus.textContent = i18n.t("contentReport.error");
        contentReportSubmit.disabled = false;
    }
});

const {
    renderBookshelf,
    setActiveShelfBook,
    scrollActiveBookIntoView,
    navigateShelf,
    updateSpotlight,
    renderCollectionGrid,
    renderLocalizedContent,
    resetActiveShelfIndex
} = createLibraryView({
    shelfTrack, shelfPrevBtn, shelfNextBtn, spotlightTitle,
    spotlightCoverFrame, spotlightCoverCanvas, isSmallScreen: IS_SMALL_SCREEN,
    spotlightCategoryBadge, spotlightFormatBadge, spotlightYearBadge,
    spotlightAuthor, spotlightCategory, spotlightRatingStars,
    spotlightRatingSummary, spotlightDescription, spotlightOpenBtn,
    spotlightDetailsBtn, spotlightRateBtn, shelfCounter, libraryGrid,
    libraryStatus, accountRole, i18n, getDeterministicTheme, getItemCategory,
    escapeHtml, scheduleThumbnailRender, disconnectThumbnailObserver,
    fetchSpotlightRating, audioPlayerUrl, videoPlayerUrl, pdfReaderUrl, assetUrl,
    recordItemView, openItemModal, formatViewCount, libraryAuth,
    workerApiBaseUrl: WORKER_API_BASE_URL, loadPublishedItems, openContentReport,
    getFilteredLibraryItems: () => filteredLibraryItems,
    getCurrentFilter: () => currentFilter
});

function updateCategoryCounters() {
    let bookCount = 0;
    let podcastCount = 0;
    let videoCount = 0;
    let otherCount = 0;

    allLibraryItems.forEach(item => {
        const cat = getItemCategory(item);
        if (cat === "book") bookCount++;
        else if (cat === "podcast") podcastCount++;
        else if (cat === "video") videoCount++;
        else otherCount++;
    });

    if (countAllEl) countAllEl.textContent = allLibraryItems.length;
    if (countBookEl) countBookEl.textContent = bookCount;
    if (countPodcastEl) countPodcastEl.textContent = podcastCount;
    if (countVideoEl) countVideoEl.textContent = videoCount;
    if (countOtherEl) countOtherEl.textContent = otherCount;
}

function filterLibraryItems() {
    filteredLibraryItems = allLibraryItems.filter(item => {
        const cat = getItemCategory(item);
        if (currentFilter !== "all" && cat !== currentFilter) {
            return false;
        }
        if (currentSearchQuery) {
            const q = currentSearchQuery.toLowerCase();
            const title = String(item.title || "").toLowerCase();
            const desc = String(item.description || "").toLowerCase();
            const authors = Array.isArray(item.authors) ? item.authors.join(" ").toLowerCase() : "";
            const catId = String(item.categoryId || "").toLowerCase();
            if (!title.includes(q) && !desc.includes(q) && !authors.includes(q) && !catId.includes(q)) {
                return false;
            }
        }
        return true;
    });

    resetActiveShelfIndex();
    renderBookshelf();
    renderCollectionGrid();
}

function createAmbientParticles() {
    if (!particlesContainer) return;
    particlesContainer.replaceChildren();
    for (let i = 0; i < 18; i++) {
        const p = document.createElement("div");
        p.className = "shelf-particle";
        p.style.left = Math.random() * 95 + "%";
        p.style.bottom = Math.random() * 80 + "%";
        p.style.animationDelay = Math.random() * 8 + "s";
        p.style.animationDuration = 7 + Math.random() * 7 + "s";
        particlesContainer.append(p);
    }
}

itemModalClose.addEventListener("click", closeItemModal);
itemRatingStars.forEach(button => {
    button.addEventListener("click", () => {
        if (!activeItemId) return;
        saveItemRating(activeItemId, Number(button.dataset.rating));
    });
});

itemModal.addEventListener("click", event => {
    if (event.target === itemModal) closeItemModal();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !itemModal.hidden) {
        closeItemModal();
        return;
    }
    if (itemModal.hidden && !document.activeElement.matches("input, textarea, select")) {
        if (event.key === "ArrowLeft") {
            navigateShelf(-1);
        } else if (event.key === "ArrowRight") {
            navigateShelf(1);
        }
    }
});

qrCopyButton.addEventListener("click", async () => {
    try {
        await navigator.clipboard.writeText(qrTargetUrl.textContent);
        itemModalStatus.textContent = i18n.t("interface.a-sao-chep-lien-ket-tai-lieu");
    } catch {
        itemModalStatus.textContent = i18n.t("interface.khong-the-sao-chep-tu-dong-hay-sao-chep-lien-ket-ben-tren");
    }
});

qrDownloadButton.addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = "a5-digital-library-qr.png";
    link.href = qrCanvas.toDataURL("image/png");
    link.click();
});


modeButtons.forEach(button => {
    button.addEventListener("click", () => setAuthMode(button.dataset.mode));
});

audienceButtons.forEach(button => {
    button.addEventListener("click", () => chooseAudience(button.dataset.audience));
});

if (publishFileInput && publishTypeSelect) {
    publishFileInput.addEventListener("change", () => {
        const file = publishFileInput.files?.[0];
        if (!file) {
            if (publishFileName) publishFileName.textContent = "Nhấp vào đây để chọn file";
            return;
        }
        if (publishFileName) {
            publishFileName.textContent = file.name;
            publishFileName.title = file.name;
        }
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
    publishSubmit.disabled = true;

    try {
        const user = libraryAuth.currentUser;
        if (!user) throw new Error("Phiên đăng nhập đã hết hạn.");

        const idToken = await user.getIdToken();
        const formData = new FormData(publishForm);
        const file = formData.get("file");

        if (file instanceof File && file.size > 100000000) {
            throw new Error("File vượt quá 100 MB. Hãy dùng file nhỏ hơn.");
        }

        let contentType = String(formData.get("contentType") || "").trim();

        const contentTypeAliases = {
            image: "artwork",
            other: "digital_product"
        };
        contentType = contentTypeAliases[contentType] || contentType;

        if (file instanceof File && file.size > 0) {
            const ext = file.name.split(".").pop()?.toLowerCase() || "";
            if (["mp4", "webm", "mov", "m4v"].includes(ext)) {
                contentType = "video";
            } else if (["mp3", "wav", "m4a", "ogg"].includes(ext)) {
                contentType = "podcast";
            } else if (ext === "pdf" && contentType !== "document") {
                contentType = "ebook";
            }
        }

        publishStatus.textContent = "Đang tạo thông tin tài liệu...";
        const response = await fetch(WORKER_API_BASE_URL.replace(/\/$/, "") + "/api/v1/library", {
            method: "POST",
            headers: {
                authorization: "Bearer " + idToken,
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
            const format = String(file.name.split(".").pop() || "bin")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "")
                .slice(0, 20) || "bin";

            publishStatus.textContent = "Đang tải " + file.name + " (" + Math.ceil(file.size / 1024 / 1024) + " MB) lên thư viện...";
            publishStatus.textContent = "Đang tải lên thư viện...";

            const uploadResponse = await fetch(
                WORKER_API_BASE_URL.replace(/\/$/, "") +
                "/api/v1/library/" + encodeURIComponent(data.id) +
                "/upload?assetType=original&format=" + encodeURIComponent(format) +
                "&isPrimary=true",
                {
                    method: "PUT",
                    headers: {
                        authorization: "Bearer " + idToken,
                        "content-type": file.type || "application/octet-stream",
                        "x-file-name": encodeURIComponent(file.name),
                        accept: "application/json"
                    },
                    body: file
                }
            );

            const uploadData = await uploadResponse.json().catch(() => ({}));
            if (!uploadResponse.ok) {
                throw new Error("Upload file thất bại: " + (uploadData.error || "Worker từ chối file."));
            }

            publishStatus.textContent = "Đã thêm tài liệu và upload file thành công!";
        } else {
            publishStatus.textContent = "Đã thêm tài liệu vào thư viện.";
        }

        publishForm.reset();
        await loadPublishedItems();
    } catch (error) {
        publishStatus.textContent = error.message || "Không thể thêm tài liệu. Hãy thử lại.";
    } finally {
        publishSubmit.disabled = false;
    }
});

authForm.addEventListener("submit", async event => {
    event.preventDefault();
    authSubmit.disabled = true;
    authStatus.textContent = "Đang xử lý...";

    const email = authEmail.value.trim();
    const password = authPassword.value;

    try {
        if (authMode === "register") {
            const credential = await createUserWithEmailAndPassword(libraryAuth, email, password);
            await sendEmailVerification(credential.user);
            await signOut(libraryAuth);
            authStatus.textContent = "Đã tạo tài khoản. Hãy mở email để xác minh trước khi đăng nhập.";
        } else {
            const credential = await signInWithEmailAndPassword(libraryAuth, email, password);
            await credential.user.reload();
            const currentUser = libraryAuth.currentUser;

            if (!currentUser?.emailVerified) {
                await signOut(libraryAuth);
                authStatus.textContent = "Email chưa được xác minh. Hãy kiểm tra hộp thư trước.";
                return;
            }

            authStatus.textContent = "Đăng nhập thành công!";
            await refreshAccountDiagnostics(currentUser);
        }
    } catch (error) {
        const messages = {
            "auth/email-already-in-use": "Email này đã được đăng ký.",
            "auth/invalid-email": "Địa chỉ email không hợp lệ.",
            "auth/weak-password": "Mật khẩu chưa đủ mạnh (tối thiểu 6 ký tự).",
            "auth/invalid-credential": "Email hoặc mật khẩu không chính xác.",
            "auth/too-many-requests": "Có quá nhiều lần thử. Hãy thử lại sau."
        };
        authStatus.textContent = messages[error.code] || "Không thể xử lý yêu cầu. Kiểm tra thông tin và thử lại.";
    } finally {
        authSubmit.disabled = false;
    }
});

refreshDiagnosticsButton.addEventListener("click", () => refreshAccountDiagnostics());
signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    try {
        await signOut(libraryAuth);
        accountRole.dataset.role = "unknown";
        accountRole.dataset.audience = "";
        await loadPublishedItems();
        authStatus.textContent = "Đã đăng xuất.";
    } catch (error) {
        diagnosticsMessage.textContent = "Không thể đăng xuất. Hãy thử lại.";
    } finally {
        signOutButton.disabled = false;
    }
});

onAuthStateChanged(libraryAuth, user => {
    const signedIn = Boolean(user);
    authForm.hidden = signedIn;
    accountPanel.hidden = !signedIn;
    if (user) {
        void refreshAccountDiagnostics(user);
    } else {
        invalidateDiagnostics();
        diagnosticsList.replaceChildren();
        diagnosticsMessage.textContent = "";
        accountRole.textContent = "SIGNED OUT";
        accountRole.dataset.role = "unknown";
        accountRole.dataset.audience = "";
        audienceSelection.hidden = true;
        publishPanel.hidden = true;
    }
});

// Load the published library items.
async function loadPublishedItems() {
    try {
        let documents = [];
        let workerLoadError = null;

        try {
            const response = await fetch(
                WORKER_API_BASE_URL.replace(/\/$/, "") + "/api/v1/library?limit=50",
                { headers: { accept: "application/json" } }
            );
            const payload = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(payload.error || "Worker không tải được thư viện.");
            documents = (Array.isArray(payload.items) ? payload.items : []).map(item => {
                const primaryAsset = item.primaryAsset || null;
                return {
                    ...item,
                    primaryAsset,
                    format: String(item.format || primaryAsset?.format || "").toLowerCase(),
                    mimeType: String(item.mimeType || primaryAsset?.mimeType || "").toLowerCase()
                };
            });
        } catch (error) {
            workerLoadError = error;
            console.warn("Worker catalogue request failed; falling back to Firestore.", error);
        }

        if (!documents.length) {
            const publishedQuery = query(
                collection(libraryDb, "libraryItems"),
                where("status", "==", "published"),
                limit(50)
            );
            const snapshot = await getDocs(publishedQuery);

            documents = await Promise.all(snapshot.docs.map(async docSnap => {
                const data = docSnap.data();
                let primaryAsset = null;
                let format = "";
                let mimeType = "";

                try {
                    const assetsSnap = await getDocs(collection(libraryDb, "libraryItems", docSnap.id, "assets"));
                    const assets = assetsSnap.docs.map(asset => ({ id: asset.id, ...asset.data() }));
                    primaryAsset = assets.find(asset => asset.isPrimary === true)
                        || assets.find(asset => asset.assetType === "original")
                        || assets[0]
                        || null;
                    if (primaryAsset) {
                        format = String(primaryAsset.format || "").toLowerCase();
                        mimeType = String(primaryAsset.mimeType || "").toLowerCase();
                    }
                } catch (error) {
                    console.warn("Asset metadata fallback failed for", docSnap.id, error);
                }

                return { id: docSnap.id, ...data, primaryAsset, format, mimeType };
            }));
        }

        if (!documents.length) {
            allLibraryItems = [];
            filteredLibraryItems = [];
            updateCategoryCounters();
            renderBookshelf();
            renderCollectionGrid();
            if (libraryStatus) libraryStatus.textContent = "Chưa có tài liệu nào được xuất bản trong thư viện.";
            return;
        }

        sortLibraryItemsByPublishedDate(documents);

        allLibraryItems = documents;
        updateCategoryCounters();
        filterLibraryItems();

        const pageParams = new URLSearchParams(window.location.search);
        const requestedItemId = pageParams.get("item");
        const openedFromQr = pageParams.get("source") === "qr";
        if (requestedItemId) {
            const matchIdx = filteredLibraryItems.findIndex(i => i.id === requestedItemId);
            if (matchIdx !== -1) {
                setActiveShelfBook(matchIdx);
                if (openedFromQr) await recordItemView(requestedItemId);
                await openItemModal(requestedItemId);
            }
        }

        if (workerLoadError) {
            console.warn("Library is shown using Firestore fallback; investigate Worker catalogue endpoint.");
        }
    } catch (error) {
        console.error("Digital Library loading error:", error);
        allLibraryItems = [];
        filteredLibraryItems = [];
        updateCategoryCounters();
        renderBookshelf();
        renderCollectionGrid();
        if (libraryStatus) {
            libraryStatus.textContent = "Chưa kết nối được thư viện. Hãy kiểm tra kết nối mạng và thử tải lại trang.";
        }
    }
}

categoryPills.forEach(pill => {
    pill.addEventListener("click", () => {
        categoryPills.forEach(p => {
            p.classList.toggle("active", p === pill);
            p.setAttribute("aria-selected", p === pill ? "true" : "false");
        });
        currentFilter = pill.dataset.filter || "all";
        filterLibraryItems();
    });
});

if (shelfPrevBtn) {
    shelfPrevBtn.addEventListener("click", () => navigateShelf(-1));
}
if (shelfNextBtn) {
    shelfNextBtn.addEventListener("click", () => navigateShelf(1));
}

if (librarySearchInput) {
    librarySearchInput.addEventListener("input", event => {
        currentSearchQuery = event.target.value.trim();
        if (clearSearchBtn) clearSearchBtn.hidden = !currentSearchQuery;
        filterLibraryItems();
    });
}

if (clearSearchBtn) {
    clearSearchBtn.addEventListener("click", () => {
        if (librarySearchInput) {
            librarySearchInput.value = "";
            currentSearchQuery = "";
            clearSearchBtn.hidden = true;
            filterLibraryItems();
        }
    });
}

if (siteMenuToggle && siteMenu) {
    const closeSiteMenu = () => {
        siteMenu.classList.remove("active");
        siteMenu.inert = true;
        siteMenuToggle.setAttribute("aria-expanded", "false");
        siteMenuToggle.setAttribute("aria-label", i18n.t("interface.mo-menu-dieu-huong"));
        siteMenuToggle.focus();
    };

    siteMenuToggle.addEventListener("click", () => {
        const isOpen = siteMenu.classList.toggle("active");
        siteMenu.inert = !isOpen;
        siteMenuToggle.setAttribute("aria-expanded", String(isOpen));
        siteMenuToggle.setAttribute("aria-label", isOpen ? i18n.t("interface.dong-menu-dieu-huong") : i18n.t("interface.mo-menu-dieu-huong"));
    });

    siteMenu.addEventListener("click", event => {
        if (event.target.closest("a")) {
            siteMenu.classList.remove("active");
            siteMenu.inert = true;
            siteMenuToggle.setAttribute("aria-expanded", "false");
            siteMenuToggle.setAttribute("aria-label", i18n.t("interface.mo-menu-dieu-huong"));
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && siteMenu.classList.contains("active")) {
            closeSiteMenu();
        }
    });
}

let touchStartX = 0;
let touchStartY = 0;
if (shelfTrack) {
    shelfTrack.addEventListener("touchstart", e => {
        const touch = e.changedTouches[0];
        touchStartX = touch.screenX;
        touchStartY = touch.screenY;
    }, { passive: true });

    shelfTrack.addEventListener("touchend", e => {
        const touch = e.changedTouches[0];
        const diffX = touchStartX - touch.screenX;
        const diffY = touchStartY - touch.screenY;
        
        if (Math.abs(diffX) > 45 && Math.abs(diffX) > Math.abs(diffY) * 1.35) {
            navigateShelf(diffX > 0 ? 1 : -1);
        }
    }, { passive: true });
}

// This thing need to add the refresh
const languageSwitcher = document.getElementById("languageSwitcher");
if (languageSwitcher) {
    languageSwitcher.value = getLanguageMode();
    languageSwitcher.addEventListener("change", event => {
        setLanguage(event.target.value);
    });
}

window.addEventListener("digital-library:language-change", () => {
    if (languageSwitcher) languageSwitcher.value = getLanguageMode();
    updateThemeToggleText();
    if (publishFileInput && publishFileName && !publishFileInput.files?.length) {
        publishFileName.textContent = i18n.t("interface.nhap-vao-day-de-chon-file");
    }

    // Rebuild JavaScript-rendered content so labels, buttons and empty states
    // follow the newly selected locale without reloading the whole page.
    updateCategoryCounters();
    renderLocalizedContent();

    document.querySelectorAll("[data-view-count-for]").forEach(element => {
        const item = allLibraryItems.find(candidate => candidate.id === element.dataset.viewCountFor);
        if (item) element.textContent = formatViewCount(item.viewCount);
    });

    // If a detail dialog is open, reload its localized labels and metadata.
    if (activeItemId && itemModal && !itemModal.hidden) {
        void openItemModal(activeItemId);
    }

    // Account diagnostics are generated dynamically; refresh them only when
    // the account panel is visible so their status labels use the new locale.
    if (accountPanel && !accountPanel.hidden && libraryAuth.currentUser) {
        void refreshAccountDiagnostics();
    }
});

i18n.translatePage();
createAmbientParticles();
loadPublishedItems();
