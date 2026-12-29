/**
 * Library shelf, spotlight, and collection-grid rendering.
 * Page state and application services are injected to keep this module isolated.
 */
export function createLibraryView({
    shelfTrack,
    shelfPrevBtn,
    shelfNextBtn,
    spotlightTitle,
    spotlightCoverFrame,
    spotlightCoverCanvas,
    isSmallScreen = false,
    spotlightCategoryBadge,
    spotlightFormatBadge,
    spotlightYearBadge,
    spotlightAuthor,
    spotlightCategory,
    spotlightRatingStars,
    spotlightRatingSummary,
    spotlightDescription,
    spotlightOpenBtn,
    spotlightDetailsBtn,
    spotlightRateBtn,
    shelfCounter,
    libraryGrid,
    libraryStatus,
    accountRole,
    i18n,
    getDeterministicTheme,
    getItemCategory,
    escapeHtml,
    scheduleThumbnailRender,
    disconnectThumbnailObserver,
    fetchSpotlightRating,
    audioPlayerUrl,
    videoPlayerUrl,
    pdfReaderUrl,
    assetUrl,
    recordItemView,
    openItemModal,
    formatViewCount,
    libraryAuth,
    workerApiBaseUrl,
    loadPublishedItems,
    openContentReport,
    getFilteredLibraryItems,
    getCurrentFilter
}) {
    let activeShelfIndex = 0;

function renderBookshelf(skipObserverReset = false) {
    if (!shelfTrack) return;
    if (!skipObserverReset) disconnectThumbnailObserver();
    shelfTrack.replaceChildren();

    if (getFilteredLibraryItems().length === 0) {
        shelfTrack.style.justifyContent = "center";
        const empty = document.createElement("div");
        empty.className = "shelf-empty-state";
        const emptyIcon = document.createElement("div");
        emptyIcon.className = "empty-book-icon";
        emptyIcon.textContent = "A5";
        const emptyTitle = document.createElement("h3");
        emptyTitle.textContent = i18n.t("interface.no-library-items");
        const emptyDescription = document.createElement("p");
        emptyDescription.textContent = getCurrentFilter() === "all"
            ? i18n.t("interface.no-published-items")
            : i18n.t("interface.no-items-in-category");
        empty.append(emptyIcon, emptyTitle, emptyDescription);
        shelfTrack.append(empty);
        updateSpotlight(null);

        if (shelfPrevBtn) shelfPrevBtn.style.display = "none";
        if (shelfNextBtn) shelfNextBtn.style.display = "none";
        return;
    }

    shelfTrack.style.justifyContent = getFilteredLibraryItems().length <= 3 ? "center" : "flex-start";

    if (shelfPrevBtn) shelfPrevBtn.style.display = getFilteredLibraryItems().length > 1 ? "grid" : "none";
    if (shelfNextBtn) shelfNextBtn.style.display = getFilteredLibraryItems().length > 1 ? "grid" : "none";

    getFilteredLibraryItems().forEach((item, index) => {
        const theme = getDeterministicTheme(item.id + (item.title || ""));
        const category = getItemCategory(item);
        const isActive = index === activeShelfIndex;

        const bookEl = document.createElement("div");
        bookEl.className = "shelf-book" + (isActive ? " is-active" : "");
        bookEl.style.setProperty("--book-height", theme.height);
        bookEl.style.setProperty("--book-cover-bg", theme.cover);
        bookEl.style.setProperty("--book-spine-color", theme.spine);
        bookEl.style.setProperty("--book-back-bg", theme.back);
        bookEl.style.setProperty("--book-accent", theme.accent);
        bookEl.dataset.index = String(index);
        bookEl.dataset.id = item.id;
        bookEl.setAttribute("role", "button");
        bookEl.setAttribute("tabindex", "0");
        bookEl.setAttribute("aria-label", item.title || i18n.t("interface.tai-lieu-chua-co-tieu-de"));

        const box = document.createElement("div");
        box.className = "book-3d-box";

        const faceFront = document.createElement("div");
        faceFront.className = "face face-front";

        const procCover = document.createElement("div");
        procCover.className = "cover-procedural";
        const catLabel = category === "video"
            ? i18n.t("interface.video-mp4")
            : category === "podcast"
                ? i18n.t("interface.podcast-mp3")
                : i18n.t("interface.sach-so");
        procCover.innerHTML = `
            <div class="cover-header-ornament">
                <span>A5 STUDENT</span>
                <span>${catLabel}</span>
            </div>
            <div class="cover-title-wrap">
                <h3 class="cover-title">${escapeHtml(item.title || i18n.t("interface.tai-lieu-chua-co-tieu-de"))}</h3>
                <p class="cover-author">${escapeHtml(Array.isArray(item.authors) && item.authors.length ? item.authors.join(", ") : "A5-K68")}</p>
            </div>
            <div class="cover-footer">
                <span>Trần Phú</span>
                <strong>${item.year || (item.publishedAt ? new Date(item.publishedAt.toMillis?.() || Date.now()).getFullYear() : "2026")}</strong>
            </div>
        `;

        const canvas = document.createElement("canvas");
        canvas.className = "pdf-cover-canvas";
        faceFront.append(procCover, canvas);

        const sheen = document.createElement("div");
        sheen.className = "cover-sheen";
        faceFront.append(sheen);

        if (category === "podcast") {
            const vinyl = document.createElement("div");
            vinyl.className = "podcast-vinyl-disc";
            vinyl.innerHTML = '<div class="vinyl-center-label">A5-MP3</div>';
            box.append(vinyl);
        } else if (category === "video") {
            const videoOverlay = document.createElement("div");
            videoOverlay.className = "video-play-overlay";
            videoOverlay.innerHTML = '<div class="video-play-badge">🎬</div>';
            faceFront.append(videoOverlay);
        }

        const faceSpine = document.createElement("div");
        faceSpine.className = "face face-spine";
        const spineLabel = category === "video" ? "V" : category === "podcast" ? "P" : "S";
        faceSpine.innerHTML = `
            <div class="spine-badge">${spineLabel}</div>
            <div class="spine-title-vertical">${escapeHtml(item.title || i18n.t("interface.tai-lieu-so"))}</div>
            <div class="spine-footer-year">${item.year || "2026"}</div>
        `;

        const facePagesRight = document.createElement("div");
        facePagesRight.className = "face face-pages-right";

        const facePagesTop = document.createElement("div");
        facePagesTop.className = "face face-pages-top";

        const facePagesBottom = document.createElement("div");
        facePagesBottom.className = "face face-pages-bottom";

        const faceBack = document.createElement("div");
        faceBack.className = "face face-back";
        faceBack.innerHTML = '<div class="back-barcode"></div>';

        const shadow = document.createElement("div");
        shadow.className = "book-floor-shadow";

        box.append(faceFront, faceSpine, facePagesRight, facePagesTop, facePagesBottom, faceBack, shadow);
        bookEl.append(box);

        bookEl.addEventListener("click", () => {
            setActiveShelfBook(index);
        });

        shelfTrack.append(bookEl);

        if (category === "book" || category === "video") {
            scheduleThumbnailRender(canvas, item.id, category);
        }
    });

    updateSpotlight(getFilteredLibraryItems()[activeShelfIndex]);
    scrollActiveBookIntoView();
}

function setActiveShelfBook(index) {
    if (index < 0 || index >= getFilteredLibraryItems().length) return;
    activeShelfIndex = index;

    const bookEls = shelfTrack.querySelectorAll(".shelf-book");
    bookEls.forEach((el, idx) => {
        el.classList.toggle("is-active", idx === activeShelfIndex);
    });

    const activeItem = getFilteredLibraryItems()[activeShelfIndex];
    updateSpotlight(activeItem);
    scrollActiveBookIntoView();
}

function scrollActiveBookIntoView() {
    const activeEl = shelfTrack.querySelector(".shelf-book.is-active");
    if (!activeEl) return;
    const trackWidth = shelfTrack.clientWidth;
    const targetScroll = activeEl.offsetLeft - (trackWidth / 2) + (activeEl.clientWidth / 2);
    shelfTrack.scrollTo({ left: targetScroll, behavior: "smooth" });
}

function navigateShelf(dir) {
    if (getFilteredLibraryItems().length === 0) return;
    const newIndex = (activeShelfIndex + dir + getFilteredLibraryItems().length) % getFilteredLibraryItems().length;
    setActiveShelfBook(newIndex);
}

function updateSpotlight(item) {
    if (spotlightCoverFrame) spotlightCoverFrame.hidden = true;
    spotlightCoverFrame?.closest(".shelf-spotlight")?.classList.remove("has-cover");
    if (spotlightCoverCanvas?.isConnected) {
        const replacementCanvas = spotlightCoverCanvas.cloneNode(false);
        delete replacementCanvas.dataset.thumbnailScheduled;
        delete replacementCanvas.dataset.thumbnailItemId;
        delete replacementCanvas.dataset.thumbnailCategory;
        delete replacementCanvas.dataset.thumbnailWidth;
        replacementCanvas.classList.remove("loaded");
        spotlightCoverCanvas.replaceWith(replacementCanvas);
        spotlightCoverCanvas = replacementCanvas;
    }
    if (spotlightCoverCanvas) spotlightCoverCanvas.classList.remove("loaded");

    if (!item) {
        if (spotlightTitle) spotlightTitle.textContent = i18n.t("interface.thu-vien-chua-co-tac-pham-nao");
        if (spotlightCategoryBadge) spotlightCategoryBadge.textContent = i18n.t("interface.trong");
        if (spotlightFormatBadge) spotlightFormatBadge.textContent = "—";
        if (spotlightYearBadge) spotlightYearBadge.textContent = "—";
        if (spotlightAuthor) spotlightAuthor.textContent = "—";
        if (spotlightCategory) spotlightCategory.textContent = "—";
        if (spotlightDescription) spotlightDescription.textContent = i18n.t("interface.hien-chua-co-tac-pham-nao-trong-muc-nay");
        if (spotlightRatingStars) spotlightRatingStars.textContent = "☆☆☆☆☆";
        if (spotlightRatingSummary) spotlightRatingSummary.textContent = i18n.t("interface.empty-rating-summary");
        if (spotlightOpenBtn) spotlightOpenBtn.disabled = true;
        if (spotlightDetailsBtn) spotlightDetailsBtn.disabled = true;
        if (spotlightRateBtn) spotlightRateBtn.disabled = true;
        if (shelfCounter) shelfCounter.textContent = i18n.t("interface.shelf-item-counter", { current: "00", total: "00" });
        return;
    }

    const category = getItemCategory(item);
    if (category === "book" && spotlightCoverFrame && spotlightCoverCanvas && !isSmallScreen) {
        spotlightCoverFrame.hidden = false;
        spotlightCoverFrame.closest(".shelf-spotlight")?.classList.add("has-cover");
        spotlightCoverFrame.dataset.itemId = item.id;
        scheduleThumbnailRender(spotlightCoverCanvas, item.id, "book", 640);
    }
    const catLabels = {
        book: i18n.t("interface.sach-pdf"),
        podcast: i18n.t("interface.podcast-mp3"),
        video: i18n.t("interface.video-mp4"),
        other: i18n.t("interface.sach-so")
    };

    const formatLabel = String(item.format || (category === "video" ? "MP4" : category === "podcast" ? "MP3" : "PDF")).toUpperCase();

    if (spotlightTitle) spotlightTitle.textContent = item.title || i18n.t("interface.tai-lieu-chua-co-tieu-de");
    if (spotlightCategoryBadge) spotlightCategoryBadge.textContent = catLabels[category] || i18n.t("interface.sach-so");
    if (spotlightFormatBadge) spotlightFormatBadge.textContent = formatLabel;
    if (spotlightYearBadge) spotlightYearBadge.textContent = item.year || "2026";
    if (spotlightAuthor) spotlightAuthor.textContent = Array.isArray(item.authors) && item.authors.length ? item.authors.join(", ") : i18n.t("interface.tap-the-a5-k68");
    if (spotlightCategory) spotlightCategory.textContent = item.categoryId || i18n.t("interface.chung");
    if (spotlightDescription) spotlightDescription.textContent = item.description || i18n.t("interface.khong-co-mo-ta-cho-tac-pham-nay");
    if (shelfCounter) shelfCounter.textContent = i18n.t("interface.shelf-item-counter", {
        current: String(activeShelfIndex + 1).padStart(2, "0"),
        total: String(getFilteredLibraryItems().length).padStart(2, "0")
    });

    if (spotlightOpenBtn) {
        spotlightOpenBtn.disabled = false;
        if (category === "video") {
            spotlightOpenBtn.textContent = i18n.t("interface.xem-video-mo-file");
        } else if (category === "podcast") {
            spotlightOpenBtn.textContent = i18n.t("interface.play-podcast");
        } else {
            spotlightOpenBtn.textContent = i18n.t("interface.open-item-read-now");
        }
        spotlightOpenBtn.onclick = () => {
            const openUrl = category === "podcast"
                ? audioPlayerUrl(item.id)
                : category === "video"
                    ? videoPlayerUrl(item.id)
                    : category === "book"
                        ? pdfReaderUrl(item.id)
                        : assetUrl(item.id);
            if (category !== "podcast" && category !== "video" && category !== "book") void recordItemView(item.id);
            window.open(openUrl, "_blank", "noopener,noreferrer");
        };
    }

    if (spotlightDetailsBtn) {
        spotlightDetailsBtn.disabled = false;
        spotlightDetailsBtn.onclick = () => {
            void openItemModal(item.id);
        };
    }

    if (spotlightRateBtn) {
        spotlightRateBtn.disabled = false;
        spotlightRateBtn.onclick = () => {
            void openItemModal(item.id);
        };
    }

    void fetchSpotlightRating(item.id);
}

function renderCollectionGrid(skipObserverReset = false) {
    if (!libraryGrid) return;
    if (!skipObserverReset) disconnectThumbnailObserver();
    libraryGrid.replaceChildren();

    if (getFilteredLibraryItems().length === 0) {
        if (libraryStatus) libraryStatus.textContent = i18n.t("interface.khong-co-tai-lieu-nao-trong-co-so-du-lieu-phu-hop-bo-loc");
        return;
    }

    if (libraryStatus) {
        libraryStatus.textContent = i18n.t("interface.showing-library-items", { count: getFilteredLibraryItems().length });
    }

    getFilteredLibraryItems().forEach(item => {
        const theme = getDeterministicTheme(item.id + (item.title || ""));
        const category = getItemCategory(item);
        const card = document.createElement("article");
        card.className = "book-card";

        const catNames = {
            video: i18n.t("interface.video-mp4"),
            podcast: i18n.t("interface.podcast-mp3"),
            book: i18n.t("interface.sach-pdf"),
            other: i18n.t("interface.sach-so")
        };
        const typeLabel = catNames[category] || String(item.contentType || item.type || i18n.t("interface.tai-lieu-chua-co-tieu-de")).replace(/_/g, " ");

        const visual = document.createElement("div");
        visual.className = "book-card-visual";

        const cardObject = document.createElement("div");
        cardObject.className = "card-object";
        cardObject.style.setProperty("--card-bg", theme.cover);

        const coverSmall = document.createElement("small");
        coverSmall.textContent = typeLabel.toUpperCase();

        const coverTitle = document.createElement("strong");
        coverTitle.textContent = item.title || i18n.t("interface.tai-lieu-so");

        const coverMeta = document.createElement("span");
        coverMeta.textContent = `A5-${item.year || "2026"}`;

        const cardCanvas = document.createElement("canvas");
        cardCanvas.className = "card-canvas-cover";

        cardObject.append(coverSmall, coverTitle, coverMeta, cardCanvas);
        visual.append(cardObject);

        const body = document.createElement("div");
        body.className = "book-card-body";

        const type = document.createElement("span");
        type.className = "book-type";
        type.textContent = typeLabel;

        const title = document.createElement("h3");
        title.textContent = item.title || i18n.t("interface.tai-lieu-chua-co-tieu-de");

        const description = document.createElement("p");
        description.textContent = item.description || i18n.t("interface.chua-co-mo-ta");

        const viewCount = document.createElement("span");
        viewCount.className = "book-card-views";
        viewCount.dataset.viewCountFor = item.id;
        viewCount.textContent = formatViewCount(item.viewCount);

        const cardActions = document.createElement("div");
        cardActions.className = "book-card-actions";

        const openBtn = document.createElement("button");
        openBtn.type = "button";
        openBtn.className = "primary-button qr-card-button";
        openBtn.textContent = category === "video"
            ? i18n.t("interface.watch-video")
            : category === "podcast"
                ? i18n.t("interface.play-podcast")
                : i18n.t("interface.mo-doc");
        openBtn.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            void openItemModal(item.id);
        });

        const qrButton = document.createElement("button");
        qrButton.type = "button";
        qrButton.className = "secondary-button qr-card-button";
        qrButton.textContent = i18n.t("interface.qr-code");
        qrButton.setAttribute("aria-label", i18n.t("interface.ma-qr-cua-tai-lieu") + ": " + (item.title || i18n.t("interface.tai-lieu-chua-co-tieu-de")));
        qrButton.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            void openItemModal(item.id);
        });

        cardActions.append(openBtn, qrButton);
        body.append(type, title, description, viewCount, cardActions);
        card.append(visual, body);

        if (["admin", "teacher"].includes(accountRole.dataset.role)) {
            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "delete-book-button";
            deleteButton.setAttribute("aria-label", i18n.t("interface.xoa-tai-lieu"));
            deleteButton.title = i18n.t("interface.xoa-tai-lieu");
            deleteButton.textContent = "×";

            deleteButton.addEventListener("click", async event => {
                event.preventDefault();
                event.stopPropagation();

                const confirmed = window.confirm(
                    i18n.t("interface.delete-item-confirm") + "\n\n" +
                    (item.title || i18n.t("interface.tai-lieu-chua-co-tieu-de")) +
                    "\n\n" + i18n.t("interface.delete-item-warning")
                );
                if (!confirmed) return;

                deleteButton.disabled = true;
                deleteButton.textContent = "…";

                try {
                    const user = libraryAuth.currentUser;
                    if (!user) throw new Error(i18n.t("interface.session-expired-login-again"));

                    const idToken = await user.getIdToken();
                    const response = await fetch(
                        workerApiBaseUrl.replace(/\/$/, "") +
                        "/api/v1/admin/library/" + encodeURIComponent(item.id),
                        {
                            method: "DELETE",
                            headers: { authorization: "Bearer " + idToken }
                        }
                    );

                    const resBody = await response.json().catch(() => ({}));
                    if (!response.ok) {
                        throw new Error(resBody.error || resBody.message || i18n.t("interface.could-not-delete-item"));
                    }

                    await loadPublishedItems();
                } catch (error) {
                    console.error("Digital Library delete:", error);
                    alert("Không thể xóa tài liệu.\n\n" + (error.message || i18n.t("interface.unknown-error")));
                    deleteButton.disabled = false;
                    deleteButton.textContent = "×";
                }
            });

            card.append(deleteButton);
        } else if (["guest", "student"].includes(accountRole.dataset.audience)) {
            const reportButton = document.createElement("button");
            reportButton.type = "button";
            reportButton.className = "delete-book-button report-content-button";
            reportButton.setAttribute("aria-label", i18n.t("contentReport.open"));
            reportButton.title = i18n.t("contentReport.open");
            reportButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5 22 20.5H2L12 3.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9v5.2M12 17.5v.1" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>';
            reportButton.addEventListener("click", event => {
                event.preventDefault();
                event.stopPropagation();
                openContentReport(item);
            });
            card.append(reportButton);
        }

        libraryGrid.append(card);

        if (category === "book" || category === "video") {
            scheduleThumbnailRender(
                cardCanvas,
                item.id,
                category,
                category === "book" ? 240 : 440
            );
        }
    });
}

    function renderLocalizedContent() {
        // Rebuild both views after one observer reset so lazy thumbnails in
        // the bookshelf and catalog remain observed together.
        disconnectThumbnailObserver();
        renderBookshelf(true);
        renderCollectionGrid(true);
    }

    function resetActiveShelfIndex() {
        activeShelfIndex = 0;
    }

    return {
        renderBookshelf,
        renderLocalizedContent,
        setActiveShelfBook,
        scrollActiveBookIntoView,
        navigateShelf,
        updateSpotlight,
        renderCollectionGrid,
        resetActiveShelfIndex
    };
}
