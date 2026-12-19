import { libraryDb } from "./firebase.js";
import {
    doc,
    increment,
    serverTimestamp,
    updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/**
 * Record one real document-open event.
 * The Firestore increment transform keeps concurrent opens atomic.
 */
export async function recordLibraryView(itemId) {
    if (!itemId || !/^[a-zA-Z0-9_-]+$/.test(itemId)) {
        throw new Error("Mã tài liệu không hợp lệ.");
    }

    await updateDoc(doc(libraryDb, "libraryItems", itemId), {
        viewCount: increment(1),
        lastViewedAt: serverTimestamp()
    });
}
