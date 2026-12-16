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
        this.textNodes = new WeakMap();
        this.attributes = new WeakMap();
        this.observer = null;
        this.updateDocumentLanguage();
    }

    get language() {
        return this.currentLanguage;
    }

    get availableLanguages() {
        return SUPPORTED_LANGUAGES;
    }

    t(key, params = {}) {
        const currentValue = getValue(LOCALES[this.currentLanguage], key);
        const fallbackValue = getValue(LOCALES[DEFAULT_LANGUAGE], key);
        const value = currentValue ?? fallbackValue ?? key;
        return applyParams(value, params);
    }

    get languageMode() {
        return readSavedLanguage() ? this.currentLanguage : "auto";
    }

    translateText(source) {
        const current = LOCALES[this.currentLanguage]?.ui || {};
        const fallback = LOCALES[DEFAULT_LANGUAGE]?.ui || {};
        const dictionaryValue = current[source] ?? fallback[source];
        if (dictionaryValue !== undefined) return dictionaryValue;

        let match = source.match(/^Tác phẩm (\d+ \/ \d+)$/);
        if (match) return this.currentLanguage === "en" ? `Item ${match[1]}` : this.currentLanguage === "zh-CN" ? `作品 ${match[1]}` : source;
        match = source.match(/^Đang hiển thị (\d+) tài liệu từ cơ sở dữ liệu\.$/);
        if (match) return this.currentLanguage === "en" ? `Showing ${match[1]} items from the database.` : this.currentLanguage === "zh-CN" ? `正在显示数据库中的 ${match[1]} 项资料。` : source;
        match = source.match(/^(\d+(?:\.\d+)?)\/5 · (\d+) đánh giá$/);
        if (match) return this.currentLanguage === "en" ? `${match[1]}/5 · ${match[2]} ratings` : this.currentLanguage === "zh-CN" ? `${match[1]}/5 · ${match[2]}条评分` : source;
        match = source.match(/^Đã lưu đánh giá (\d)\/5 sao\.$/);
        if (match) return this.currentLanguage === "en" ? `Rating saved: ${match[1]}/5 stars.` : this.currentLanguage === "zh-CN" ? `评分已保存：${match[1]}/5星。` : source;
        match = source.match(/^Bạn đã đánh giá (\d)\/5 sao\. Có thể chọn lại đánh giá-ấn lại thôi\.$/);
        if (match) return this.currentLanguage === "en" ? `You rated this item ${match[1]}/5. You can change your rating.` : this.currentLanguage === "zh-CN" ? `您已评为${match[1]}/5星，可以重新评分。` : source;
        match = source.match(/^Đang tải (.+) \(([\d.]+) MB\) lên thư viện\.\.\.$/);
        if (match) return this.currentLanguage === "en" ? `Uploading ${match[1]} (${match[2]} MB) to the library...` : this.currentLanguage === "zh-CN" ? `正在上传 ${match[1]}（${match[2]} MB）到图书馆……` : source;
        match = source.match(/^Xóa tài liệu này khỏi database\?\n\n([\s\S]+)\n\nFile và metadata sẽ bị xóa vĩnh viễn khỏi Backblaze B2 và Firestore Database\(đối với dev mode\)\.$/);
        if (match) return this.currentLanguage === "en" ? `Delete this item from the database?\n\n${match[1]}\n\nThe file and its details will be deleted for good.` : this.currentLanguage === "zh-CN" ? `确定从数据库中删除此资料吗？\n\n${match[1]}\n\n文件及相关信息将被永久删除。` : source;
        return source;
    }

    translatePage() {
        if (typeof document === "undefined" || !document.documentElement) return;

        const excluded = [
            "#spotlightTitle", "#spotlightAuthor", "#spotlightCategory", "#spotlightDescription",
            "#itemModalTitle", "#itemModalDescription", "#qrTargetUrl",
            "#accountDisplayName", "#accountEmail", "#publishFileName",
            "#libraryGrid .book-card h3", "#libraryGrid .book-card-body > p",
            "#shelfTrack .cover-title", "#shelfTrack .cover-author",
            "#shelfTrack .spine-title-vertical", ".cover-title", ".cover-author",
            ".spine-title-vertical"
        ].join(",");

        const translateNode = node => {
            if (!node || !node.parentElement || node.parentElement.closest(excluded)) return;
            const currentText = node.nodeValue;
            const state = this.textNodes.get(node);
            if (!state || currentText !== state.last) {
                this.textNodes.set(node, { source: currentText, last: currentText });
            }
            const record = this.textNodes.get(node);
            const translated = this.translateText(record.source.trim());
            const leading = record.source.match(/^\s*/)?.[0] || "";
            const trailing = record.source.match(/\s*$/)?.[0] || "";
            const next = translated === record.source.trim()
                ? record.source
                : leading + translated + trailing;
            if (node.nodeValue !== next) {
                record.last = next;
                node.nodeValue = next;
            } else {
                record.last = next;
            }
        };

        const translateAttributes = element => {
            if (element.closest?.(excluded)) return;
            for (const name of ["placeholder", "aria-label", "title", "alt"]) {
                if (!element.hasAttribute(name)) continue;
                const currentValue = element.getAttribute(name);
                let records = this.attributes.get(element);
                if (!records) {
                    records = new Map();
                    this.attributes.set(element, records);
                }
                let record = records.get(name);
                if (!record || currentValue !== record.last) {
                    record = { source: currentValue, last: currentValue };
                    records.set(name, record);
                }
                const next = this.translateText(record.source);
                if (currentValue !== next) element.setAttribute(name, next);
                record.last = next;
            }
        };

        const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) translateNode(node);
        document.querySelectorAll("*").forEach(translateAttributes);

        if (this.observer) this.observer.disconnect();
        if (!this.observer) {
            this.observer = new MutationObserver(records => {
                for (const record of records) {
                    if (record.type === "characterData") {
                        translateNode(record.target);
                    } else {
                        record.addedNodes?.forEach(added => {
                            if (added.nodeType === Node.TEXT_NODE) translateNode(added);
                            else if (added.nodeType === Node.ELEMENT_NODE) {
                                const childWalker = document.createTreeWalker(added, NodeFilter.SHOW_TEXT);
                                let child;
                                while ((child = childWalker.nextNode())) translateNode(child);
                                translateAttributes(added);
                                added.querySelectorAll?.("*").forEach(translateAttributes);
                            }
                        });
                        if (record.type === "attributes") translateAttributes(record.target);
                    }
                }
            });
        }
        this.observer.observe(document.documentElement, {
            subtree: true, childList: true, characterData: true, attributes: true,
            attributeFilter: ["placeholder", "aria-label", "title", "alt"]
        });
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
        this.translatePage();
        this.notifyLanguageChange();
        return this.currentLanguage;
    }

    updateDocumentLanguage() {
        if (typeof document !== "undefined") {
            document.documentElement.lang = this.currentLanguage;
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
