import { Loader2 } from "lucide-react";
import { Progress } from "@ytd/ui/components/progress";

interface ProgressStepProps {
  productName: string;
  percent: number;
  message: string;
}

export function ProgressStep({
  productName,
  percent,
  message,
}: ProgressStepProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div className="flex h-full flex-col justify-center space-y-6">
      <div className="space-y-2">
        <div className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Loader2 className="size-5 animate-spin" />
        </div>
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          Installing {productName}...
        </h1>
        <p className="text-xs text-muted-foreground">
          Please wait while setup finishes copying files to your computer.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="truncate pr-2 text-muted-foreground">{message}</span>
          <span className="font-mono font-medium text-foreground">
            {clamped}%
          </span>
        </div>
        <Progress value={clamped} className="h-2" />
      </div>
    </div>
  );
}
