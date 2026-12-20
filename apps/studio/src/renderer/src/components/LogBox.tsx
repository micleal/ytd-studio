import { ScrollArea } from "@ytd/ui/components/scroll-area";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockContent,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@ytd/ui/components/code-block";

interface DownloadLogItem {
  title: string;
  logs: readonly string[];
}

interface LogsProps {
  items: readonly DownloadLogItem[];
}

export function LogBox({ items }: LogsProps) {
  const copiedText = items
    .map((item, index) =>
      [`[${String(index + 1).padStart(2, "0")}] ${item.title}`, ...item.logs].join("\n"),
    )
    .join("\n\n");

  return (
    <CodeBlock className="border-slate-800 bg-[#10141b] text-slate-300 shadow-inner" size="sm">
      <CodeBlockHeader className="h-8 border-b border-white/10 bg-white/[0.03] px-3 py-0">
        <span className="h-2 w-2 rounded-full bg-red-400/80" />
        <span className="h-2 w-2 rounded-full bg-amber-300/80" />
        <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
        <CodeBlockTitle className="ml-1 text-[10px] uppercase tracking-wide text-slate-400">
          Download output
        </CodeBlockTitle>
        <CodeBlockActions className="opacity-100">
          <CodeBlockCopyButton
            value={copiedText}
            size="icon-xs"
            className="text-slate-400 hover:text-slate-100"
            title="Copy logs"
          />
        </CodeBlockActions>
      </CodeBlockHeader>
      <ScrollArea className="max-h-56">
        <div className="space-y-3 p-3 font-mono text-[11px] leading-relaxed">
          {items.map((item, index) => (
            <section key={`${index}-${item.title}`}>
              <div className="mb-1.5 border-b border-white/10 pb-1 text-[10px] font-medium uppercase tracking-wide text-sky-300">
                <span className="mr-2 text-slate-500">[{String(index + 1).padStart(2, "0")}]</span>
                {item.title}
              </div>
              {item.logs.length === 0 ? (
                <div className="italic text-slate-500">Waiting for output…</div>
              ) : (
                <CodeBlockContent
                  className="overflow-visible border-0 p-0 text-[11px] leading-relaxed text-slate-300"
                  wrap
                >
                  {item.logs.map((line, lineIndex) => (
                    <span key={lineIndex} className="block break-all">
                      <span className="mr-2 select-none text-emerald-400/80">›</span>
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
