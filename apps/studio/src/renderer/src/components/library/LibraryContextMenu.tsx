import { Edit, Trash2 } from "lucide-react";

import type { MediaLibraryItem } from "@ytd/shared/node";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  ContextMenuSeparator,
} from "@ytd/ui/components/context-menu";

import type { LibraryItemLayout } from "./LibraryItem";

interface LibraryContextMenuProps {
  children: React.ReactNode;
  cloud?: boolean;
  item: MediaLibraryItem;
  layout: LibraryItemLayout;
}

export function LibraryContextMenu({
  children,
  cloud = false,
  item,
}: LibraryContextMenuProps) {
  return (
    <ContextMenu>
      <ContextMenuTrigger>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        {!cloud && (
          <>
            <ContextMenuItem
              onClick={() => {
                if (item.filepath)
                  void window.api.openMetadataEditor(item.filepath);
              }}
            >
              <Edit />
              Edit
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem
              onClick={() => {
                if (item.filepath)
                  void window.api.deleteLibraryItem(item.filepath, "disk");
              }}
            >
              <Trash2 />
              Delete
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
