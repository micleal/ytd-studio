import { FolderOpen, Plus, Trash2 } from "lucide-react";

import { Button } from "@ytd/ui/components/button";
import { Input } from "@ytd/ui/components/input";
import { Label } from "@ytd/ui/components/label";

export interface DomainFolderEntry {
  domain: string;
  folder: string;
}

interface DownloadsSettingsProps {
  outputDir: string;
  onOutputDirChange: (dir: string) => void;
  domainFolders: DomainFolderEntry[];
  onDomainFoldersChange: (
    updater: (current: DomainFolderEntry[]) => DomainFolderEntry[],
  ) => void;
}

export function DownloadsSettings({
  outputDir,
  onOutputDirChange,
  domainFolders,
  onDomainFoldersChange,
}: DownloadsSettingsProps) {
  const handleBrowse = async () => {
    const dir = await window.api.selectDirectory(outputDir);
    if (dir) onOutputDirChange(dir);
  };

  const handleBrowseDomainFolder = async (index: number) => {
    const defaultPath = domainFolders.find((_, i) => i === index)?.folder;
    const folder = await window.api.selectDirectory(defaultPath);
    if (folder) {
      onDomainFoldersChange((current) =>
        current.map((entry, i) => (i === index ? { ...entry, folder } : entry)),
      );
    }
  };

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="output-dir">Default Download Folder</Label>
        <div className="flex gap-2">
          <Input
            id="output-dir"
            value={outputDir}
            onChange={(e) => onOutputDirChange(e.target.value)}
            placeholder="C:\Users\...\Downloads"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleBrowse}
          >
            <FolderOpen className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Domain Download Folders</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              onDomainFoldersChange((current) => [
                ...current,
                { domain: "", folder: "" },
              ])
            }
          >
            <Plus className="mr-1 h-4 w-4" /> Add Domain
          </Button>
        </div>
        <p className="text-muted-foreground text-[11px]">
          Choose a folder for any domain. Downloads from domains without a rule
          use the default download folder.
        </p>
        {domainFolders.map((entry, index) => (
          <div key={index} className="space-y-2 rounded-lg border p-3">
            <div className="flex gap-2">
              <Input
                aria-label="Domain"
                value={entry.domain}
                onChange={(event) =>
                  onDomainFoldersChange((current) =>
                    current.map((item, i) =>
                      i === index
                        ? { ...item, domain: event.target.value }
                        : item,
                    ),
                  )
                }
                placeholder="youtube.com"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove domain folder"
                onClick={() =>
                  onDomainFoldersChange((current) =>
                    current.filter((_, i) => i !== index),
                  )
                }
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex gap-2">
              <Input
                aria-label="Download folder"
                value={entry.folder}
                onChange={(event) =>
                  onDomainFoldersChange((current) =>
                    current.map((item, i) =>
                      i === index
                        ? { ...item, folder: event.target.value }
                        : item,
                    ),
                  )
                }
                placeholder="Choose a folder"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Choose folder"
                onClick={() => void handleBrowseDomainFolder(index)}
              >
                <FolderOpen className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
