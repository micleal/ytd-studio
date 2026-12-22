import { ArrowRight, Download } from "lucide-react";
import { Button } from "@ytd/ui/components/button";

interface WelcomeStepProps {
  productName: string;
  description: string;
  onNext: () => void;
  onCancel: () => void;
}

export function WelcomeStep({
  productName,
  description,
  onNext,
  onCancel,
}: WelcomeStepProps) {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-4">
        <div className="inline-flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
          <Download className="size-5" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Install {productName}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        <div className="rounded-lg border border-border/60 bg-muted/20 p-3.5 text-xs leading-relaxed text-muted-foreground">
          This wizard will guide you through choosing an install location and
          setting up {productName} on your computer.
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-4">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onNext}>
          Continue
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
