import logo from "../../../../resources/icon.png";
import { Check } from "lucide-react";
import { Badge } from "@ytd/ui/components/badge";
import { cn } from "@ytd/ui/lib/utils";

export type InstallerStep =
  | "welcome"
  | "options"
  | "confirm-close"
  | "installing"
  | "complete"
  | "error";

const STEPS: ReadonlyArray<{ id: InstallerStep; label: string }> = [
  { id: "welcome", label: "Welcome" },
  { id: "options", label: "Options" },
  { id: "installing", label: "Install" },
  { id: "complete", label: "Finish" },
];

const STEP_ORDER: Record<InstallerStep, number> = {
  welcome: 0,
  options: 1,
  "confirm-close": 1,
  installing: 2,
  error: 2,
  complete: 3,
};

interface InstallerSidebarProps {
  productName: string;
  version: string;
  currentStep: InstallerStep;
}

export function InstallerSidebar({
  productName,
  version,
  currentStep,
}: InstallerSidebarProps) {
  const activeIndex = STEP_ORDER[currentStep];

  return (
    <aside className="flex w-52 shrink-0 flex-col justify-between border-r border-border/60 bg-muted/30 p-5">
      <div className="space-y-4">
        <div className="flex size-14 items-center justify-center rounded-2xl border border-border/80 bg-background shadow-sm">
          <img src={logo} alt={productName} className="size-9 object-contain" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {productName}
          </h2>
          <Badge variant="secondary" className="font-mono text-[11px]">
            v{version}
          </Badge>
        </div>
      </div>

      <nav aria-label="Installation steps" className="space-y-2.5">
        {STEPS.map((step, index) => {
          const isCompleted = index < activeIndex || currentStep === "complete";
          const isActive = index === activeIndex && currentStep !== "complete";

          return (
            <div key={step.id} className="flex items-center gap-2.5">
              <div
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold transition-colors",
                  isCompleted &&
                    "border-primary bg-primary text-primary-foreground",
                  isActive &&
                    "border-primary bg-primary/15 text-primary",
                  !isCompleted &&
                    !isActive &&
                    "border-border text-muted-foreground",
                )}
              >
                {isCompleted ? <Check className="size-3" /> : index + 1}
              </div>
              <span
                className={cn(
                  "text-xs transition-colors",
                  isActive && "font-medium text-foreground",
                  isCompleted && "text-muted-foreground",
                  !isCompleted && !isActive && "text-muted-foreground/60",
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
