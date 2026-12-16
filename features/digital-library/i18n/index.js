import vi from "./locales/vi.js";
import en from "./locales/en.js";
import zhCN from "./locales/zh-CN.js";

const LOCALES = Object.freeze({
    vi,
    en,
    "zh-CN": zhCN
});

const DEFAULT_LANGUAGE = "vi";
const STORAGE_KEY = "a5DigitalLibraryLanguage";
const SUPPORTED_LANGUAGES = Object.freeze(["vi", "en", "zh-CN"]);

function readSavedLanguage() {
    try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        return SUPPORTED_LANGUAGES.includes(saved) ? saved : null;
    } catch {
        return null;
    }
}

function detectBrowserLanguage() {
    const browserLanguages = Array.isArray(navigator.languages) && navigator.languages.length
        ? navigator.languages
        : [navigator.language || DEFAULT_LANGUAGE];

    for (const rawLanguage of browserLanguages) {
        const language = String(rawLanguage || "").trim().replaceAll("_", "-").toLowerCase();

        if (language === "vi" || language.startsWith("vi-")) {
            return "vi";
        }

        if (language === "en" || language.startsWith("en-")) {
            return "en";
        }

        // This project supports Simplified Chinese only.
        if (
            language === "zh" ||
            language === "zh-cn" ||
            language === "zh-sg" ||
            language === "zh-hans" ||
            language.startsWith("zh-hans-")
        ) {
            return "zh-CN";
        }
    }

    return DEFAULT_LANGUAGE;
}

function getValue(dictionary, key) {
    return String(key).split(".").reduce((value, part) => {
        if (value && typeof value === "object" && Object.prototype.hasOwnProperty.call(value, part)) {
            return value[part];
        }
        return undefined;
    }, dictionary);
}

function applyParams(value, params) {
    if (typeof value !== "string" || !params || typeof params !== "object") {
        return value;
    }

    return value.replace(/\{([\w.-]+)\}/g, (match, name) => {
        return Object.prototype.hasOwnProperty.call(params, name)
            ? String(params[name])
            : match;
    });
}

class LibraryI18n {
    constructor() {
        this.currentLanguage = readSavedLanguage() || detectBrowserLanguage();
        this.updateDocumentLanguage();
        this.updateDocumentTitle();
    }

    get language() { return this.currentLanguage; }
    get availableLanguages() { return SUPPORTED_LANGUAGES; }

    t(key, params = {}) {
        const currentValue = getValue(LOCALES[this.currentLanguage], key);
        const fallbackValue = getValue(LOCALES[DEFAULT_LANGUAGE], key);
        return applyParams(currentValue ?? fallbackValue ?? key, params);
    }

    get languageMode() { return readSavedLanguage() ? this.currentLanguage : "auto"; }

    // Only translate elements explicitly marked in HTML. No text-node scanning or DOM observer.
    translatePage(root = document) {
        if (typeof document === "undefined" || !root) return;
        root.querySelectorAll?.("[data-i18n]").forEach(element => {
            const value = this.t(element.dataset.i18n);
            if (element.textContent !== value) element.textContent = value;
        });
        const bindings = [
            ["data-i18n-placeholder", "placeholder"],
            ["data-i18n-aria", "aria-label"],
            ["data-i18n-title", "title"],
            ["data-i18n-alt", "alt"]
        ];
        for (const [dataName, attrName] of bindings) {
            root.querySelectorAll?.(`[${dataName}]`).forEach(element => {
                element.setAttribute(attrName, this.t(element.getAttribute(dataName)));
            });
        }
    }

    setLanguage(language) {
        if (language === "auto") {
            this.clearLanguagePreference();
            return this.currentLanguage;
        }

        if (!SUPPORTED_LANGUAGES.includes(language)) {
            console.warn("[Digital Library i18n] Unsupported language:", language);
            return this.currentLanguage;
        }

        this.currentLanguage = language;

        try {
            window.localStorage.setItem(STORAGE_KEY, language);
        } catch {
            // The language still works for this page if storage is blocked.
        }

        this.updateDocumentLanguage();
        this.updateDocumentTitle();
        this.translatePage();
        this.notifyLanguageChange();
        return this.currentLanguage;
    }

    clearLanguagePreference() {
        try {
            window.localStorage.removeItem(STORAGE_KEY);
        } catch {
            // Ignore storage errors and continue with browser detection.
        }

        this.currentLanguage = detectBrowserLanguage();
        this.updateDocumentLanguage();
        this.updateDocumentTitle();
        this.translatePage();
        this.notifyLanguageChange();
        return this.currentLanguage;
    }

    updateDocumentLanguage() {
        if (typeof document !== "undefined") {
            document.documentElement.lang = this.currentLanguage;
        }
    }

    updateDocumentTitle() {
        if (typeof document !== "undefined") {
            document.title = this.t("interface.tu-sach-so-cua-lop-a5");
        }
    }

    notifyLanguageChange() {
        if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
            window.dispatchEvent(new CustomEvent("digital-library:language-change", {
                detail: { language: this.currentLanguage }
            }));
        }
    }

    formatNumber(value, options = {}) {
        return new Intl.NumberFormat(this.currentLanguage, options).format(value);
    }

    formatDate(value, options = {}) {
        return new Intl.DateTimeFormat(this.currentLanguage, options).format(value);
    }
}

export const i18n = new LibraryI18n();
export const t = (key, params) => i18n.t(key, params);
export const setLanguage = (language) => i18n.setLanguage(language);
export const clearLanguagePreference = () => i18n.clearLanguagePreference();
export const getLanguage = () => i18n.language;
export const getLanguageMode = () => i18n.languageMode;
export const translatePage = () => i18n.translatePage();
export const getAvailableLanguages = () => i18n.availableLanguages;
