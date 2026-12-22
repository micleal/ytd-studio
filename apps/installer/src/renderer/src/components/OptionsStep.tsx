import { ArrowLeft, FolderOpen, Shield, User } from "lucide-react";
import { Button } from "@ytd/ui/components/button";
import { Input } from "@ytd/ui/components/input";
import { Label } from "@ytd/ui/components/label";
import { cn } from "@ytd/ui/lib/utils";

interface OptionsStepProps {
  allUsers: boolean;
  installDir: string;
  onScopeChange: (allUsers: boolean) => void;
  onInstallDirChange: (dir: string) => void;
  onBrowse: () => void;
  onBack: () => void;
  onInstall: () => void;
}

export function OptionsStep({
  allUsers,
  installDir,
  onScopeChange,
  onInstallDirChange,
  onBrowse,
  onBack,
  onInstall,
}: OptionsStepProps) {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-5">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            Installation Options
          </h1>
          <p className="text-xs text-muted-foreground">
            Choose who can use the app and where it should be installed.
          </p>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-medium text-foreground">
            Install for
          </Label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onScopeChange(false)}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors",
                !allUsers
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border/70 bg-background text-muted-foreground hover:bg-muted/40",
              )}
            >
              <User className="size-4" />
              <div>
                <div className="text-xs font-medium text-foreground">
                  Only for me
                </div>
                <div className="text-[11px] text-muted-foreground">
                  No admin required
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onScopeChange(true)}
              className={cn(
                "flex flex-col items-start gap-1.5 rounded-lg border p-3 text-left transition-colors",
                allUsers
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border/70 bg-background text-muted-foreground hover:bg-muted/40",
              )}
            >
              <Shield className="size-4" />
              <div>
                <div className="text-xs font-medium text-foreground">
                  All users
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Requires administrator
                </div>
              </div>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="install-dir" className="text-xs font-medium text-foreground">
            Destination folder
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id="install-dir"
              value={installDir}
              onChange={(e) => onInstallDirChange(e.target.value)}
              className="font-mono text-xs"
            />
            <Button type="button" variant="outline" onClick={onBrowse}>
              <FolderOpen className="size-4" />
              Browse
            </Button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border/60 pt-4">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="size-4" />
          Back
        </Button>
        <Button onClick={onInstall} disabled={!installDir.trim()}>
          Install
        </Button>
      </div>
    </div>
  );
}
