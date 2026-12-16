# Digital Library i18n

This folder contains the language core for the A5 Digital Library.

## Supported languages

- `vi`: Vietnamese and the fallback language.
- `en`: English. Keep wording simple and natural, around A2-B1 level.
- `zh-CN`: Simplified Chinese.

## Basic use

Import the helpers from the library page or another frontend module:

```js
import { t, i18n, setLanguage } from "./i18n/index.js";

const label = t("common.loading");
const message = t("common.fileSize", { size: "12 MB" });

setLanguage("en");
setLanguage("zh-CN");
setLanguage("auto"); // Clear the saved choice and detect the browser language again.
```

## Language choice

The saved manual choice has priority. If there is no saved choice, the core checks
`navigator.languages` in order. If no supported language is found, it uses Vietnamese.

The manual choice is stored in localStorage under `a5DigitalLibraryLanguage`.
Choosing `auto` removes that saved choice.

## Reacting to language changes

The core updates `document.documentElement.lang` and sends a
`digital-library:language-change` event with `event.detail.language`.
The page can listen for this event to refresh translated text without reloading
or fetching the library data again.

## Translation rules

- English should sound like a student wrote it: short sentences and common A2-B1 words.
- Keep English grammar correct. Do not add mistakes to make it look less formal.
- Avoid long, formal or academic wording when a simple phrase works.
- Simplified Chinese can use natural wording without the A2-B1 restriction.
- Keep user-submitted book titles, author names and descriptions unchanged.
- Add the same keys to all three locale files. Missing keys fall back to Vietnamese.


## UI translations

The `ui` map in each locale contains exact Vietnamese interface text and its translation. The page applies these translations to static text, accessibility labels, placeholders, and text added by the frontend after loading. User-submitted titles, authors, descriptions, account names, and file names are kept as entered. The language picker is shown in the library navigation and supports automatic browser detection or a saved manual choice.
