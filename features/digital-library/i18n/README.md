# Digital Library i18n

This folder contains the language core and translation dictionaries for the A5-K68 Digital Library.

## Supported languages

- `vi`: Vietnamese (default and fallback)
- `en`: English
- `zh-CN`: Simplified Chinese

## Dictionary structure

Each locale exports the same nested dictionary structure from `locales/`:

- `app`: application name
- `language`: language names and labels
- `common`: shared interface terms
- `status`: general status messages
- `interface`: labels and text used by the library interface

Use dot-separated paths when looking up nested values. For example:

```js
import { i18n, t, setLanguage } from "./index.js";

const label = t("common.loading");
const message = t("common.fileSize", { size: "12 MB" });
const pageTitle = i18n.t("interface.tu-sach-so-cua-lop-a5");

setLanguage("en");
setLanguage("zh-CN");
setLanguage("auto");
```

If a key is missing from the selected language, the core falls back to Vietnamese. If it is also missing there, the key itself is returned. Keep corresponding keys synchronized across all locale files.

## Language selection

A saved manual choice takes priority. Without one, the core checks `navigator.languages` in order and selects the first supported language. Vietnamese is used if none match.

The manual choice is stored in `localStorage` under `a5DigitalLibraryLanguage`. Selecting `auto` clears that preference and detects the browser language again.

## Translating HTML

The core translates only elements explicitly marked with supported data attributes:

- `data-i18n` updates an element's text content.
- `data-i18n-placeholder` updates its `placeholder`.
- `data-i18n-aria` updates its `aria-label`.
- `data-i18n-title` updates its `title`.
- `data-i18n-alt` updates its `alt`.

It does not scan arbitrary text nodes or observe future DOM changes. Dynamically created elements should use `i18n.t(key)` when their text is assigned.

## Reacting to language changes

The core updates `document.documentElement.lang`, updates the document title, translates marked HTML elements, and dispatches a `digital-library:language-change` event. The selected language is available at `event.detail.language`.

Listen for this event when dynamically rendered content needs to be refreshed. This avoids reloading the page or fetching the library data again.

## Public helpers

- `i18n`: translation instance and formatting helpers.
- `t(key, params)`: translate a key and interpolate named parameters.
- `setLanguage(language)`: select `vi`, `en`, `zh-CN`, or `auto`.
- `clearLanguagePreference()`: clear the saved choice and detect the browser language.
- `getLanguage()`: return the active language.
- `getLanguageMode()`: return the saved language or `auto`.
- `getAvailableLanguages()`: return the supported language codes.
- `translatePage()`: translate marked elements in the current document.
