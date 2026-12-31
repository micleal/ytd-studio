import { Code2, Edit, Trash2 } from "lucide-react";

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
            <ContextMenuSeparator />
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
              variant="destructive"
              onClick={() => {
                if (item.filepath)
                  void window.api.openMetadataEditor(item.filepath);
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
