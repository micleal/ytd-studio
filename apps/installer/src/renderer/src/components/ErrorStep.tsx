import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@ytd/ui/components/button";

interface ErrorStepProps {
  errorMessage: string;
  onRetry: () => void;
  onClose: () => void;
}

export function ErrorStep({ errorMessage, onRetry, onClose }: ErrorStepProps) {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-4">
        <div className="inline-flex size-10 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
          <AlertCircle className="size-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Installation failed
          </h1>
          <p className="text-sm text-muted-foreground">
            Something went wrong while installing the application.
          </p>
        </div>
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 font-mono text-xs text-destructive">
          {errorMessage}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-4">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button variant="outline" onClick={onRetry}>
          <RotateCcw className="size-4" />
          Try again
        </Button>
      </div>
    </div>
  );
}
