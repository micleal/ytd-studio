import { useCallback, useEffect, useRef, useState } from "react";

import { Download } from "lucide-react";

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

  // Keep Electron's native titleBarOverlay symbols matched to any active theme
  // (light/dark, custom multi-themes, or imported VS Code themes).
  useEffect(() => {
    if (isMac) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    const toHex = (cssColor: string): string | undefined => {
      if (!ctx) return undefined;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
      return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    };

    let rafId = 0;
    const syncOverlay = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = titleBarRef.current;
        if (!el) return;
        const styles = getComputedStyle(el);
        const symbolColor = toHex(styles.color);
        if (!symbolColor) return;
        const color = toHex(styles.backgroundColor) ?? "#00000000";
        void window.api.setTitleBarOverlay({
          color,
          symbolColor,
        });
      });
    };

    syncOverlay();
    const observer = new MutationObserver(syncOverlay);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style", "data-theme"],
    });
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [isMac]);

  return (
    <div
      ref={titleBarRef}
      className="bg-background/95 text-foreground relative z-30 flex h-9 shrink-0 items-center select-none"
    >
      {/* Left: App Icon + Menubar */}
      <div
        className={`relative z-10 flex h-full shrink-0 items-center gap-1 ${isMac && !isFullScreen ? "pl-19" : "pl-2.5"}`}
      >
        {!isMac && (
          <div
            className={`app-drag mr-1 flex h-5 w-5 items-center justify-center rounded ${import.meta.env.DEV ? "bg-sky-400" : "bg-primary"} text-primary-foreground`}
          >
            <Download className="h-3 w-3" />
          </div>
        )}

        <Menubar className="app-no-drag relative z-10 flex h-full items-center border-0 bg-transparent p-0 shadow-none">
          {isMac && (
            <MenubarMenu>
              <MenubarTrigger className="app-no-drag h-7 px-2 text-xs font-semibold">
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

      {/* Draggable empty titlebar region (kept sibling to menubar so Windows hit-testing never clips menus) */}
      <div className="app-drag h-full flex-1" aria-hidden="true" />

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

      {/* Reserve space for Electron native titleBarOverlay controls on Windows/Linux */}
      {!isMac && <div className="w-35 shrink-0" aria-hidden="true" />}
    </div>
  );
}
