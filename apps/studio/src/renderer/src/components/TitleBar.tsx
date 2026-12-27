import { useCallback, useEffect, useRef, useState } from "react";

import { Copy, Download, Minus, Square, X } from "lucide-react";

import { Badge } from "@ytd/ui";
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger,
} from "@ytd/ui/components/menubar";

type MenuAction = Parameters<Window["api"]["runMenuAction"]>[0];
type Platform = Awaited<
  ReturnType<Window["api"]["getWindowState"]>
>["platform"];

const EDIT_ACTIONS = new Set<MenuAction>([
  "undo",
  "redo",
  "cut",
  "copy",
  "paste",
  "pasteAndMatchStyle",
  "delete",
  "selectAll",
]);

export function TitleBar() {
  const [platform, setPlatform] = useState<Platform>("win32");
  const [isMaximized, setIsMaximized] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);

  const titleBarRef = useRef<HTMLDivElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    void window.api.getWindowState().then((state) => {
      setPlatform(state.platform);
      setIsMaximized(state.isMaximized);
      setIsFullScreen(state.isFullScreen);
    });

    return window.api.onWindowStateChange((state) => {
      setIsMaximized(state.isMaximized);
      setIsFullScreen(state.isFullScreen);
    });
  }, []);

  // Track last focused element outside the titlebar so Edit actions (cut/copy/paste/undo/redo)
  // restore focus to the active input before executing via Electron webContents.
  useEffect(() => {
    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        !titleBarRef.current?.contains(target)
      ) {
        lastFocusedRef.current = target;
      }
    };

    document.addEventListener("focusin", handleFocusIn);
    return () => {
      document.removeEventListener("focusin", handleFocusIn);
    };
  }, []);

  const runAction = useCallback((action: MenuAction) => {
    if (EDIT_ACTIONS.has(action)) {
      const target = lastFocusedRef.current;
      window.setTimeout(() => {
        if (target && target.isConnected) {
          target.focus();
        }
        void window.api.runMenuAction(action);
      }, 20);
      return;
    }

    void window.api.runMenuAction(action);
  }, []);

  const isMac = platform === "darwin";
  const isWindows = platform === "win32";

  return (
    <div
      ref={titleBarRef}
      className="app-drag bg-background/95 text-foreground relative z-30 flex h-9 shrink-0 items-center justify-between border-b select-none"
    >
      {/* Left: App Icon + Menubar */}
      <div
        className={`flex h-full items-center gap-1 ${isMac && !isFullScreen ? "pl-19" : "pl-2.5"}`}
      >
        {!isMac && (
          <div
            className={`mr-1 flex h-5 w-5 items-center justify-center rounded ${import.meta.env.DEV ? "bg-sky-400" : "bg-primary"} text-primary-foreground`}
          >
            <Download className="h-3 w-3" />
          </div>
        )}

        <Menubar className="app-no-drag h-auto border-0 bg-transparent p-0 shadow-none">
          {isMac && (
            <MenubarMenu>
              <MenubarTrigger className="h-7 px-2 text-xs font-semibold">
                YTD Studio
              </MenubarTrigger>
              <MenubarContent align="start" sideOffset={4}>
                <MenubarItem onClick={() => runAction("about")}>
                  About YTD Studio
                </MenubarItem>
                <MenubarSeparator />
                <MenubarItem onClick={() => runAction("hide")}>
                  Hide YTD Studio
                  <MenubarShortcut>⌘H</MenubarShortcut>
                </MenubarItem>
                <MenubarItem onClick={() => runAction("hideOthers")}>
                  Hide Others
                  <MenubarShortcut>⌥⌘H</MenubarShortcut>
                </MenubarItem>
                <MenubarItem onClick={() => runAction("unhide")}>
                  Show All
                </MenubarItem>
                <MenubarSeparator />
                <MenubarItem onClick={() => runAction("quit")}>
                  Quit YTD Studio
                  <MenubarShortcut>⌘Q</MenubarShortcut>
                </MenubarItem>
              </MenubarContent>
            </MenubarMenu>
          )}

          {/* File */}
          <MenubarMenu>
            <MenubarTrigger className="text-muted-foreground hover:text-foreground aria-expanded:text-foreground h-7 px-2 text-xs font-normal">
              File
            </MenubarTrigger>
            <MenubarContent align="start" sideOffset={4}>
              {isMac ? (
                <MenubarItem onClick={() => runAction("close")}>
                  Close Window
                  <MenubarShortcut>⌘W</MenubarShortcut>
                </MenubarItem>
              ) : (
                <MenubarItem onClick={() => runAction("quit")}>
                  {isWindows ? "Exit" : "Quit"}
                  <MenubarShortcut>
                    {isWindows ? "Alt+F4" : "Ctrl+Q"}
                  </MenubarShortcut>
                </MenubarItem>
              )}
            </MenubarContent>
          </MenubarMenu>

          {/* Edit */}
          <MenubarMenu>
            <MenubarTrigger className="text-muted-foreground hover:text-foreground aria-expanded:text-foreground h-7 px-2 text-xs font-normal">
              Edit
            </MenubarTrigger>
            <MenubarContent align="start" sideOffset={4}>
              <MenubarItem onClick={() => runAction("undo")}>
                Undo
                <MenubarShortcut>{isMac ? "⌘Z" : "Ctrl+Z"}</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onClick={() => runAction("redo")}>
                Redo
                <MenubarShortcut>{isMac ? "⇧⌘Z" : "Ctrl+Y"}</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onClick={() => runAction("cut")}>
                Cut
                <MenubarShortcut>{isMac ? "⌘X" : "Ctrl+X"}</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onClick={() => runAction("copy")}>
                Copy
                <MenubarShortcut>{isMac ? "⌘C" : "Ctrl+C"}</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onClick={() => runAction("paste")}>
                Paste
                <MenubarShortcut>{isMac ? "⌘V" : "Ctrl+V"}</MenubarShortcut>
              </MenubarItem>
              {isMac && (
                <MenubarItem onClick={() => runAction("pasteAndMatchStyle")}>
                  Paste and Match Style
                  <MenubarShortcut>⌥⇧⌘V</MenubarShortcut>
                </MenubarItem>
              )}
              <MenubarItem onClick={() => runAction("delete")}>
                Delete
              </MenubarItem>
              {!isMac && <MenubarSeparator />}
              <MenubarItem onClick={() => runAction("selectAll")}>
                Select All
                <MenubarShortcut>{isMac ? "⌘A" : "Ctrl+A"}</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          {/* View */}
          <MenubarMenu>
            <MenubarTrigger className="text-muted-foreground hover:text-foreground aria-expanded:text-foreground h-7 px-2 text-xs font-normal">
              View
            </MenubarTrigger>
            <MenubarContent align="start" sideOffset={4}>
              <MenubarItem onClick={() => runAction("reload")}>
                Reload
                <MenubarShortcut>{isMac ? "⌘R" : "Ctrl+R"}</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onClick={() => runAction("forceReload")}>
                Force Reload
                <MenubarShortcut>
                  {isMac ? "⇧⌘R" : "Ctrl+Shift+R"}
                </MenubarShortcut>
              </MenubarItem>
              <MenubarItem onClick={() => runAction("toggleDevTools")}>
                Toggle Developer Tools
                <MenubarShortcut>
                  {isMac ? "⌥⌘I" : "Ctrl+Shift+I"}
                </MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onClick={() => runAction("resetZoom")}>
                Actual Size
                <MenubarShortcut>{isMac ? "⌘0" : "Ctrl+0"}</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onClick={() => runAction("zoomIn")}>
                Zoom In
                <MenubarShortcut>{isMac ? "⌘+" : "Ctrl+="}</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onClick={() => runAction("zoomOut")}>
                Zoom Out
                <MenubarShortcut>{isMac ? "⌘-" : "Ctrl+-"}</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onClick={() => runAction("toggleFullScreen")}>
                Toggle Full Screen
                <MenubarShortcut>{isMac ? "⌃⌘F" : "F11"}</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>

          {/* Window */}
          <MenubarMenu>
            <MenubarTrigger className="text-muted-foreground hover:text-foreground aria-expanded:text-foreground h-7 px-2 text-xs font-normal">
              Window
            </MenubarTrigger>
            <MenubarContent align="start" sideOffset={4}>
              <MenubarItem onClick={() => runAction("minimize")}>
                Minimize
                <MenubarShortcut>{isMac ? "⌘M" : "Ctrl+M"}</MenubarShortcut>
              </MenubarItem>
              <MenubarItem onClick={() => runAction("zoom")}>
                {isMac ? "Zoom" : isMaximized ? "Restore" : "Maximize"}
              </MenubarItem>
              {isMac ? (
                <>
                  <MenubarSeparator />
                  <MenubarItem onClick={() => runAction("front")}>
                    Bring All to Front
                  </MenubarItem>
                </>
              ) : (
                <MenubarItem onClick={() => runAction("close")}>
                  Close
                  <MenubarShortcut>Ctrl+W</MenubarShortcut>
                </MenubarItem>
              )}
            </MenubarContent>
          </MenubarMenu>

          {/* Help */}
          <MenubarMenu>
            <MenubarTrigger className="text-muted-foreground hover:text-foreground aria-expanded:text-foreground h-7 px-2 text-xs font-normal">
              Help
            </MenubarTrigger>
            <MenubarContent align="start" sideOffset={4}>
              <MenubarItem onClick={() => runAction("learnMore")}>
                Learn More
              </MenubarItem>
              <MenubarItem onClick={() => runAction("documentation")}>
                Documentation
              </MenubarItem>
              <MenubarItem onClick={() => runAction("communityDiscussions")}>
                Community Discussions
              </MenubarItem>
              <MenubarItem onClick={() => runAction("searchIssues")}>
                Search Issues
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem onClick={() => runAction("about")}>
                About
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>

      {/* Center: Window Title */}
      <div className="pointer-events-none absolute inset-x-0 flex justify-center">
        <span className="text-muted-foreground truncate text-xs font-medium">
          YTD Studio
          {import.meta.env.DEV ? (
            <Badge variant="outline" className="ml-2">
              DEV
            </Badge>
          ) : null}
        </span>
      </div>

      {/* Right: Window Controls (Windows / Linux) */}
      {!isMac && (
        <div className="app-no-drag flex h-full items-center">
          <button
            type="button"
            onClick={() => void window.api.minimizeWindow()}
            aria-label="Minimize"
            title="Minimize"
            className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-full w-11 items-center justify-center transition-colors"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void window.api.toggleMaximizeWindow()}
            aria-label={isMaximized ? "Restore" : "Maximize"}
            title={isMaximized ? "Restore" : "Maximize"}
            className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex h-full w-11 items-center justify-center transition-colors"
          >
            {isMaximized ? (
              <Copy className="h-3 w-3 -scale-x-100" />
            ) : (
              <Square className="h-3 w-3" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void window.api.closeWindow()}
            aria-label="Close"
            title="Close"
            className="text-muted-foreground hover:bg-destructive hover:text-destructive-foreground inline-flex h-full w-11 items-center justify-center transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
