/**
 * Pure formatting and asset-selection helpers for Digital Library.
 * Keep browser-independent utilities here so the main page module
 * can focus on application state and UI behavior.
 */

export function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "—";
    const units = ["B", "KB", "MB", "GB"];
    let value = bytes;
    let index = 0;

    while (value >= 1024 && index < units.length - 1) {
        value /= 1024;
        index++;
    }

    return value >= 10 || index === 0
        ? value.toFixed(0) + " " + units[index]
        : value.toFixed(1) + " " + units[index];
}

export function formatRatio(width, height) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
        return "—";
    }

    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    const divisor = gcd(Math.round(width), Math.round(height));

    return Math.round(width / divisor) + ":" + Math.round(height / divisor);
}

export function getPrimaryAsset(assets = []) {
    return assets.find(asset => asset.isPrimary === true)
        || assets.find(asset => asset.assetType === "original")
        || assets[0]
        || null;
}
