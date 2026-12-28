import { RotateCcw } from "lucide-react";

import type { AppSettings } from "@ytd/shared";
import { Button } from "@ytd/ui/components/button";

interface SettingsResetButtonProps {
  onReset?: (settings: AppSettings) => void | Promise<void>;
  className?: string;
  variant?: "outline" | "ghost";
}

export function SettingsResetButton({
  onReset,
  className,
  variant = "outline",
}: SettingsResetButtonProps) {
  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      className={className}
      onClick={async () => {
        const updated = await window.api.resetSettings();
        localStorage.removeItem("app.typography.v1");
        await onReset?.(updated);
      }}
    >
      <RotateCcw className="mr-1.5 size-3.5" /> Reset defaults
    </Button>
  );
}
