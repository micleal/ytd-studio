import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@ytd/ui/components/code-block";
import { ScrollArea } from "@ytd/ui/components/scroll-area";

interface DownloadLogItem {
  title: string;
  logs: readonly string[];
}

interface DownloadLogTerminalProps {
  items: readonly DownloadLogItem[];
}

export function DownloadLogTerminal({ items }: DownloadLogTerminalProps) {
  const copiedText = items
    .map((item, index) =>
      [
        `[${String(index + 1).padStart(2, "0")}] ${item.title}`,
        ...item.logs,
      ].join("\n"),
    )
    .join("\n\n");

  return (
    <CodeBlock
      className="border-zinc-800/80 bg-[#0b0b0b] text-zinc-300 shadow-inner"
      size="sm"
    >
      <CodeBlockHeader className="h-9 border-b border-zinc-800/80 bg-[#141414] p-3">
        <CodeBlockTitle className="ml-1 text-[10px] tracking-wide text-zinc-400 uppercase">
          Download output
        </CodeBlockTitle>
        <CodeBlockActions className="opacity-100">
          <CodeBlockCopyButton
            value={copiedText}
            size="icon-xs"
            className="text-zinc-400 hover:text-zinc-100"
            title="Copy logs"
          />
        </CodeBlockActions>
      </CodeBlockHeader>
      <ScrollArea className="max-h-56">
        <div
          className="space-y-3 p-3 text-[11px] leading-relaxed text-zinc-300"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          {items.map((item, index) => (
            <section
              key={`${index}-${item.title}`}
              style={{ fontFamily: "var(--font-mono)" }}
            >
              <div className="mb-1.5 border-b border-zinc-800/80 pb-1 text-[10px] font-medium tracking-wide text-zinc-200 uppercase">
                <span className="mr-2 text-zinc-500">
                  [{String(index + 1).padStart(2, "0")}]
                </span>
                {item.title}
              </div>
              {item.logs.length === 0 ? (
                <div className="text-zinc-500 italic">Waiting for output…</div>
              ) : (
                <CodeBlockContent
                  className="overflow-visible border-0 bg-transparent p-0 text-[11px] leading-relaxed text-zinc-300"
                  style={{ fontFamily: "var(--font-mono)" }}
                  wrap
                >
                  {item.logs.map((line, lineIndex) => (
                    <span key={lineIndex} className="block break-all">
                      <span className="mr-2 text-emerald-400/80 select-none">
                        ›
                      </span>
                      {line}
                    </span>
                  ))}
                </CodeBlockContent>
              )}
            </section>
          ))}
        </div>
      </ScrollArea>
    </CodeBlock>
  );
}
