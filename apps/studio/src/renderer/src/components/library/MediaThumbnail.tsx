import type { MediaLibraryItem } from "@ytd/shared/node";
import { Film, ImageIcon, Music } from "lucide-react";
import { useState } from "react";

export function MediaThumbnail({
  item,
  compact = false,
}: {
  item: MediaLibraryItem;
  compact?: boolean;
}) {
  const previewKey = item.previewUrl
    ? `${item.previewUrl}:${item.mtimeMs}`
    : null;
  const [failedPreviewKey, setFailedPreviewKey] = useState<string | null>(null);

  if (item.previewUrl && failedPreviewKey !== previewKey) {
    return (
      <img
        src={item.previewUrl}
        alt={item.filename}
        loading="lazy"
        onError={() => setFailedPreviewKey(previewKey)}
        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
      />
    );
  }

  const iconClass = compact ? "h-4 w-4" : "h-8 w-8";
  const bgClass =
    item.kind === "video"
      ? "from-sky-500/20 via-indigo-500/15 to-background"
      : item.kind === "audio"
        ? "from-emerald-500/20 via-teal-500/15 to-background"
        : "from-amber-500/20 via-orange-500/15 to-background";

  return (
    <div
      className={`flex h-full w-full items-center justify-center bg-linear-to-br ${bgClass}`}
    >
      {item.kind === "audio" ? (
        <Music className={`${iconClass} text-emerald-500/80`} />
      ) : item.kind === "image" ? (
        <ImageIcon className={`${iconClass} text-amber-500/80`} />
      ) : (
        <Film className={`${iconClass} text-sky-500/80`} />
      )}
    </div>
  );
}
