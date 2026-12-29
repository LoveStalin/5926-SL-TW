import { libraryAuth, libraryDb } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
    collection, deleteDoc, doc, getDocs, query, serverTimestamp, setDoc, where
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export function createSmartAnnotation({ pdfjs, itemId, pageWrap, getCurrentPage, t, language, onStatus }) {
    const $ = id => document.getElementById(id);
    const layer = $("pdfTextLayer"), highlightLayer = $("pdfHighlightLayer");
    const toolbar = $("selectionToolbar"), dialog = $("annotationDialog");
    const list = $("annotationList"), count = $("annotationCount");
    const strings = {
        vi: { notes:"Ghi chú", myNotes:"Ghi chú của tôi", hint:"Chọn văn bản trong PDF để tô sáng hoặc thêm ghi chú.", signIn:"Đăng nhập và hoàn tất hồ sơ để đồng bộ ghi chú.", noNotes:"Chưa có ghi chú hoặc đoạn tô sáng.", highlight:"Tô sáng", addNote:"Thêm ghi chú", editNote:"Sửa ghi chú", save:"Lưu ghi chú", cancel:"Hủy", noteTitle:"Ghi chú mới", noteLabel:"Ghi chú của bạn", placeholder:"Viết suy nghĩ về đoạn trích này…", saved:"Đã lưu annotation lên tài khoản.", failed:"Không thể lưu. Kiểm tra đăng nhập và kết nối.", deleted:"Đã xóa annotation.", edit:"Sửa", remove:"Xóa", page:"Trang", quoteEmpty:"Không có văn bản được chọn." },
        en: { notes:"Notes", myNotes:"My annotations", hint:"Select text in the PDF to highlight it or add a note.", signIn:"Sign in and complete your profile to sync annotations.", noNotes:"No notes or highlights yet.", highlight:"Highlight", addNote:"Add note", editNote:"Edit note", save:"Save note", cancel:"Cancel", noteTitle:"New note", noteLabel:"Your note", placeholder:"Write a thought about this passage…", saved:"Annotation synced to your account.", failed:"Could not save. Check your sign-in and connection.", deleted:"Annotation deleted.", edit:"Edit", remove:"Delete", page:"Page", quoteEmpty:"No text selected." },
        "zh-CN": { notes:"笔记", myNotes:"我的批注", hint:"选择 PDF 中的文字以高亮或添加笔记。", signIn:"登录并完成个人资料以同步批注。", noNotes:"暂无笔记或高亮。", highlight:"高亮", addNote:"添加笔记", editNote:"编辑笔记", save:"保存笔记", cancel:"取消", noteTitle:"新笔记", noteLabel:"你的笔记", placeholder:"写下你对这段内容的想法…", saved:"批注已同步到账户。", failed:"保存失败，请检查登录状态和网络。", deleted:"批注已删除。", edit:"编辑", remove:"删除", page:"页", quoteEmpty:"未选择文字。" }
    };
    const s = strings[language] || strings.vi;
    let user = null, annotations = [], selected = null, editingId = null, activePage = 1, authReadyResolve;
    const authReady = new Promise(resolve => { authReadyResolve = resolve; });
    onAuthStateChanged(libraryAuth, async nextUser => {
        user = nextUser;
        if (authReadyResolve) { authReadyResolve(); authReadyResolve = null; }
        if (user) await loadAnnotations();
        else { annotations = []; renderList(); renderHighlights(); }
    });

    function setSelectionToolbar() {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed || !layer.contains(selection.anchorNode) || !layer.contains(selection.focusNode)) {
            toolbar.hidden = true; selected = null; return;
        }
        const range = selection.getRangeAt(0);
        const rects = [...range.getClientRects()].filter(rect => rect.width > 1 && rect.height > 1);
        const pageRect = pageWrap.getBoundingClientRect();
        if (!rects.length || !pageRect.width || !pageRect.height) { toolbar.hidden = true; return; }
        const text = selection.toString().replace(/\s+/g, " ").trim();
        if (!text) { toolbar.hidden = true; return; }
        selected = {
            page: activePage,
            text: text.slice(0, 10000),
            rects: rects.slice(0, 100).map(rect => ({
                x: Math.max(0, (rect.left - pageRect.left) / pageRect.width),
                y: Math.max(0, (rect.top - pageRect.top) / pageRect.height),
                width: Math.min(1, rect.width / pageRect.width),
                height: Math.min(1, rect.height / pageRect.height)
            }))
        };
        toolbar.hidden = false;
        const top = Math.max(12, Math.min(window.innerHeight - 70, rects[0].top - 54));
        const left = Math.max(12, Math.min(window.innerWidth - 230, rects[0].left));
        toolbar.style.top = top + "px"; toolbar.style.left = left + "px"; toolbar.style.transform = "none";
    }

    async function renderTextPage(page, viewport) {
        activePage = page.pageNumber;
        layer.replaceChildren(); highlightLayer.replaceChildren();
        layer.style.width = viewport.width + "px"; layer.style.height = viewport.height + "px";
        highlightLayer.style.width = viewport.width + "px"; highlightLayer.style.height = viewport.height + "px";
        const textContent = await page.getTextContent();
        // PDF.js 4.x TextLayer class reliably creates selectable text spans.
        if (typeof pdfjs.TextLayer === "function") {
            const textLayer = new pdfjs.TextLayer({ textContentSource: textContent, container: layer, viewport });
            await textLayer.render();
        } else if (typeof pdfjs.renderTextLayer === "function") {
            const task = pdfjs.renderTextLayer({ textContentSource: textContent, container: layer, viewport });
            await task.promise;
        } else {
            throw new Error("PDF.js TextLayer API is unavailable");
        }
        renderHighlights();
    }

    function renderHighlights() {
        highlightLayer.replaceChildren();
        const pageRect = pageWrap.getBoundingClientRect();
        if (!pageRect.width || !pageRect.height) return;
        annotations.filter(item => item.page === activePage && item.type === "highlight").forEach(item => {
            (item.rects || []).forEach(rect => {
                const mark = document.createElement("span");
                mark.className = "annotation-highlight";
                mark.style.left = (rect.x * 100) + "%";
                mark.style.top = (rect.y * 100) + "%";
                mark.style.width = (rect.width * 100) + "%";
                mark.style.height = (rect.height * 100) + "%";
                highlightLayer.append(mark);
            });
        });
    }

    function renderList() {
        list.replaceChildren(); count.textContent = String(annotations.length);
        if (!user) {
            const p = document.createElement("p"); p.className = "stage-status"; p.textContent = s.signIn; list.append(p); return;
        }
        if (!annotations.length) {
            const p = document.createElement("p"); p.className = "stage-status"; p.textContent = s.noNotes; list.append(p); return;
        }
        annotations.slice().sort((a,b) => (a.page-b.page) || String(a.createdAt||"").localeCompare(String(b.createdAt||""))).forEach(item => {
            const entry = document.createElement("article"); entry.className = "annotation-entry";
            const quote = document.createElement("blockquote"); quote.textContent = item.text || "";
            const meta = document.createElement("small"); meta.textContent = s.page + " " + item.page + (item.type === "highlight" ? " · " + s.highlight : "");
            entry.append(quote);
            if (item.note) { const note = document.createElement("p"); note.textContent = item.note; entry.append(note); }
            const actions = document.createElement("div"); actions.className = "annotation-entry-actions";
            const jump = document.createElement("button"); jump.type = "button"; jump.textContent = s.page + " " + item.page;
            jump.addEventListener("click", () => { window.dispatchEvent(new CustomEvent("a5-reader-goto-page", { detail: { page: item.page } })); });
            const tools = document.createElement("div");
            if (item.type === "note") {
                const edit = document.createElement("button"); edit.type = "button"; edit.textContent = s.edit;
                edit.addEventListener("click", () => openNote(item)); tools.append(edit);
            }
            const remove = document.createElement("button"); remove.type = "button"; remove.textContent = s.remove;
            remove.addEventListener("click", () => void removeAnnotation(item.id)); tools.append(remove);
            actions.append(meta, jump, tools); entry.append(actions); list.append(entry);
        });
    }

    async function loadAnnotations() {
        if (!user) return;
        try {
            const ref = collection(libraryDb, "users", user.uid, "annotations");
            const snapshot = await getDocs(query(ref, where("itemId", "==", itemId)));
            annotations = snapshot.docs.map(snapshotDoc => ({ id: snapshotDoc.id, ...snapshotDoc.data() }));
        } catch (error) {
            console.warn("[Smart Annotation] Load failed:", error);
            annotations = [];
            onStatus?.(s.failed);
        }
        renderList(); renderHighlights();
    }

    async function saveAnnotation(type, note = "", existing = null) {
        if (!selected && !existing) return;
        await authReady;
        if (!user) { onStatus?.(s.signIn); return; }
        const source = existing || selected;
        const id = existing?.id || doc(collection(libraryDb, "users", user.uid, "annotations")).id;
        const payload = {
            itemId, page: source.page, type,
            text: source.text, rects: source.rects,
            note: String(note || "").slice(0, 5000),
            updatedAt: serverTimestamp()
        };
        if (!existing) payload.createdAt = serverTimestamp();
        try {
            await setDoc(doc(libraryDb, "users", user.uid, "annotations", id), payload, { merge: true });
            const next = { id, itemId, page: source.page, type, text: source.text, rects: source.rects, note: payload.note, createdAt: existing?.createdAt || Date.now() };
            const index = annotations.findIndex(item => item.id === id);
            if (index >= 0) annotations[index] = next; else annotations.push(next);
            renderList(); renderHighlights(); window.getSelection()?.removeAllRanges(); toolbar.hidden = true; selected = null;
            onStatus?.(s.saved);
        } catch (error) {
            console.error("[Smart Annotation] Save failed:", error); onStatus?.(s.failed);
        }
    }

    async function removeAnnotation(id) {
        if (!user) return;
        try {
            await deleteDoc(doc(libraryDb, "users", user.uid, "annotations", id));
            annotations = annotations.filter(item => item.id !== id);
            renderList(); renderHighlights(); onStatus?.(s.deleted);
        } catch (error) { console.error("[Smart Annotation] Delete failed:", error); onStatus?.(s.failed); }
    }

    function openNote(existing = null) {
        if (!existing && !selected) return;
        editingId = existing?.id || null;
        const source = existing || selected;
        $("annotationDialogTitle").textContent = existing ? s.editNote : s.noteTitle;
        $("annotationDialogMeta").textContent = s.page + " " + source.page;
        $("annotationQuote").textContent = source.text || s.quoteEmpty;
        $("annotationNoteLabel").textContent = s.noteLabel;
        $("annotationNote").placeholder = s.placeholder;
        $("annotationNote").value = existing?.note || "";
        $("annotationSave").textContent = s.save; $("annotationCancel").textContent = s.cancel;
        $("annotationDialogStatus").textContent = "";
        toolbar.hidden = true;
        if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
        if (!existing) $("annotationNote").focus();
    }

    document.querySelector('.sidebar-tab[data-panel="annotations"]').textContent = s.notes;
    $("highlightSelection").textContent = s.highlight;
    $("noteSelection").textContent = s.addNote;
    $("annotationsHeading").textContent = s.myNotes;
    $("annotationHint").textContent = s.hint;
    $("highlightSelection").addEventListener("click", () => void saveAnnotation("highlight"));
    $("noteSelection").addEventListener("click", () => openNote());
    $("annotationForm").addEventListener("submit", event => {
        event.preventDefault();
        const existing = editingId ? annotations.find(item => item.id === editingId) : null;
        void saveAnnotation("note", $("annotationNote").value, existing);
        dialog.close();
    });
    ["annotationDialogClose","annotationCancel"].forEach(id => $(id).addEventListener("click", () => dialog.close()));
    // Selection may finish outside the text span after a drag, so observe the
    // document-level selection lifecycle as well as pointer/touch completion.
    const refreshSelectionToolbar = () => requestAnimationFrame(setSelectionToolbar);
    document.addEventListener("selectionchange", refreshSelectionToolbar);
    layer.addEventListener("mouseup", refreshSelectionToolbar);
    layer.addEventListener("pointerup", refreshSelectionToolbar);
    layer.addEventListener("touchend", () => setTimeout(setSelectionToolbar, 80));

    // iOS Safari does not consistently expose a draggable selection toolbar
    // for PDF.js text spans. Provide a long-press + drag selection fallback.
    let touchStartRange = null, touchSelecting = false, longPressTimer = null;
    const caretRangeAt = (x, y) => {
        if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
        const position = document.caretPositionFromPoint?.(x, y);
        if (!position) return null;
        const range = document.createRange();
        range.setStart(position.offsetNode, position.offset);
        range.collapse(true);
        return range;
    };
    layer.addEventListener("touchstart", event => {
        if (event.touches.length !== 1) return;
        const touch = event.touches[0];
        const range = caretRangeAt(touch.clientX, touch.clientY);
        if (!range || !layer.contains(range.startContainer)) return;
        touchStartRange = range.cloneRange();
        touchSelecting = false;
        clearTimeout(longPressTimer);
        longPressTimer = setTimeout(() => {
            touchSelecting = true;
            const selection = window.getSelection();
            selection.removeAllRanges();
            const initial = document.createRange();
            initial.setStart(touchStartRange.startContainer, touchStartRange.startOffset);
            initial.setEnd(touchStartRange.startContainer, touchStartRange.startOffset);
            selection.addRange(initial);
            if (navigator.vibrate) navigator.vibrate(10);
        }, 420);
    }, { passive: true });
    layer.addEventListener("touchmove", event => {
        if (!touchSelecting || !touchStartRange || event.touches.length !== 1) return;
        event.preventDefault();
        const touch = event.touches[0];
        const caret = caretRangeAt(touch.clientX, touch.clientY);
        if (!caret || !layer.contains(caret.startContainer)) return;
        try {
            const selection = window.getSelection();
            if (typeof selection.setBaseAndExtent === "function") {
                selection.setBaseAndExtent(
                    touchStartRange.startContainer, touchStartRange.startOffset,
                    caret.startContainer, caret.startOffset
                );
            } else {
                const range = document.createRange();
                range.setStart(touchStartRange.startContainer, touchStartRange.startOffset);
                range.setEnd(caret.startContainer, caret.startOffset);
                selection.removeAllRanges();
                selection.addRange(range);
            }
            setSelectionToolbar();
        } catch {}
    }, { passive: false });
    layer.addEventListener("touchend", () => {
        clearTimeout(longPressTimer);
        if (touchSelecting) setTimeout(setSelectionToolbar, 40);
        touchSelecting = false;
        touchStartRange = null;
    });
    layer.addEventListener("touchcancel", () => {
        clearTimeout(longPressTimer);
        touchSelecting = false;
        touchStartRange = null;
    });
    document.addEventListener("mousedown", event => { if (!toolbar.contains(event.target) && !layer.contains(event.target)) toolbar.hidden = true; });
    window.addEventListener("resize", renderHighlights);
    window.addEventListener("a5-reader-goto-page", event => {
        const selection = event.detail?.page;
        if (selection) window.dispatchEvent(new CustomEvent("a5-reader-navigate", { detail: { page: selection } }));
    });
    renderList();

    return { renderTextPage, loadAnnotations, renderHighlights, setPage(page) { activePage = page; renderHighlights(); } };
}
