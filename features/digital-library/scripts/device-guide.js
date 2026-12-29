const guideDialog = document.getElementById("deviceGuideDialog");
const closeButtons = document.querySelectorAll("[data-device-guide-close]");
const DISMISS_KEY = "a5DigitalLibraryDeviceGuideDismissedAt";
const DISMISS_DURATION = 45 * 24 * 60 * 60 * 1000;

function shouldShowGuide() {
    try {
        const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY));
        return !Number.isFinite(dismissedAt) || Date.now() - dismissedAt >= DISMISS_DURATION;
    } catch {
        return true;
    }
}

function rememberDismissal() {
    try {
        window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
        // The guide still closes for this page when storage is unavailable.
    }
}

if (typeof HTMLDialogElement !== "undefined" && guideDialog instanceof HTMLDialogElement) {
    closeButtons.forEach(button => {
        button.addEventListener("click", () => guideDialog.close());
    });

    guideDialog.addEventListener("click", event => {
        if (event.target === guideDialog) guideDialog.close();
    });
    guideDialog.addEventListener("close", rememberDismissal);

    if (shouldShowGuide()) {
        window.setTimeout(() => {
            if (!guideDialog.open) guideDialog.showModal();
        }, 650);
    }
}