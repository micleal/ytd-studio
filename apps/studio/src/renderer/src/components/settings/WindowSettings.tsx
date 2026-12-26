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
}

export function WindowSettings({
  launchAtStartup,
  onLaunchAtStartupChange,
  startMinimizedToTray,
  onStartMinimizedToTrayChange,
  closeToTaskbar,
  onCloseToTaskbarChange,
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
    </>
  );
}
