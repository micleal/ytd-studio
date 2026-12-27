import { Context, Effect, Layer, Schema } from "effect";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "fs";
import { join, resolve } from "path";

import { PlaylistWriteError } from "../errors";
import {
  PlayerMediaPlaylistSchema,
  type PlayerMediaPlaylist,
} from "../schemas";

const decodePlaylist = Schema.decodeUnknownSync(PlayerMediaPlaylistSchema);

export function normalizeMediaPath(filePath: string): string {
  const resolved = resolve(filePath);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function getPlaylistFilePath(playlistsDir: string, id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "_");
  return join(playlistsDir, `${safeId}.json`);
}

function writePlaylistToDisk(
  playlistsDir: string,
  playlist: PlayerMediaPlaylist,
): void {
  if (!existsSync(playlistsDir)) {
    mkdirSync(playlistsDir, { recursive: true });
  }
  writeFileSync(
    getPlaylistFilePath(playlistsDir, playlist.id),
    JSON.stringify(playlist, null, 2),
    "utf-8",
  );
}

function makeLoadPlaylistsEffect(
  getPlaylistsDir: () => string,
): Effect.Effect<readonly PlayerMediaPlaylist[]> {
  return Effect.sync(() => {
    const playlistsDir = getPlaylistsDir();
    try {
      if (!existsSync(playlistsDir)) {
        return [];
      }
      const entries = readdirSync(playlistsDir, { withFileTypes: true });
      const playlists: PlayerMediaPlaylist[] = [];
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith(".json")) {
          continue;
        }
        try {
          const raw = readFileSync(
            join(playlistsDir, entry.name),
            "utf-8",
          ).replace(/^\uFEFF/, "");
          const parsed = JSON.parse(raw);
          playlists.push(decodePlaylist(parsed));
        } catch {
          // Skip malformed playlist files without discarding valid ones
        }
      }
      return playlists;
    } catch {
      return [];
    }
  });
}

export class PlaylistService extends Context.Service<
  PlaylistService,
  {
    readonly getAll: Effect.Effect<readonly PlayerMediaPlaylist[]>;
    readonly getByMedia: (
      filePath: string,
    ) => Effect.Effect<PlayerMediaPlaylist | null>;
    readonly save: (
      playlist: PlayerMediaPlaylist,
    ) => Effect.Effect<PlayerMediaPlaylist, PlaylistWriteError>;
    readonly remove: (id: string) => Effect.Effect<void, PlaylistWriteError>;
  }
>()("PlaylistService") {}

export function makePlaylistServiceLive(getPlaylistsDir: () => string) {
  const loadPlaylistsEffect = makeLoadPlaylistsEffect(getPlaylistsDir);

  return Layer.succeed(PlaylistService, {
    getAll: loadPlaylistsEffect,
    getByMedia: (filePath) =>
      Effect.map(loadPlaylistsEffect, (playlists) => {
        const target = normalizeMediaPath(filePath);
        return (
          playlists.find((playlist) =>
            playlist.medias.some(
              (media) => normalizeMediaPath(media.filepath) === target,
            ),
          ) ?? null
        );
      }),
    save: (playlist) =>
      Effect.try({
        try: () => {
          const decoded = decodePlaylist({
            ...playlist,
            label: playlist.label.trim() || "Untitled Playlist",
            medias: playlist.medias.map((media) => ({
              ...media,
              filepath: resolve(media.filepath),
            })),
          });
          writePlaylistToDisk(getPlaylistsDir(), decoded);
          return decoded;
        },
        catch: (cause) =>
          new PlaylistWriteError({
            message: "Failed to persist playlist to disk",
            cause,
          }),
      }),
    remove: (id) =>
      Effect.try({
        try: () => {
          const filePath = getPlaylistFilePath(getPlaylistsDir(), id);
          if (existsSync(filePath)) {
            unlinkSync(filePath);
          }
        },
        catch: (cause) =>
          new PlaylistWriteError({
            message: "Failed to delete playlist from disk",
            cause,
          }),
      }),
  });
}
