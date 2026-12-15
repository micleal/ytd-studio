import { app } from "electron";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join, resolve } from "path";
import { Context, Effect, Layer, Schema } from "effect";
import {
  PlayerMediaPlaylistSchema,
  PlaylistWriteError,
  type PlayerMediaPlaylist,
} from "@ytd/shared";

const getPlaylistsFilePath = () =>
  join(app.getPath("userData"), "playlists.json");

const decodePlaylist = Schema.decodeUnknownSync(PlayerMediaPlaylistSchema);

export function normalizeMediaPath(filePath: string): string {
  const resolved = resolve(filePath);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function writePlaylistsToDisk(playlists: readonly PlayerMediaPlaylist[]): void {
  const dir = app.getPath("userData");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(
    getPlaylistsFilePath(),
    JSON.stringify(playlists, null, 2),
    "utf-8",
  );
}

const loadPlaylistsEffect: Effect.Effect<readonly PlayerMediaPlaylist[]> =
  Effect.sync(() => {
    const filePath = getPlaylistsFilePath();
    try {
      if (!existsSync(filePath)) {
        return [];
      }
      const raw = readFileSync(filePath, "utf-8");
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      const playlists: PlayerMediaPlaylist[] = [];
      for (const entry of parsed) {
        try {
          playlists.push(decodePlaylist(entry));
        } catch {
          // Skip malformed playlist entries without discarding valid ones
        }
      }
      return playlists;
    } catch {
      return [];
    }
  });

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

export const PlaylistServiceLive = Layer.succeed(PlaylistService, {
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
    Effect.flatMap(loadPlaylistsEffect, (existing) =>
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
          const index = existing.findIndex((item) => item.id === decoded.id);
          const next =
            index >= 0
              ? existing.map((item, i) => (i === index ? decoded : item))
              : [...existing, decoded];
          writePlaylistsToDisk(next);
          return decoded;
        },
        catch: (cause) =>
          new PlaylistWriteError({
            message: "Failed to persist playlists to disk",
            cause,
          }),
      }),
    ),
  remove: (id) =>
    Effect.flatMap(loadPlaylistsEffect, (existing) =>
      Effect.try({
        try: () => {
          const next = existing.filter((item) => item.id !== id);
          writePlaylistsToDisk(next);
        },
        catch: (cause) =>
          new PlaylistWriteError({
            message: "Failed to delete playlist from disk",
            cause,
          }),
      }),
    ),
});
