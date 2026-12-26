import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@ytd/ui/components/item";
import { Label } from "@ytd/ui/components/label";
import { Switch } from "@ytd/ui/components/switch";

interface GeneralSettingsProps {
  autoAnalyzeUrl: boolean;
  onAutoAnalyzeUrlChange: (checked: boolean) => void;
  saveDownloadHistory: boolean;
  onSaveDownloadHistoryChange: (checked: boolean) => void;
}

export function GeneralSettings({
  autoAnalyzeUrl,
  onAutoAnalyzeUrlChange,
  saveDownloadHistory,
  onSaveDownloadHistoryChange,
}: GeneralSettingsProps) {
  return (
    <>
      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="auto-analyze-url" className="cursor-pointer">
              Auto-Analyze URLs
            </Label>
          </ItemTitle>
          <ItemDescription>
            Automatically fetch video metadata when a valid URL is entered or
            pasted.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="auto-analyze-url"
            checked={autoAnalyzeUrl}
            onCheckedChange={onAutoAnalyzeUrlChange}
          />
        </ItemActions>
      </Item>

      <Item variant="outline" className="bg-muted/20">
        <ItemContent>
          <ItemTitle>
            <Label htmlFor="save-download-history" className="cursor-pointer">
              Save Download History
            </Label>
          </ItemTitle>
          <ItemDescription>
            Keep finished downloads in the list across app restarts.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <Switch
            id="save-download-history"
            checked={saveDownloadHistory}
            onCheckedChange={onSaveDownloadHistoryChange}
          />
        </ItemActions>
      </Item>
    </>
  );
}
