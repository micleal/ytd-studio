# Playlist Management — Current Architecture

This document captures how YTD Studio currently handles playlists across schemas, persistence, Electron IPC, and UI.

## 1. Two separate "playlist" concepts

Right now the codebase has two largely separate playlist flows:

1. **Download playlists** (yt-dlp): Metadata fetched from a remote playlist URL (`PlaylistEntrySchema`, `downloadPlaylist`, `playlistEntries`, `playlistFiles`, `playlistProgress`). Used in the downloader composer and download queue cards.
2. **Player / saved playlists** (local): JSON files stored on disk and managed inside the Player window (`PlayerMediaPlaylistSchema`, `PlaylistService`, `PlaylistMenu`, `PlaylistSidebar`).

There is currently **no library-level playlist management view** in the main Studio window.

---

## 2. Data Model

Defined in [`packages/shared/src/schemas.ts`](packages/shared/src/schemas.ts):

```ts
export const MediaPayloadSchema = Schema.Struct({
  filepath: Schema.String,
  title: Schema.String,
  author: Schema.optional(Schema.String),
  uploader: Schema.optional(Schema.String),
  thumbnail: Schema.optional(Schema.NullOr(Schema.String)),
  mode: Schema.optional(DownloadModeSchema),
  originalUrl: Schema.optional(Schema.String),
});

export const PlayerMediaPlaylistSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  src: Schema.String,
  medias: Schema.Array(MediaPayloadSchema),
});
```

Notable characteristics:
- No `createdAt` / `updatedAt` timestamps, description, or cover art field (beyond per-track `thumbnail`).
- Tracks are embedded inline inside each playlist JSON with full `filepath` strings rather than referencing a shared media library ID.
- `id` is sanitized when building the filename (`id.replace(/[^a-zA-Z0-9_-]/g, "_")`).

---

## 3. Persistence Layer (`PlaylistService`)

Defined in [`packages/shared/src/node/playlist.ts`](packages/shared/src/node/playlist.ts):

- **Storage location**: One JSON file per playlist inside `join(app.getPath("userData"), "playlists")` (wired up in [`apps/studio/src/main/index.ts`](apps/studio/src/main/index.ts#L76-L78)).
- **Service API** (`Effect` `Context.Service`):
  - `getAll`: Reads all `.json` files in the playlists directory synchronously; strips UTF-8 BOM; silently skips malformed files.
  - `getByMedia(filePath)`: Loads all playlists and returns the **first** playlist containing a matching normalized path (`resolve(filePath)` lowercased on Windows).
  - `save(playlist)`: Validates with `PlayerMediaPlaylistSchema`, trims `label` (defaults to `"Untitled Playlist"`), resolves every `media.filepath`, and writes `<safeId>.json`. Returns `PlaylistWriteError` on failure.
  - `remove(id)`: Deletes `<safeId>.json` if it exists. Returns `PlaylistWriteError` on failure.

Limitations:
- No caching/index — `getAll` and `getByMedia` scan and parse every JSON file on disk each call.
- `getByMedia` only returns the first matching playlist when a file belongs to multiple playlists.
- No atomic writes (write directly with `writeFileSync`).
- No missing-file detection or cleanup/relinking when a media file is moved or deleted.

---

## 4. Main Process & Preload IPC

Wired in [`apps/studio/src/main/index.ts`](apps/studio/src/main/index.ts) and exposed in [`apps/studio/src/preload/index.ts`](apps/studio/src/preload/index.ts):

| IPC Channel | Preload Method | Behavior |
|---|---|---|
| `player:pick-playlist-media` | `pickPlayerPlaylistMedia()` | Opens native multi-file dialog for supported media extensions, returns `MediaPayload[]`. |
| `player:get-media-playlist` | `getPlayerMediaPlaylist(filePath)` | Calls `PlaylistService.getByMedia`, registers media paths for playback protocol, returns `PlayerMediaPlaylist \| null`. |
| `player:get-playlists` | `getPlayerPlaylists()` | Calls `PlaylistService.getAll`, registers media paths for playback protocol, returns `PlayerMediaPlaylist[]`. |
| `player:save-media-playlist` | `savePlayerMediaPlaylist(playlist)` | Enriches tracks before calling `PlaylistService.save`, then broadcasts `player:playlists-updated` to all windows. |
| `player:delete-media-playlist` | `deletePlayerMediaPlaylist(id)` | Calls `PlaylistService.remove`, then broadcasts `player:playlists-updated` to all windows. |
| `player:playlists-updated` (event) | `onPlayerPlaylistsUpdated(cb)` | Pushes updated playlist list to renderer listeners after save/delete. |

The typed contract for the renderer lives in `PlayerWindowApi` inside [`packages/shared/src/player.ts`](packages/shared/src/player.ts).

---

## 5. Renderer UI (Player Window Only)

All local playlist UI currently lives inside `packages/ui/src/components/player/`:

1. **`PlaylistMenu.tsx`**: Popover menu inside the player controls.
   - Switch between saved playlists.
   - Create a new named playlist inline.
   - Delete a saved playlist.
   - Add the currently playing media to an existing playlist or the active playlist.
   - Add local media files via native file dialog.
   - Reorder tracks (Move Up / Move Down buttons) and remove tracks.
   - Toggle shuffle and cycle loop mode (`none` | `all` | `one`).
   - Save an unsaved active queue as a named playlist.
2. **`PlaylistSidebar.tsx`**: Collapsible right-hand sidebar shown in **video mode only** (hidden when `currentMedia.mode === "audio"`).
   - Displays the active playlist title, track count badge, and clickable track list to jump to a track.
   - Read-only (no reorder, remove, add, or playlist switcher).

---

## 6. Key Gaps for a Media Library Manager

- **No Studio main-window playlist UI**: Users can only create, browse, or edit playlists from inside the Player window.
- **No rename or duplicate playlist flow** in the UI.
- **No multi-playlist membership query**: `getByMedia` returns only the first match.
- **No connection to downloads**: Completed downloads (including downloaded yt-dlp playlists) are not automatically linked or easy to turn into a Studio playlist in one click.
- **Read-only sidebar & no audio sidebar**: `PlaylistSidebar` is hidden in audio mode and lacks management controls.
- **No drag-and-drop reordering** (only up/down arrow buttons in `PlaylistMenu`).
- **No metadata/health tracking**: No timestamps, descriptions, duration totals, or missing-file indicators.
