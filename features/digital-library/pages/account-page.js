import { libraryAuth } from "../scripts/firebase.js";
import { getActiveReadingUser, getReadingProgress } from "../scripts/reading-progress.js";
import { i18n, setLanguage, getLanguageMode } from "../i18n/index.js";
import { createAccountManager } from "../scripts/account-manager.js";
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    sendEmailVerification,
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

const WORKER_API_BASE_URL = "https://a5-digital-library-api.thanhnguyenxuan917.workers.dev";
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authSubmit = document.getElementById("authSubmit");
const authStatus = document.getElementById("authStatus");
const accountPanel = document.getElementById("accountPanel");
const signOutButton = document.getElementById("signOutButton");
const audienceSelection = document.getElementById("audienceSelection");
const audienceButtons = [...document.querySelectorAll("[data-audience]")];
const audienceStatus = document.getElementById("audienceStatus");
const refreshDiagnosticsButton = document.getElementById("refreshDiagnostics");
const diagnosticsList = document.getElementById("diagnosticsList");
const diagnosticsMessage = document.getElementById("diagnosticsMessage");
const accountDisplayName = document.getElementById("accountDisplayName");
const accountEmail = document.getElementById("accountEmail");
const accountRole = document.getElementById("accountRole");
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const detachedPublishPanel = document.createElement("section");

const readingProgressList = document.getElementById("readingProgressList");
const readingDocumentsCount = document.getElementById("readingDocumentsCount");
const readingTimeTotal = document.getElementById("readingTimeTotal");
const readingPagesTotal = document.getElementById("readingPagesTotal");
const readingLastUpdated = document.getElementById("readingLastUpdated");

function formatReadingDuration(totalSeconds) {
    const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (i18n.language === "zh-CN") return hours ? hours + "小时" + minutes + "分钟" : minutes + "分钟";
    if (hours) return i18n.language === "en" ? hours + "h " + minutes + "m" : hours + " giờ " + minutes + " phút";
    return i18n.language === "en" ? minutes + "m" : minutes + " phút";
}

function formatReadingDate(value) {
    const date = value?.toDate ? value.toDate() : value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium" }).format(date);
}

async function refreshReadingDashboard() {
    if (!readingProgressList || !libraryAuth.currentUser) return;
    readingProgressList.innerHTML = '<p class="reading-empty-state">' + i18n.t("readingProgress.loading") + '</p>';
    try {
        const user = await getActiveReadingUser();
        if (!user) {
            readingProgressList.innerHTML = '<p class="reading-empty-state">' + i18n.t("readingProgress.loginPrompt") + '</p>';
            return;
        }
        const entries = await getReadingProgress(user);
        const totalSeconds = entries.reduce((sum, entry) => sum + (Number(entry.totalReadingSeconds) || 0), 0);
        const totalPages = entries.reduce((sum, entry) => sum + (Number(entry.page) || 0), 0);
        readingDocumentsCount.textContent = i18n.formatNumber(entries.length);
        readingTimeTotal.textContent = formatReadingDuration(totalSeconds);
        readingPagesTotal.textContent = i18n.formatNumber(totalPages);
        const newest = entries[0];
        readingLastUpdated.textContent = newest ? i18n.t("readingProgress.updated", { date: formatReadingDate(newest.updatedAt || newest.lastReadAt) }) : "";
        readingProgressList.replaceChildren();
        if (!entries.length) {
            const empty = document.createElement("p");
            empty.className = "reading-empty-state";
            empty.textContent = i18n.t("readingProgress.empty");
            readingProgressList.append(empty);
            return;
        }
        entries.slice(0, 12).forEach(entry => {
            const total = Math.max(1, Number(entry.totalPages) || 1);
            const page = Math.min(total, Math.max(1, Number(entry.page) || 1));
            const percent = Math.min(100, Math.round(page / total * 100));
            const article = document.createElement("article");
            article.className = "reading-progress-entry";
            const main = document.createElement("div");
            main.className = "reading-entry-main";
            const title = document.createElement("strong");
            title.className = "reading-entry-title";
            title.textContent = entry.title || "PDF";
            const meta = document.createElement("div");
            meta.className = "reading-entry-meta";
            const pageLabel = document.createElement("span");
            pageLabel.textContent = i18n.t("readingProgress.pageProgress", { page, total, percent });
            const timeLabel = document.createElement("span");
            timeLabel.textContent = i18n.t("readingProgress.readTime", { duration: formatReadingDuration(entry.totalReadingSeconds || 0) });
            const dateLabel = document.createElement("span");
            dateLabel.textContent = formatReadingDate(entry.lastReadAt || entry.updatedAt);
            meta.append(pageLabel, timeLabel, dateLabel);
            const progress = document.createElement("div");
            progress.className = "reading-entry-progress";
            const fill = document.createElement("span");
            fill.style.width = percent + "%";
            progress.append(fill);
            main.append(title, meta, progress);
            const open = document.createElement("a");
            open.className = "reading-entry-open";
            open.href = "./reader.html?item=" + encodeURIComponent(entry.id);
            open.textContent = i18n.t("readingProgress.continueButton");
            open.setAttribute("aria-label", i18n.t("readingProgress.continueAria", { title: entry.title || "PDF" }));
            article.append(main, open);
            readingProgressList.append(article);
        });
    } catch (error) {
        console.warn("[Reading Progress] Dashboard load failed:", error);
        readingProgressList.innerHTML = '<p class="reading-empty-state">' + i18n.t("readingProgress.loadError") + '</p>';
    }
}


