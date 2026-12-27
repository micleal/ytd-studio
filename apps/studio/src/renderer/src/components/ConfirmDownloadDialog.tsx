import type { FormEventHandler } from "react";

import { AlertTriangle, Download } from "lucide-react";

import { Button } from "@ytd/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@ytd/ui/components/dialog";
import { Input } from "@ytd/ui/components/input";
import { Label } from "@ytd/ui/components/label";

interface ConfirmDownloadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analyzing: boolean;
  customFileName: string;
  onCustomFileNameChange: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
}

export function ConfirmDownloadDialog({
  open,
  onOpenChange,
  analyzing,
  customFileName,
  onCustomFileNameChange,
  onSubmit,
}: ConfirmDownloadDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
            {analyzing
              ? "Metadata is still loading"
              : "Start download without metadata?"}
          </DialogTitle>
          <DialogDescription>
            {analyzing
              ? "Metadata is still being fetched for this URL. You can wait for it to finish, or start the download now."
              : "Metadata has not been fetched for this URL yet. You can cancel to analyze it first, or start the download now."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="custom-file-name">File Name (optional)</Label>
            <Input
              id="custom-file-name"
              value={customFileName}
              onChange={(event) => onCustomFileNameChange(event.target.value)}
              placeholder="Leave blank to use the video's default title"
              autoFocus
            />
            <p className="text-muted-foreground text-[11px]">
              The file extension is added automatically based on the selected
              format.
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              <Download className="mr-1.5 h-4 w-4" />
              Start Download
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
