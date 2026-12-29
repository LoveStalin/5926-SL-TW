import { recordLibraryView } from "./view-counter.js";
import { i18n } from "../i18n/index.js";
import { createSmartAnnotation } from "./smart-annotation.js";
import { getActiveReadingUser, getReadingProgress, getReadingProgressItem, saveReadingProgress, deleteReadingProgress } from "./reading-progress.js";

(() => {
    "use strict";

    const PRODUCTION_API = "https://a5-digital-library-api.thanhnguyenxuan917.workers.dev";
    const params = new URLSearchParams(window.location.search);
    const itemId = params.get("item");
    const apiBase = (params.get("api") === "local" ? "http://127.0.0.1:8787" : PRODUCTION_API).replace(/\/$/, "");
    const $ = id => document.getElementById(id);
    const els = {
        back: $("backToLibrary"), title: $("documentTitle"), meta: $("documentMeta"),
        status: $("readerStatus"), error: $("readerError"), errorTitle: $("errorTitle"),
        errorMessage: $("errorMessage"), pageWrap: $("pageWrap"), canvas: $("pdfCanvas"),
        pageNumber: $("pageNumber"), pageCount: $("pageCount"), previous: $("previousPage"),
        next: $("nextPage"), zoomOut: $("zoomOut"), zoomIn: $("zoomIn"), zoomValue: $("zoomValue"),
        bookmark: $("bookmarkButton"), bookmarkList: $("bookmarkList"), historyList: $("historyList"),
        thumbnailList: $("thumbnailList"), thumbnailCount: $("thumbnailCount"),
        sidebar: $("readerSidebar"), workspace: $("readerWorkspace"), searchPanel: $("searchPanel"),
        searchInput: $("searchInput"), searchResults: $("searchResults"), indicator: $("readingIndicator")
    };

    const STRINGS = {
        vi: { pages:"Trang", bookmarks:"Dấu trang", history:"Lịch sử", annotations:"Ghi chú", thumbnails:"Hình thu nhỏ", savedPages:"Trang đã lưu", readingHistory:"Lịch sử đọc", clearHistoryLabel:"Xóa lịch sử của tài liệu này", search:"Tìm", close:"Đóng", previous:"Trang trước", next:"Trang sau", zoomOut:"Thu nhỏ", zoomIn:"Phóng to", fullscreen:"Toàn màn hình", loading:"Đang chuẩn bị tài liệu…", invalid:"Đường dẫn tài liệu không hợp lệ.", missing:"Không tìm thấy tài liệu đã xuất bản.", noFile:"Tài liệu chưa có file PDF công khai.", notPdf:"Tài liệu này không phải PDF được hỗ trợ.", loadError:"Không thể mở PDF. Hãy quay lại thư viện và thử lại.", page:"Trang", of:"trên", ready:"Sẵn sàng", fit:"Vừa trang", bookmark:"Đánh dấu trang", removeBookmark:"Bỏ đánh dấu", noBookmarks:"Chưa có trang được đánh dấu.", noHistory:"Chưa có lịch sử đọc.", clearHistory:"Đã xóa lịch sử đọc của tài liệu này.", searching:"Đang tìm kiếm…", noResults:"Không tìm thấy kết quả.", result:"kết quả", searchPlaceholder:"Tìm kiếm trong PDF…", saved:"Đã lưu tiến độ đọc", back:"Quay lại thư viện" },
        en: { pages:"Pages", bookmarks:"Bookmarks", history:"History", annotations:"Notes", thumbnails:"Page thumbnails", savedPages:"Saved pages", readingHistory:"Reading history", clearHistoryLabel:"Clear this document’s history", search:"Search", close:"Close", previous:"Previous page", next:"Next page", zoomOut:"Zoom out", zoomIn:"Zoom in", fullscreen:"Full screen", loading:"Preparing your document…", invalid:"This document link is invalid.", missing:"Published document not found.", noFile:"This document has no public PDF file.", notPdf:"This item is not a supported PDF.", loadError:"Unable to open this PDF. Return to the library and try again.", page:"Page", of:"of", ready:"Ready", fit:"Fit", bookmark:"Bookmark page", removeBookmark:"Remove bookmark", noBookmarks:"No bookmarked pages yet.", noHistory:"No reading history yet.", clearHistory:"Reading history for this document was cleared.", searching:"Searching…", noResults:"No results found.", result:"results", searchPlaceholder:"Search in this PDF…", saved:"Reading progress saved", back:"Back to library" },
        "zh-CN": { pages:"页面", bookmarks:"书签", history:"历史", annotations:"笔记", thumbnails:"页面缩略图", savedPages:"已保存页面", readingHistory:"阅读历史", clearHistoryLabel:"清除此文档的历史记录", search:"搜索", close:"关闭", previous:"上一页", next:"下一页", zoomOut:"缩小", zoomIn:"放大", fullscreen:"全屏", loading:"正在准备文档…", invalid:"文档链接无效。", missing:"找不到已发布的文档。", noFile:"此文档没有公开的 PDF 文件。", notPdf:"此项目不是受支持的 PDF。", loadError:"无法打开 PDF，请返回数字图书馆重试。", page:"页", of:"共", ready:"就绪", fit:"适合页面", bookmark:"收藏此页", removeBookmark:"取消收藏", noBookmarks:"暂无收藏页面。", noHistory:"暂无阅读记录。", clearHistory:"已清除此文档的阅读记录。", searching:"正在搜索…", noResults:"未找到结果。", result:"条结果", searchPlaceholder:"在 PDF 中搜索…", saved:"阅读进度已保存", back:"返回数字图书馆" }
    };
    const language = i18n.language || "vi";
    const t = key => (STRINGS[language] || STRINGS.vi)[key] || STRINGS.vi[key] || key;
    const BOOKMARK_KEY = "a5ReaderBookmarksV1";
    let pdfjs = null, pdfDoc = null, currentPage = 1, scale = 0, fitScale = 1;
    let currentItem = null, renderTask = null, searchSequence = 0, thumbObserver = null, annotationManager = null;
    let activeReadingUser = null, readingTimer = null, lastReadingTick = Date.now(), readingWasActive = false, progressWrite = Promise.resolve();
    let bookmarks = readStore(BOOKMARK_KEY, {});
    let history = [];

    function readStore(key, fallback) {
        try { const value = JSON.parse(localStorage.getItem(key) || "null"); return value ?? fallback; }
        catch { return fallback; }
    }
    function writeStore(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
    }
    async function getSavedProgress() {
        if (!activeReadingUser) return 1;
        try {
            const saved = await getReadingProgressItem(activeReadingUser, itemId);
            history = await getReadingProgress(activeReadingUser);
            renderHistory();
            return Number(saved?.page) || 1;
        } catch (error) {
            console.warn("[Smart Reader] Could not load synced progress:", error);
            return 1;
        }
    }
    function saveProgress() {
        if (!activeReadingUser || !pdfDoc) return;
        progressWrite = progressWrite
            .catch(() => {})
            .then(() => saveReadingProgress(activeReadingUser, {
                itemId,
                title: currentItem?.title || "PDF",
                page: currentPage,
                totalPages: pdfDoc.numPages,
                seconds: 0
            }))
            .then(() => {
                const existing = history.find(entry => entry.id === itemId);
                const updated = { id: itemId, title: currentItem?.title || "PDF", page: currentPage, totalPages: pdfDoc.numPages, updatedAt: new Date() };
                if (existing) Object.assign(existing, updated);
                else history.unshift(updated);
                renderHistory();
                els.indicator.textContent = t("saved");
            })
            .catch(error => console.warn("[Smart Reader] Could not sync reading progress:", error));
    }
    function isReadingActive() {
        return document.visibilityState === "visible" && document.hasFocus();
    }
    function recordActiveReadingTime() {
        const now = Date.now();
        const elapsed = Math.min(30, Math.floor((now - lastReadingTick) / 1000));
        const shouldCredit = readingWasActive;
        lastReadingTick = now;
        readingWasActive = isReadingActive();
        if (!activeReadingUser || !pdfDoc || !shouldCredit || elapsed < 1) return;
        progressWrite = progressWrite
            .catch(() => {})
            .then(() => saveReadingProgress(activeReadingUser, {
                itemId,
                title: currentItem?.title || "PDF",
                page: currentPage,
                totalPages: pdfDoc.numPages,
                seconds: elapsed
            }))
            .catch(error => console.warn("[Smart Reader] Could not sync reading time:", error));
    }
    function startReadingTimer() {
        if (!activeReadingUser || readingTimer) return;
        lastReadingTick = Date.now();
        readingWasActive = isReadingActive();
        readingTimer = window.setInterval(recordActiveReadingTime, 15000);
        document.addEventListener("visibilitychange", recordActiveReadingTime);
        window.addEventListener("focus", recordActiveReadingTime);
        window.addEventListener("blur", recordActiveReadingTime);
        window.addEventListener("pagehide", recordActiveReadingTime);
    }
    function getBookmarks() { return Array.isArray(bookmarks[itemId]) ? bookmarks[itemId] : []; }
    function saveBookmarks() { writeStore(BOOKMARK_KEY, bookmarks); renderBookmarks(); updateBookmarkButton(); }
    function updateBookmarkButton() {
        const active = getBookmarks().includes(currentPage);
        els.bookmark.querySelector(".symbol").textContent = active ? "★" : "☆";
        els.bookmark.title = active ? t("removeBookmark") : t("bookmark");
        els.bookmark.setAttribute("aria-pressed", String(active));
    }
    function setStatus(message) { els.status.textContent = message; }
    function showError(message, heading = "Smart Reader") {
        els.status.hidden = true; els.pageWrap.hidden = true; els.error.hidden = false;
        els.errorTitle.textContent = heading; els.errorMessage.textContent = message;
        els.previous.disabled = true; els.next.disabled = true;
    }
    function getPrimaryAsset(assets) {
        return assets.find(asset => asset.isPrimary === true)
            || assets.find(asset => asset.assetType === "original") || assets[0] || null;
    }
    function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes <= 0) return "";
        const units = ["B","KB","MB","GB"]; let n=bytes, i=0;
        while(n>=1024&&i<units.length-1){n/=1024;i++;}
        return (n>=10||i===0?n.toFixed(0):n.toFixed(1))+" "+units[i];
    }
    function updateControls() {
        els.pageNumber.value = String(currentPage);
        els.pageNumber.max = String(pdfDoc.numPages);
        els.pageCount.textContent = String(pdfDoc.numPages);
        els.previous.disabled = currentPage <= 1;
        els.next.disabled = currentPage >= pdfDoc.numPages;
        els.zoomValue.textContent = scale === fitScale ? t("fit") : Math.round(scale * 100) + "%";
        els.indicator.textContent = t("page") + " " + currentPage + " " + t("of") + " " + pdfDoc.numPages;
        updateBookmarkButton();
        document.querySelectorAll(".thumbnail-item").forEach(button => button.classList.toggle("active", Number(button.dataset.page) === currentPage));
    }
    function calculateFitScale(page) {
        const viewport = page.getViewport({ scale: 1 });
        const stage = document.querySelector(".document-stage");
        const availableWidth = Math.max(260, stage.clientWidth - (window.innerWidth <= 760 ? 18 : 72));
        const availableHeight = Math.max(320, stage.clientHeight - 48);
        return Math.min(availableWidth / viewport.width, availableHeight / viewport.height, 1.65);
    }
    async function renderPage(pageNumber, resetScroll = false) {
        if (!pdfDoc) return;
        const safePage = Math.min(pdfDoc.numPages, Math.max(1, Number(pageNumber) || 1));
        currentPage = safePage;
        if (renderTask) { try { renderTask.cancel(); } catch {} renderTask = null; }
        const page = await pdfDoc.getPage(currentPage);
        fitScale = calculateFitScale(page);
        if (!Number.isFinite(scale) || scale <= 0) scale = fitScale;
        const viewport = page.getViewport({ scale });
        const outputScale = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 760 ? 1.5 : 2);
        const canvas = els.canvas, context = canvas.getContext("2d", { alpha:false });
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = Math.floor(viewport.width) + "px";
        canvas.style.height = Math.floor(viewport.height) + "px";
        els.pageWrap.style.width = Math.floor(viewport.width) + "px";
        els.pageWrap.style.height = Math.floor(viewport.height) + "px";
        const transform = outputScale !== 1 ? [outputScale,0,0,outputScale,0,0] : null;
        renderTask = page.render({ canvasContext:context, viewport, transform, background:"#ffffff" });
        try { await renderTask.promise; } catch(error) { if(error?.name!=="RenderingCancelledException") throw error; }
        renderTask = null;
        els.status.hidden = true; els.pageWrap.hidden = false;
        if (annotationManager) {
            try { await annotationManager.renderTextPage(page, viewport); }
            catch (error) { console.warn("[Smart Reader] Text selection layer unavailable:", error); }
            annotationManager.setPage(currentPage);
        }
        updateControls();
        if (resetScroll) document.querySelector(".document-stage").scrollTo({top:0,behavior:"smooth"});
        saveProgress();
    }
    function renderThumbnail(pageNumber) {
        const button = els.thumbnailList.querySelector('[data-page="' + pageNumber + '"]');
        if (!button || button.dataset.rendered) return;
        button.dataset.rendered = "true";
        const canvas = button.querySelector("canvas");
        pdfDoc.getPage(pageNumber).then(page => {
            const base = page.getViewport({scale:1});
            const viewport = page.getViewport({scale:Math.min(76/base.width,88/base.height)});
            const ctx = canvas.getContext("2d");
            canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
            return page.render({canvasContext:ctx,viewport}).promise;
        }).catch(error => { button.dataset.rendered=""; console.warn("[Smart Reader] Thumbnail render failed",error); });
    }
    function buildThumbnails() {
        els.thumbnailList.replaceChildren();
        els.thumbnailCount.textContent = String(pdfDoc.numPages);
        if (thumbObserver) thumbObserver.disconnect();
        thumbObserver = new IntersectionObserver(entries => entries.forEach(entry => {
            if(entry.isIntersecting){renderThumbnail(Number(entry.target.dataset.page));thumbObserver.unobserve(entry.target);}
        }),{root:els.thumbnailList,rootMargin:"120px"});
        const fragment=document.createDocumentFragment();
        for(let page=1;page<=pdfDoc.numPages;page++){
            const button=document.createElement("button");button.type="button";button.className="thumbnail-item";button.dataset.page=String(page);
            const canvas=document.createElement("canvas");canvas.width=76;canvas.height=88;
            const label=document.createElement("span");label.textContent=t("page")+" "+page;
            button.append(canvas,label);button.addEventListener("click",()=>void renderPage(page,true));fragment.append(button);
        }
        els.thumbnailList.append(fragment);
        els.thumbnailList.querySelectorAll(".thumbnail-item").forEach(button=>thumbObserver.observe(button));
    }
    function renderBookmarks() {
        const pages=getBookmarks();els.bookmarkList.replaceChildren();
        if(!pages.length){const empty=document.createElement("p");empty.className="stage-status";empty.textContent=t("noBookmarks");els.bookmarkList.append(empty);return;}
        pages.sort((a,b)=>a-b).forEach(page=>{
            const button=document.createElement("button");button.className="saved-entry";button.type="button";
            const label=document.createElement("span");label.textContent=t("page")+" "+page;
            const icon=document.createElement("small");icon.textContent="★";
            button.append(label,icon);button.addEventListener("click",()=>void renderPage(page,true));els.bookmarkList.append(button);
        });
    }
    function historyDate(value) {
        return value?.toDate ? value.toDate() : new Date(value || 0);
    }
    function renderHistory() {
        els.historyList.replaceChildren();
        if(!history.length){const empty=document.createElement("p");empty.className="stage-status";empty.textContent=t("noHistory");els.historyList.append(empty);return;}
        history.slice().sort((a,b)=>historyDate(b.updatedAt).getTime()-historyDate(a.updatedAt).getTime()).forEach(entry=>{
            const button=document.createElement("button");button.className="saved-entry";button.type="button";
            const label=document.createElement("span");label.textContent=entry.title || "PDF";
            const detail=document.createElement("small");detail.textContent=t("page")+" "+entry.page+" · "+new Intl.DateTimeFormat(language,{dateStyle:"medium",timeStyle:"short"}).format(historyDate(entry.updatedAt));
            button.append(label,detail);
            button.addEventListener("click",()=>{
                if(entry.id===itemId)void renderPage(entry.page,true);
                else window.location.href="reader.html?item="+encodeURIComponent(entry.id)+(params.get("api")==="local"?"&api=local":"");
            });
            els.historyList.append(button);
        });
    }
    function extractSearchableText(textContent) {
        const items = (textContent.items || []).filter(item => typeof item.str === "string" && item.str.length);
        if (!items.length) return "";
        let output = "";
        let previous = null;
        for (const item of items) {
            const transform = item.transform || [];
            const x = Number(transform[4] || 0);
            const y = Number(transform[5] || 0);
            const fontSize = Math.hypot(Number(transform[2] || 0), Number(transform[3] || 0)) || 10;
            if (previous) {
                const previousTransform = previous.transform || [];
                const previousY = Number(previousTransform[5] || 0);
                const previousFontSize = Math.hypot(Number(previousTransform[2] || 0), Number(previousTransform[3] || 0)) || fontSize;
                const lineTolerance = Math.max(2, Math.min(fontSize, previousFontSize) * 0.35);
                const sameLine = Math.abs(y - previousY) <= lineTolerance;
                if (!sameLine || previous.hasEOL) {
                    output += "\n";
                } else {
                    const previousEnd = Number(previous.transform?.[4] || 0) + Number(previous.width || 0);
                    const gap = x - previousEnd;
                    const spaceThreshold = Math.max(1.5, Math.min(fontSize, previousFontSize) * 0.22);
                    const previousEndsWithSpace = /\s$/.test(previous.str);
                    const currentStartsWithSpace = /^\s/.test(item.str);
                    if (!previousEndsWithSpace && !currentStartsWithSpace && gap > spaceThreshold) output += " ";
                }
            }
            output += item.str;
            previous = item;
        }
        return output.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").trim();
    }

    async function searchDocument(query) {
        const term=query.trim().toLocaleLowerCase(language);const sequence=++searchSequence;
        els.searchResults.replaceChildren();
        if(!term)return;
        const status=document.createElement("p");status.className="stage-status";status.textContent=t("searching");els.searchResults.append(status);
        const matches=[];
        for(let pageNumber=1;pageNumber<=pdfDoc.numPages;pageNumber++){
            if(sequence!==searchSequence)return;
            const page=await pdfDoc.getPage(pageNumber);
            const textContent=await page.getTextContent();
            const text=extractSearchableText(textContent);
            if(text.toLocaleLowerCase(language).includes(term)){
                const index=text.toLocaleLowerCase(language).indexOf(term);
                matches.push({page:pageNumber,snippet:text.slice(Math.max(0,index-65),Math.min(text.length,index+term.length+95)).replace(/\s+/g," ")});
            }
            if(pageNumber%12===0){status.textContent=t("searching")+" "+pageNumber+"/"+pdfDoc.numPages;await new Promise(resolve=>setTimeout(resolve,0));}
        }
        if(sequence!==searchSequence)return;
        els.searchResults.replaceChildren();
        if(!matches.length){const empty=document.createElement("p");empty.className="stage-status";empty.textContent=t("noResults");els.searchResults.append(empty);return;}
        const summary=document.createElement("p");summary.className="stage-status";summary.textContent=matches.length+" "+t("result");els.searchResults.append(summary);
        matches.slice(0,100).forEach(match=>{
            const button=document.createElement("button");button.className="search-result";button.type="button";
            const snippet=document.createElement("span");snippet.textContent=match.snippet;
            const page=document.createElement("small");page.textContent=t("page")+" "+match.page;
            button.append(snippet,page);button.addEventListener("click",()=>{void renderPage(match.page,true);els.searchPanel.hidden=true;});els.searchResults.append(button);
        });
    }
    function setTheme(theme) {
        document.documentElement.dataset.theme=theme;
        try{localStorage.setItem("a5DigitalLibraryTheme",theme);}catch{}
        $("themeButton").querySelector(".symbol").textContent=theme==="dark"?"☼":"☾";
        document.querySelector('meta[name="theme-color"]').content=theme==="dark"?"#090a0d":"#eef0f4";
    }
    function activatePanel(name) {
        document.querySelectorAll(".sidebar-tab").forEach(tab=>tab.classList.toggle("active",tab.dataset.panel===name));
        $("pagesPanel").hidden=name!=="pages";$("bookmarksPanel").hidden=name!=="bookmarks";$("historyPanel").hidden=name!=="history";$("annotationsPanel").hidden=name!=="annotations";
    }
    function setupControls() {
        els.previous.addEventListener("click",()=>void renderPage(currentPage-1));
        els.next.addEventListener("click",()=>void renderPage(currentPage+1));
        els.pageNumber.addEventListener("change",()=>void renderPage(els.pageNumber.value,true));
        els.zoomOut.addEventListener("click",()=>{scale=Math.max(.5,scale-.15);void renderPage(currentPage);});
        els.zoomIn.addEventListener("click",()=>{scale=Math.min(2.5,scale+.15);void renderPage(currentPage);});
        els.zoomValue.addEventListener("click",()=>{scale=fitScale;void renderPage(currentPage);});
        els.bookmark.addEventListener("click",()=>{
            const pages=getBookmarks(),index=pages.indexOf(currentPage);
            if(index>=0)pages.splice(index,1);else pages.push(currentPage);
            bookmarks[itemId]=pages;saveBookmarks();
        });
        window.addEventListener("a5-reader-navigate",event=>{if(event.detail?.page)void renderPage(event.detail.page,true);});
        $("searchToggle").addEventListener("click",()=>{els.searchPanel.hidden=!els.searchPanel.hidden;if(!els.searchPanel.hidden)els.searchInput.focus();});
        $("searchClose").addEventListener("click",()=>{els.searchPanel.hidden=true;searchSequence++;});
        $("searchForm").addEventListener("submit",event=>{event.preventDefault();void searchDocument(els.searchInput.value);});
        $("themeButton").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
        $("fullscreenButton").addEventListener("click",()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.();else document.exitFullscreen?.();});
        $("clearHistory").addEventListener("click", async () => {
            if (!activeReadingUser) return;
            try {
                await deleteReadingProgress(activeReadingUser, itemId);
                history = history.filter(entry => entry.id !== itemId);
                renderHistory();
                els.indicator.textContent = t("clearHistory");
            } catch (error) {
                console.warn("[Smart Reader] Could not clear synced progress:", error);
            }
        });
        document.querySelectorAll(".sidebar-tab").forEach(tab=>tab.addEventListener("click",()=>activatePanel(tab.dataset.panel)));
        const mobileNav = $("mobileReaderNav");
        const openMobilePanel = name => {
            activatePanel(name);
            els.workspace.classList.remove("sidebar-hidden");
            els.workspace.classList.add("mobile-panel-open");
            mobileNav.querySelectorAll("[data-mobile-panel]").forEach(button => {
                const active = button.dataset.mobilePanel === name;
                button.classList.toggle("active", active);
                button.setAttribute("aria-pressed", String(active));
            });
        };
        mobileNav.querySelectorAll("[data-mobile-panel]").forEach(button => button.addEventListener("click", () => {
            const name = button.dataset.mobilePanel;
            const alreadyOpen = els.workspace.classList.contains("mobile-panel-open")
                && button.classList.contains("active");
            if (alreadyOpen) {
                els.workspace.classList.remove("mobile-panel-open");
                els.workspace.classList.add("sidebar-hidden");
            } else openMobilePanel(name);
        }));
        els.workspace.addEventListener("click", event => {
            if (event.target === els.workspace && els.workspace.classList.contains("mobile-panel-open")) {
                els.workspace.classList.remove("mobile-panel-open");
                els.workspace.classList.add("sidebar-hidden");
            }
        });
        $("sidebarToggle").addEventListener("click", () => {
            if (window.innerWidth > 760) {
                els.workspace.classList.toggle("sidebar-hidden");
                return;
            }
            const open = !els.workspace.classList.contains("mobile-panel-open");
            els.workspace.classList.toggle("mobile-panel-open", open);
            els.workspace.classList.toggle("sidebar-hidden", !open);
            if (open) {
                const active = document.querySelector(".sidebar-tab.active")?.dataset.panel || "pages";
                mobileNav.querySelectorAll("[data-mobile-panel]").forEach(button => {
                    const selected = button.dataset.mobilePanel === active;
                    button.classList.toggle("active", selected);
                    button.setAttribute("aria-pressed", String(selected));
                });
            }
        });
        document.addEventListener("keydown",event=>{
            if(["INPUT","TEXTAREA"].includes(document.activeElement?.tagName))return;
            if(event.key==="ArrowLeft")void renderPage(currentPage-1);
            if(event.key==="ArrowRight")void renderPage(currentPage+1);
            if(event.key==="+"||event.key==="="){scale=Math.min(2.5,scale+.15);void renderPage(currentPage);}
            if(event.key==="-"){scale=Math.max(.5,scale-.15);void renderPage(currentPage);}
            if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="f"){event.preventDefault();els.searchPanel.hidden=false;els.searchInput.focus();}
        });
        let resizeTimer;window.addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(pdfDoc){scale=0;void renderPage(currentPage);}},180);});
    }
    function translateReaderInterface() {
        const labels = [
            [".sidebar-tab[data-panel='pages']", "pages"],
            [".sidebar-tab[data-panel='bookmarks']", "bookmarks"],
            [".sidebar-tab[data-panel='history']", "history"],
            ["#pagesPanel .sidebar-heading strong", "thumbnails"],
            ["#bookmarksPanel .sidebar-heading strong", "savedPages"],
            ["#historyPanel .sidebar-heading strong", "readingHistory"],
            ["#annotationsPanel .sidebar-heading strong", "annotations"],
            ["#mobileReaderNav [data-mobile-panel=pages] small", "pages"],
            ["#mobileReaderNav [data-mobile-panel=bookmarks] small", "bookmarks"],
            ["#mobileReaderNav [data-mobile-panel=history] small", "history"],
            ["#mobileReaderNav [data-mobile-panel=annotations] small", "annotations"],
            ["#clearHistory", "clearHistoryLabel"],
            ["#searchSubmit", "search"],
            ["#searchClose", "close"],
            ["#fullscreenButton", "fullscreen"]
        ];
        labels.forEach(([selector,key]) => { const element=document.querySelector(selector); if(element) element.textContent=t(key); });
        $("searchToggle").title=t("search"); $("searchToggle").setAttribute("aria-label",t("search"));
        $("searchClose").setAttribute("aria-label",t("close"));
        $("previousPage").setAttribute("aria-label",t("previous"));
        $("nextPage").setAttribute("aria-label",t("next"));
        $("zoomOut").setAttribute("aria-label",t("zoomOut"));
        $("zoomIn").setAttribute("aria-label",t("zoomIn"));
        $("fullscreenButton").setAttribute("aria-label",t("fullscreen"));
    }
    async function init() {
        setTheme((()=>{try{return localStorage.getItem("a5DigitalLibraryTheme")==="dark"?"dark":"light";}catch{return "light";}})());
        $("searchInput").placeholder=t("searchPlaceholder");$("searchSubmit").textContent=language==="vi"?"Tìm":language==="zh-CN"?"搜索":"Search";
        $("errorBack").textContent=t("back");els.back.textContent=t("back");
        translateReaderInterface();setupControls();renderBookmarks();renderHistory();
        if(window.innerWidth<=760)els.workspace.classList.add("sidebar-hidden");
        activeReadingUser = await getActiveReadingUser();
        if(!itemId||!/^[a-zA-Z0-9_-]+$/.test(itemId)){showError(t("invalid"));return;}
        const libraryUrl="../digital-library.html?item="+encodeURIComponent(itemId)+(params.get("api")==="local"?"&api=local":"");
        els.back.href=libraryUrl;$("errorBack").href=libraryUrl;
        setStatus(t("loading"));
        try{
            const response=await fetch(apiBase+"/api/v1/library/"+encodeURIComponent(itemId),{headers:{accept:"application/json"}});
            const data=await response.json().catch(()=>({}));
            if(!response.ok)throw new Error(data.error||t("missing"));
            currentItem=data.item||{};
            const asset=getPrimaryAsset(Array.isArray(data.assets)?data.assets:[]);
            if(!asset||asset.access==="private")throw new Error(t("noFile"));
            const format=String(asset.format||"").toLowerCase();
            if(format!=="pdf"&&!String(asset.mimeType||"").toLowerCase().includes("application/pdf"))throw new Error(t("notPdf"));
            els.title.textContent=currentItem.title||"A5 Digital Library";
            els.meta.textContent=[format.toUpperCase(),formatBytes(Number(asset.sizeBytes||0)),"A5-K68"].filter(Boolean).join(" · ");
            document.title=(currentItem.title||"Smart Reader")+" — A5 Digital Library";
            const pdfModule=await import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
            pdfjs=pdfModule;pdfjs.GlobalWorkerOptions.workerSrc="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
            pdfDoc=await pdfjs.getDocument({url:apiBase+"/api/v1/library/"+encodeURIComponent(itemId)+"/file",rangeChunkSize:65536,isEvalSupported:false}).promise;
            if (activeReadingUser) startReadingTimer();
            $("pageCount").textContent=String(pdfDoc.numPages);
            void recordLibraryView(itemId).catch(error=>console.warn("[Smart Reader] View count failed:",error));
            annotationManager=createSmartAnnotation({pdfjs,itemId,pageWrap:els.pageWrap,getCurrentPage:()=>currentPage,language,t,onStatus:message=>{els.indicator.textContent=message;}});
            await annotationManager.loadAnnotations();
            buildThumbnails();renderBookmarks();renderHistory();
            const savedPage = await getSavedProgress();
            await renderPage(Math.min(savedPage,pdfDoc.numPages),true);
            els.indicator.textContent=t("ready");
        }catch(error){
            console.error("[Smart Reader]",error);
            showError(error.message||t("loadError"),"A5 Smart Reader");
        }
    }
    void init();
})();