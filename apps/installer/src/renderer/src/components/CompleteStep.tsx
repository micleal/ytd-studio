import { CheckCircle2, Play } from "lucide-react";
import { Button } from "@ytd/ui/components/button";

interface CompleteStepProps {
  productName: string;
  installDir: string;
  onLaunch: () => void;
  onClose: () => void;
}

export function CompleteStep({
  productName,
  installDir,
  onLaunch,
  onClose,
}: CompleteStepProps) {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-4">
        <div className="inline-flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
          <CheckCircle2 className="size-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Installation complete
          </h1>
          <p className="text-sm text-muted-foreground">
            {productName} has been successfully installed on your computer.
          </p>
        </div>
        <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Installed to
          </div>
          <div className="mt-1 break-all font-mono text-xs text-foreground">
            {installDir}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-4">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button onClick={onLaunch}>
          <Play className="size-4" />
          Launch {productName}
        </Button>
      </div>
    </div>
  );
}
