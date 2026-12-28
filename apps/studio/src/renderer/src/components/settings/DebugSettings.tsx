import {
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@ytd/ui/components/item";
import { Label } from "@ytd/ui/components/label";
import { Switch } from "@ytd/ui/components/switch";

import { useDebugSettings } from "@/hooks/useDebugSettings";

export function DebugSettings() {
  const { prefs, isLoading, update } = useDebugSettings();

  return (
    <>
      <div className="flex flex-col">
        <h2 className="text-lg font-semibold">Debug</h2>
        <p className="text-muted-foreground">Debugging Tools</p>
      </div>
      <div className="space-y-2">
        <Item variant="outline" className="bg-muted/20">
          <ItemContent>
            <ItemTitle>
              <Label htmlFor="yt-dlp-debug-mode" className="cursor-pointer">
                yt-dlp
              </Label>
            </ItemTitle>
          </ItemContent>
          <ItemActions>
            <Switch
              id="yt-dlp-debug-mode"
              checked={prefs.ytDlpDebugMode}
              disabled={isLoading}
              onCheckedChange={(checked) => update("ytDlpDebugMode", checked)}
            />
          </ItemActions>
        </Item>
      </div>
    </>
  );
}
