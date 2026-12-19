# YTD Studio

YTD Studio is minimal user friendly GUI to download videos from a bunch of sites. It uses yt-dlp and FFmpeg under the hood. It comes with a web player for watch without needing a external app.

## Coding Patterns

1. **Components:** Components should follow PascalCase naming. e.g.: `NativePlayer.tsx`
2. Windows should be add to `renderer\src\windows`. Also should always end with `Window`, e.g.: `PlayerWindow.tsx`
3. If possible, keep the componets atomics, do not create the whole window/component a single function.
4. **Imports:** Use `import type` for type-only imports
5. **Canonical CSS Classes:** Use Tailwindcss canonical classes.
6. **NodeJS Packages:** When possible use `node:` when importing from node. e.g.: `import fs from "node:fs"`
7. **Beware of deprecation:** Try to not use deprecated code. Only use when the code need to be restructured heavely to not use it.