let authMode = "login";

const accountManager = createAccountManager({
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
    publishPanel: detachedPublishPanel,
    loadPublishedItems: async () => {}
});

function updateAuthMode(mode) {
    accountManager.setAuthMode(mode);
}

// Bind the Guest / Student audience choices on the standalone account page.
audienceButtons.forEach(button => {
    button.addEventListener("click", () => {
        void accountManager.chooseAudience(button.dataset.audience);
    });
});

modeButtons.forEach(button => {
    button.addEventListener("click", () => updateAuthMode(button.dataset.mode));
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
            const user = libraryAuth.currentUser;
            if (!user?.emailVerified) {
                await signOut(libraryAuth);
                authStatus.textContent = "Email chưa được xác minh. Hãy kiểm tra hộp thư trước.";
                return;
            }
            authStatus.textContent = "Đăng nhập thành công.";
            await accountManager.refreshAccountDiagnostics(user);
        }
    } catch (error) {
        const messages = {
            "auth/email-already-in-use": "Email này đã được đăng ký.",
            "auth/invalid-email": "Địa chỉ email không hợp lệ.",
            "auth/weak-password": "Mật khẩu cần có ít nhất 6 ký tự.",
            "auth/invalid-credential": "Email hoặc mật khẩu không chính xác.",
            "auth/too-many-requests": "Có quá nhiều lần thử. Hãy thử lại sau."
        };
        authStatus.textContent = messages[error.code] || error.message || "Không thể xử lý yêu cầu. Hãy thử lại.";
    } finally {
        authSubmit.disabled = false;
    }
});

refreshDiagnosticsButton.addEventListener("click", () => {
    void accountManager.refreshAccountDiagnostics();
});

signOutButton.addEventListener("click", async () => {
    signOutButton.disabled = true;
    try {
        await signOut(libraryAuth);
        accountRole.dataset.role = "unknown";
        authStatus.textContent = "Đã đăng xuất.";
    } catch (error) {
        diagnosticsMessage.textContent = error.message || "Không thể đăng xuất. Hãy thử lại.";
    } finally {
        signOutButton.disabled = false;
    }
});

onAuthStateChanged(libraryAuth, user => {
    const signedIn = Boolean(user);
    authForm.hidden = signedIn;
    accountPanel.hidden = !signedIn;
    if (!signedIn) {
        audienceSelection.hidden = true;
        diagnosticsList.replaceChildren();
        diagnosticsMessage.textContent = "";
        accountRole.textContent = "SIGNED OUT";
        accountRole.dataset.role = "unknown";
        accountManager.invalidateDiagnostics();
        return;
    }
    void accountManager.refreshAccountDiagnostics(user);
    void refreshReadingDashboard();
});

const languageSwitcher = document.getElementById("languageSwitcher");
if (languageSwitcher) {
    languageSwitcher.value = getLanguageMode();
    languageSwitcher.addEventListener("change", event => setLanguage(event.target.value));
}
window.addEventListener("digital-library:language-change", () => {
    if (languageSwitcher) languageSwitcher.value = getLanguageMode();
    if (libraryAuth.currentUser && !accountPanel.hidden) {
        void accountManager.refreshAccountDiagnostics();
        void refreshReadingDashboard();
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
themeToggle?.addEventListener("click", () => {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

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
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && siteMenu.classList.contains("active")) {
            siteMenu.classList.remove("active");
            siteMenu.inert = true;
            siteMenuToggle.setAttribute("aria-expanded", "false");
        }
    });
}

i18n.translatePage();
