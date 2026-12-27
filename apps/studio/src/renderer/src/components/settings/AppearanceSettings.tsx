import type { ThemeMode } from "@ytd/shared";
import { Label } from "@ytd/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ytd/ui/components/select";

import { TypographySettings } from "./TypographSettings";

const THEME_ITEMS: Record<ThemeMode, string> = {
  dark: "Dark",
  light: "Light",
  system: "System",
};

interface AppearanceSettingsProps {
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
}

export function AppearanceSettings({
  theme,
  onThemeChange,
}: AppearanceSettingsProps) {
  return (
    <>
      <div className="space-y-2">
        <Label>Theme</Label>
        <Select
          items={THEME_ITEMS}
          value={theme}
          onValueChange={(v) => {
            if (v) onThemeChange(v as ThemeMode);
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(THEME_ITEMS).map(([val, label]) => (
              <SelectItem key={val} value={val}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Fonts</Label>
        <TypographySettings />
      </div>
    </>
  );
}
