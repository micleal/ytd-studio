import { useEffect, useState } from "react";

import { Edit, Play, Plus, Trash2, Check, Search } from "lucide-react";

import type { MediaPayload, PlayerMediaPlaylist } from "@ytd/shared";
import type { MediaLibraryItem } from "@ytd/shared/node";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuGroup,
  ContextMenuShortcut,
  ContextMenuSubContent,
} from "@ytd/ui/components/context-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@ytd/ui/components/input-group";
import { toast } from "@ytd/ui/components/toast";

import type { LibraryItemLayout } from "./LibraryItem";

import { getTitle } from "@/lib/utils";

interface LibraryContextMenuProps {
  children: React.ReactNode;
  cloud?: boolean;
  item: MediaLibraryItem;
  layout: LibraryItemLayout;
  handleOpenItem: (item: MediaLibraryItem) => void;
}

export function LibraryContextMenu({
  children,
  cloud = false,
  item,
  handleOpenItem,
}: LibraryContextMenuProps) {
  const [playlists, setPlaylists] = useState<PlayerMediaPlaylist[]>([]);
  const [playlistName, setPlaylistName] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      const savedPlaylists = await window.api.getPlayerPlaylists();
      if (active) {
        setPlaylists(savedPlaylists);
      }
    })();
    const unsubscribe = window.api.onPlayerPlaylistsUpdated((updated) => {
      if (active) {
        setPlaylists(updated);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const toMediaPayload = (): MediaPayload => ({
    filepath: item.filepath,
    title: item.title?.trim() || getTitle(item.filename),
    ...(item.kind === "audio" || item.kind === "video"
      ? { mode: item.kind }
      : {}),
  });

  const handleAddToPlaylist = async (playlist: PlayerMediaPlaylist) => {
    const updated = await window.api.savePlayerMediaPlaylist({
      ...playlist,
      medias: [...playlist.medias, toMediaPayload()],
    });
    setPlaylists((prev) =>
      prev.map((entry) => (entry.id === updated.id ? updated : entry)),
    );
    toast.add({
      id: `playlist-${playlist.id}-item-${item.filepath}`,
      title: "Added to playlist",
      type: "success",
      description: (
        <div className="text-muted-foreground text-sm">
          <span>{item.title?.trim() || getTitle(item.filename)}</span> added to{" "}
          {playlist.label}
        </div>
      ),
    });
  };

  const handleCreatePlaylist = async () => {
    const label = playlistName.trim();
    if (!label) return;
    const created = await window.api.savePlayerMediaPlaylist({
      id: crypto.randomUUID(),
      label,
      src: "",
      medias: [toMediaPayload()],
    });
    setPlaylists((prev) =>
      prev.some((entry) => entry.id === created.id) ? prev : [...prev, created],
    );
    setPlaylistName("");
    toast.add({
      id: `playlist-${created.id}-item-${item.filepath}`,
      title: "Added to new playlist",
      type: "success",
      description: (
        <div className="text-muted-foreground text-sm">
          <span>{item.title?.trim() || getTitle(item.filename)}</span> added to{" "}
          {created.label}
        </div>
      ),
    });
  };

  const isInPlaylist = (
    item: MediaLibraryItem,
    playlist: PlayerMediaPlaylist,
  ) => {
    return playlist.medias.some(
      (playlistItem) => playlistItem.filepath === item.filepath,
    );
  };

  const trimmedPlaylistName = playlistName.trim();
  const normalizedQuery = trimmedPlaylistName.toLowerCase();
  const filteredPlaylists = normalizedQuery
    ? playlists.filter((playlist) =>
        playlist.label.toLowerCase().includes(normalizedQuery),
      )
    : playlists;
  const exactPlaylistMatch = trimmedPlaylistName
    ? playlists.find(
        (playlist) => playlist.label.toLowerCase() === normalizedQuery,
      )
    : undefined;

  return (
    <ContextMenu>
      <ContextMenuTrigger>{children}</ContextMenuTrigger>
      <ContextMenuContent
        className="min-w-56"
        align={item.storage === "cloud" ? "end" : "start"}
      >
        {!cloud && (
          <>
            <ContextMenuGroup>
              <ContextMenuItem
                onClick={() => {
                  handleOpenItem(item);
                }}
              >
                <Play />
                Play
                <ContextMenuShortcut>Enter</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuSub>
                <ContextMenuSubTrigger>
                  <Plus />
                  Add to playlist
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>
                  <InputGroup>
                    <InputGroupInput
                      placeholder="Find or create playlist..."
                      value={playlistName}
                      onChange={(e) => setPlaylistName(e.target.value)}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (exactPlaylistMatch) {
                            if (isInPlaylist(item, exactPlaylistMatch)) {
                              toast.add({
                                id: `playlist-${exactPlaylistMatch.id}-item-${item.filepath}`,
                                title: "Already in playlist",
                                type: "info",
                                description: (
                                  <div className="text-muted-foreground text-sm">
                                    <span>
                                      {item.title?.trim() ||
                                        getTitle(item.filename)}
                                    </span>{" "}
                                    is already in {exactPlaylistMatch.label}
                                  </div>
                                ),
                              });
                            } else {
                              void handleAddToPlaylist(exactPlaylistMatch);
                            }
                          } else {
                            void handleCreatePlaylist();
                          }
                        }
                      }}
                    />
                    <InputGroupAddon>
                      <Search />
                    </InputGroupAddon>
                  </InputGroup>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    disabled={!trimmedPlaylistName || Boolean(exactPlaylistMatch)}
                    onClick={() => {
                      void handleCreatePlaylist();
                    }}
                  >
                    {trimmedPlaylistName && !exactPlaylistMatch
                      ? `Create "${trimmedPlaylistName}"`
                      : "New Playlist"}
                  </ContextMenuItem>
                  {filteredPlaylists.length > 0 && <ContextMenuSeparator />}
                  {filteredPlaylists.map((playlist) => (
                    <ContextMenuItem
                      key={playlist.id}
                      onClick={() => {
                        if (isInPlaylist(item, playlist)) {
                          toast.add({
                            id: `playlist-${playlist.id}-item-${item.filepath}`,
                            title: "Already in playlist",
                            type: "info",
                            description: (
                              <div className="text-muted-foreground text-sm">
                                <span>
                                  {item.title?.trim() ||
                                    getTitle(item.filename)}
                                </span>{" "}
                                is already in {playlist.label}
                              </div>
                            ),
                          });
                        } else {
                          void handleAddToPlaylist(playlist);
                        }
                      }}
                    >
                      {playlist.label}
                      {isInPlaylist(item, playlist) && (
                        <Check className="text-muted-foreground ml-auto" />
                      )}
                    </ContextMenuItem>
                  ))}
                </ContextMenuSubContent>
              </ContextMenuSub>
            </ContextMenuGroup>
            <ContextMenuSeparator />
            <ContextMenuItem
              onClick={() => {
                if (item.filepath)
                  void window.api.openMetadataEditor(item.filepath);
              }}
            >
              <Edit />
              Edit
              <ContextMenuShortcut>Ctrl+E</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem
              variant="destructive"
              onClick={() => {
                if (item.filepath)
                  void window.api.deleteLibraryItem(item.filepath, "disk");
              }}
            >
              <Trash2 />
              Delete
              <ContextMenuShortcut>Del</ContextMenuShortcut>
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
