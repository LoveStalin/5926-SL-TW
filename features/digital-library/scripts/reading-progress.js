import { libraryAuth, libraryDb } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
    collection,
    deleteDoc,
    doc,
    getDoc,
    getDocs,
    increment,
    orderBy,
    query,
    serverTimestamp,
    setDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Reading data is stored only under an authenticated, active library profile.
export async function getActiveReadingUser() {
    const user = await new Promise(resolve => {
        let unsubscribe = () => {};
        unsubscribe = onAuthStateChanged(libraryAuth, currentUser => {
            unsubscribe();
            resolve(currentUser);
        });
    });
    if (!user || !user.emailVerified) return null;
    try {
        const profile = await getDoc(doc(libraryDb, "users", user.uid));
        return profile.exists() && profile.data()?.accountStatus === "active" ? user : null;
    } catch (error) {
        console.warn("[Reading Progress] Could not verify account profile:", error);
        return null;
    }
}

function progressCollection(user) {
    return collection(libraryDb, "users", user.uid, "readingProgress");
}

export async function getReadingProgress(user) {
    if (!user) return [];
    const snapshot = await getDocs(query(progressCollection(user), orderBy("updatedAt", "desc")));
    return snapshot.docs.map(entry => ({ id: entry.id, ...entry.data() }));
}

export async function getReadingProgressItem(user, itemId) {
    if (!user || !itemId) return null;
    const snapshot = await getDoc(doc(progressCollection(user), itemId));
    return snapshot.exists() ? snapshot.data() : null;
}

export async function saveReadingProgress(user, {
    itemId, title, page, totalPages, seconds = 0
}) {
    if (!user || !itemId) return;
    const safeSeconds = Math.max(0, Math.min(60, Math.floor(Number(seconds) || 0)));
    await setDoc(doc(progressCollection(user), itemId), {
        itemId,
        title: String(title || "PDF").slice(0, 160),
        page: Math.max(1, Math.floor(Number(page) || 1)),
        totalPages: Math.max(1, Math.floor(Number(totalPages) || 1)),
        totalReadingSeconds: increment(safeSeconds),
        lastReadAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    }, { merge: true });
}

export async function deleteReadingProgress(user, itemId) {
    if (!user || !itemId) return;
    await deleteDoc(doc(progressCollection(user), itemId));
}
