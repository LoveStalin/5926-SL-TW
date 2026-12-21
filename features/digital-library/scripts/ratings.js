/**
 * Rating reads and writes for the Digital Library.
 * All Firebase and DOM dependencies are injected by the page module.
 */
export function createRatingManager({
    libraryDb, libraryAuth, collection, getDocs, doc, getDoc, setDoc,
    serverTimestamp, i18n, itemRatingStatus, itemRatingSummary,
    itemRatingStars, spotlightRatingSummary, spotlightRatingStars,
    paintRatingStars, formatRatingSummary
}) {
    async function fetchSpotlightRating(itemId) {
        try {
            const reviewsRef = collection(libraryDb, "libraryItems", itemId, "ratings");
            const snapshot = await getDocs(reviewsRef);
            let total = 0;
            snapshot.forEach(docSnap => {
                const r = Number(docSnap.data().rating);
                if (r >= 1 && r <= 5) total += r;
            });
            const count = snapshot.size;
            const avg = count ? total / count : 0;
            if (spotlightRatingSummary) {
                spotlightRatingSummary.textContent = count ? i18n.t("interface.rating-summary", { average: avg.toFixed(1), count }) : i18n.t("interface.empty-rating-summary");
            }
            if (spotlightRatingStars) {
                const rounded = Math.round(avg);
                spotlightRatingStars.textContent = "★".repeat(rounded) + "☆".repeat(5 - rounded);
            }
        } catch {
            if (spotlightRatingSummary) spotlightRatingSummary.textContent = i18n.t("interface.empty-rating-summary");
        }
    }

    async function loadItemRating(itemId) {
        itemRatingStatus.textContent = "";
        itemRatingSummary.textContent = i18n.t("interface.ang-tai");
        paintRatingStars(0);

        const reviewsRef = collection(libraryDb, "libraryItems", itemId, "ratings");
        const snapshot = await getDocs(reviewsRef);
        let total = 0;
        let myRating = 0;
        const currentUser = libraryAuth.currentUser;

        snapshot.forEach(review => {
            const rating = Number(review.data().rating);
            if (rating >= 1 && rating <= 5) {
                total += rating;
                if (currentUser && review.id === currentUser.uid) myRating = rating;
            }
        });

        const count = snapshot.size;
        const average = count ? total / count : 0;
        itemRatingSummary.textContent = count
            ? i18n.t("interface.rating-summary", { average: average.toFixed(1), count })
            : i18n.t("interface.empty-rating-summary");
        paintRatingStars(myRating);

        if (!currentUser) {
            itemRatingStatus.textContent = i18n.t("interface.ang-nhap-bang-tai-khoan-hoc-sinh-khach-tham-quan-di-de-danh-gia");
            itemRatingStars.forEach(button => button.disabled = true);
            return;
        }

        const profileSnap = await getDoc(doc(libraryDb, "users", currentUser.uid));
        const profile = profileSnap.exists() ? profileSnap.data() : null;
        const canRate = profile
            && profile.accountStatus === "active"
            && profile.role === "viewer"
            && ["student", "guest"].includes(profile.audienceType);

        itemRatingStars.forEach(button => button.disabled = !canRate);

        if (!canRate) {
            itemRatingStatus.textContent = i18n.t("interface.chi-tai-khoan-hoc-sinh-hoac-khach-tham-quan-moi-co-the-danh-gia");
        } else if (myRating) {
            itemRatingStatus.textContent = i18n.t("interface.you-rated-stars", { rating: myRating });
        } else {
            itemRatingStatus.textContent = i18n.t("interface.chon-so-sao-de-danh-gia");
        }
    }

    async function saveItemRating(itemId, rating) {
        const user = libraryAuth.currentUser;
        if (!user) {
            itemRatingStatus.textContent = i18n.t("interface.vui-long-dang-nhap-de-danh-gia");
            return;
        }

        itemRatingStars.forEach(button => button.disabled = true);
        itemRatingStatus.textContent = i18n.t("interface.ang-luu-danh-gia");

        try {
            const ratingRef = doc(libraryDb, "libraryItems", itemId, "ratings", user.uid);
            const existing = await getDoc(ratingRef);
            const payload = existing.exists()
                ? { rating, updatedAt: serverTimestamp() }
                : { rating, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };

            await setDoc(ratingRef, payload, { merge: true });
            itemRatingStatus.textContent = i18n.t("interface.rating-saved", { rating });
            await loadItemRating(itemId);
            await fetchSpotlightRating(itemId);
        } catch (error) {
            console.error("Digital Library rating:", error);
            itemRatingStatus.textContent = i18n.t("interface.khong-the-luu-danh-gia-kiem-tra-quyen-tai-khoan-va-thu-lai");
            itemRatingStars.forEach(button => button.disabled = false);
        }
    }

    return { fetchSpotlightRating, loadItemRating, saveItemRating };
}
