import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@ytd/ui/components/item";
import { Label } from "@ytd/ui/components/label";
import { Switch } from "@ytd/ui/components/switch";

interface WindowSettingsProps {
  launchAtStartup: boolean;
  onLaunchAtStartupChange: (checked: boolean) => void;
  startMinimizedToTray: boolean;
  onStartMinimizedToTrayChange: (checked: boolean) => void;
  closeToTaskbar: boolean;
  onCloseToTaskbarChange: (checked: boolean) => void;
  hardwareAcceleration: boolean;
  onHardwareAccelerationChange: (checked: boolean) => void;
  directCompositionOverlays: boolean;
  onDirectCompositionOverlaysChange: (checked: boolean) => void;
}

export function WindowSettings({
  launchAtStartup,
  onLaunchAtStartupChange,
  startMinimizedToTray,
  onStartMinimizedToTrayChange,
  closeToTaskbar,
  onCloseToTaskbarChange,
  hardwareAcceleration,
  onHardwareAccelerationChange,
  directCompositionOverlays,
  onDirectCompositionOverlaysChange,
}: WindowSettingsProps) {
  return (
    <>
      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="launch-at-startup" className="cursor-pointer">
              Launch at Windows startup
            </Label>
          </ItemTitle>
          <ItemDescription>
            Start YTD Studio when you sign in to Windows.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="launch-at-startup"
            checked={launchAtStartup}
            onCheckedChange={onLaunchAtStartupChange}
          />
        </ItemActions>
      </Item>

      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="start-minimized-to-tray" className="cursor-pointer">
              Start minimized to tray
            </Label>
          </ItemTitle>
          <ItemDescription>
            Start the app in the system tray without showing the main window.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="start-minimized-to-tray"
            checked={startMinimizedToTray}
            onCheckedChange={onStartMinimizedToTrayChange}
          />
        </ItemActions>
      </Item>

      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="close-to-taskbar" className="cursor-pointer">
              Close the app to the taskbar
            </Label>
          </ItemTitle>
          <ItemDescription>
            Keep the app running in the system tray when closing the main
            window.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="close-to-taskbar"
            checked={closeToTaskbar}
            onCheckedChange={onCloseToTaskbarChange}
          />
        </ItemActions>
      </Item>

      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="hardware-acceleration" className="cursor-pointer">
              Hardware Acceleration
            </Label>
          </ItemTitle>
          <ItemDescription>
            Use the GPU for video decoding and rendering. Takes effect after
            restarting the app.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="hardware-acceleration"
            checked={hardwareAcceleration}
            onCheckedChange={onHardwareAccelerationChange}
          />
        </ItemActions>
      </Item>

      <Item
        variant="outline"
        className={`bg-muted/20 ${!hardwareAcceleration ? "opacity-60" : ""}`}
      >
        <ItemContent>
          <ItemTitle>
            <Label
              htmlFor="direct-composition-overlays"
              className={
                hardwareAcceleration ? "cursor-pointer" : "cursor-not-allowed"
              }
            >
              DirectComposition Video Overlays
            </Label>
          </ItemTitle>
          <ItemDescription className="space-y-1">
            <span className="block">
              Use a separate Windows hardware overlay plane for video playback.
              Takes effect after restarting the app.
            </span>
            <span className="block text-amber-600 dark:text-amber-400">
              Disabling fixes video drift while resizing, but may increase GPU
              work and battery usage.
            </span>
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="direct-composition-overlays"
            checked={directCompositionOverlays}
            disabled={!hardwareAcceleration}
            onCheckedChange={onDirectCompositionOverlaysChange}
          />
        </ItemActions>
      </Item>
    </>
  );
}
