import { useDebugSettings } from "@/hooks/useDebugSettings";
import { Checkbox } from "@ytd/ui";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemHeader,
  ItemTitle,
} from "@ytd/ui/components/item";

export function DebugSettings() {
  const { prefs, isLoading, update } = useDebugSettings();

  return (
    <>
      <div className="flex flex-col">
        <h2 className="font-semibold text-lg">Debug</h2>
        <p className="text-muted-foreground">Debugging Tools</p>
      </div>
      <div className="space-y-2">
        <Item variant="outline">
          <ItemContent>
            <ItemHeader>
              <ItemTitle>yt-dlp</ItemTitle>
              <ItemDescription>
                <Checkbox
                  checked={prefs.ytDlpDebugMode}
                  disabled={isLoading}
                  onCheckedChange={(checked) =>
                    update("ytDlpDebugMode", checked === true)
                  }
                />
              </ItemDescription>
            </ItemHeader>
          </ItemContent>
        </Item>
      </div>
    </>
  );
}
