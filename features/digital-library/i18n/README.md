# Digital Library i18n
This folder contains the language core for the A5 Digital Library.
## Supported languages
- `vi`: Vietnamese
- `en`: English
- `zh-CN`: Simplified Chinese
## Basic use
Import the helpers from the library page or another frontend module:
```js
import { t, i18n, setLanguage } from "./i18n/index.js";

const label = t("common.loading");
const message = t("common.fileSize", { size: "12 MB" });

setLanguage("en");
setLanguage("zh-CN");
setLanguage("auto");
```
## Language choice
The saved manual choice has priority.If there is no saved choice,the core checks
`navigator.languages` in order.If no supported language is found,it will use Vietnamese.
The manual choice is stored in localStorage under `a5DigitalLibraryLanguage`.
Choosing `auto` removes that saved choice.
## Reacting to language changes
The core updates `document.documentElement.lang` and sends a
`digital-library:language-change` event with `event.detail.language`
The page can listen for this event to refresh translated text without reloading
or fetching the library data again