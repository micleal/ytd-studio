import { AlertTriangle, XCircle } from "lucide-react";
import { Button } from "@ytd/ui/components/button";

interface CloseAppStepProps {
  productName: string;
  onCloseAndInstall: () => void;
  onBack: () => void;
}

export function CloseAppStep({
  productName,
  onCloseAndInstall,
  onBack,
}: CloseAppStepProps) {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-4">
        <div className="inline-flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
          <AlertTriangle className="size-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            {productName} is currently running
          </h1>
          <p className="text-sm text-muted-foreground">
            To continue the installation, {productName} needs to be closed
            first.
          </p>
        </div>
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-muted-foreground">
          Make sure any active downloads or unsaved work are finished before
          closing the app.
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-4">
        <Button variant="ghost" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onCloseAndInstall}>
          <XCircle className="size-4" />
          Close & Install
        </Button>
      </div>
    </div>
  );
}
