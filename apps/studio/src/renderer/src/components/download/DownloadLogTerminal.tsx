import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { EditorContent, Extension, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from "@ytd/ui/components/code-block";
import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { useEffect, useMemo } from "react";

interface DownloadLogItem {
  title: string;
  logs: readonly string[];
}

interface DownloadLogTerminalProps {
  items: readonly DownloadLogItem[];
}

interface TokenRule {
  pattern: RegExp;
  className: string;
  isUrl?: boolean;
}

const LOG_TOKEN_RULES: readonly TokenRule[] = [
  {
    pattern: /https?:\/\/[^\s<>"')\]]+/g,
    className:
      "cursor-pointer text-sky-400 underline decoration-sky-400/50 underline-offset-2 hover:text-sky-300",
    isUrl: true,
  },
  {
    pattern:
      /\b(?:ERROR:|Error:|FAILED\b|HTTP Error \d+|timed out\b|unavailable\b|Permission denied\b)/g,
    className: "font-medium text-rose-400",
  },
  {
    pattern: /\b(?:WARNING:|Warning:|WARN\b|Retrying\b|Skipping\b)/g,
    className: "font-medium text-amber-400",
  },
  {
    pattern:
      /(?:has already been downloaded|100(?:\.0)?%|Merging formats into|Deleting original file|\bSUCCESS\b|\bcompleted\b|\bfinished\b)/gi,
    className: "text-emerald-400",
  },
  {
    pattern: /^\[[A-Za-z0-9_+.-]+\]/g,
    className: "text-indigo-300/90",
  },
  {
    pattern:
      /\b\d+(?:\.\d+)?(?:%|(?:KiB|MiB|GiB|KB|MB|GB)(?:\/s)?)\b|\bETA\s+\d{1,2}:\d{2}(?::\d{2})?\b/g,
    className: "text-cyan-300/90",
  },
  {
    pattern: /(?<=Destination:\s).+|(?<=into\s")[^"]+(?=")/g,
    className: "text-zinc-100 underline decoration-zinc-600/60 underline-offset-2",
  },
];

const ERROR_LINE_PATTERN =
  /\b(?:ERROR:|Error:|FAILED\b|Exception:|HTTP Error \d+|timed out\b)/;
const WARNING_LINE_PATTERN = /\b(?:WARNING:|Warning:|WARN\b)/;
const SUCCESS_LINE_PATTERN =
  /(?:has already been downloaded|100(?:\.0)?%|Merging formats into|Deleting original file|\bSUCCESS\b)/i;

function buildDecorations(doc: Parameters<typeof DecorationSet.create>[0]) {
  const decorations: Decoration[] = [];

  doc.descendants((node, pos) => {
    if (!node.isTextblock) return;

    const text = node.textContent;
    if (!text) return;

    const from = pos;
    const to = pos + node.nodeSize;

    if (node.type.name === "heading") {
      decorations.push(
        Decoration.node(from, to, {
          class:
            "mt-2 mb-1.5 border-b border-zinc-800/80 pb-1 text-[10px] font-medium tracking-wide text-zinc-200 uppercase first:mt-0",
        }),
      );
      return;
    }

    if (text === "Waiting for output…") {
      decorations.push(
        Decoration.node(from, to, {
          class: "text-zinc-500 italic",
        }),
      );
      return;
    }

    if (ERROR_LINE_PATTERN.test(text)) {
      decorations.push(
        Decoration.node(from, to, {
          class: "block break-all rounded-xs bg-rose-500/10 px-1 -mx-1 text-rose-200",
        }),
      );
    } else if (WARNING_LINE_PATTERN.test(text)) {
      decorations.push(
        Decoration.node(from, to, {
          class: "block break-all rounded-xs bg-amber-500/10 px-1 -mx-1 text-amber-100",
        }),
      );
    } else if (SUCCESS_LINE_PATTERN.test(text)) {
      decorations.push(
        Decoration.node(from, to, {
          class: "block break-all text-emerald-200/90",
        }),
      );
    } else {
      decorations.push(
        Decoration.node(from, to, {
          class: "block break-all",
        }),
      );
    }

    const occupied: Array<[number, number]> = [];
    const contentStart = pos + 1;

    for (const rule of LOG_TOKEN_RULES) {
      const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        const start = match.index;
        const end = start + match[0].length;
        if (end <= start) {
          regex.lastIndex += 1;
          continue;
        }
        const overlaps = occupied.some(([a, b]) => start < b && end > a);
        if (overlaps) continue;

        occupied.push([start, end]);
        const attrs: Record<string, string> = { class: rule.className };
        if (rule.isUrl) {
          attrs["data-log-url"] = match[0];
          attrs.role = "link";
          attrs.title = match[0];
        }
        decorations.push(
          Decoration.inline(contentStart + start, contentStart + end, attrs),
        );
      }
    }
  });

  return DecorationSet.create(doc, decorations);
}

const logDiscoveryKey = new PluginKey("logDiscovery");

const LogDiscoveryExtension = Extension.create({
  name: "logDiscovery",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: logDiscoveryKey,
        state: {
          init: (_, { doc }) => buildDecorations(doc),
          apply: (tr, old) =>
            tr.docChanged ? buildDecorations(tr.doc) : old.map(tr.mapping, tr.doc),
        },
        props: {
          decorations(state) {
            return logDiscoveryKey.getState(state);
          },
          handleClick(_, __, event) {
            const target = event.target;
            if (!(target instanceof HTMLElement)) return false;
            const url = target.dataset.logUrl;
            if (!url) return false;
            window.open(url, "_blank", "noopener,noreferrer");
            return true;
          },
        },
      }),
    ];
  },
});

function buildLogDoc(items: readonly DownloadLogItem[]) {
  const content: Array<Record<string, unknown>> = [];

  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (!item) continue;
    content.push({
      type: "heading",
      attrs: { level: 3 },
      content: [
        {
          type: "text",
          text: `[${String(index + 1).padStart(2, "0")}] ${item.title}`,
        },
      ],
    });

    if (item.logs.length === 0) {
      content.push({
        type: "paragraph",
        content: [{ type: "text", text: "Waiting for output…" }],
      });
      continue;
    }

    for (const line of item.logs) {
      content.push({
        type: "paragraph",
        content: line ? [{ type: "text", text: line }] : undefined,
      });
    }
  }

  return { type: "doc", content };
}

export function DownloadLogTerminal({ items }: DownloadLogTerminalProps) {
  const copiedText = useMemo(
    () =>
      items
        .map((item, index) =>
          [
            `[${String(index + 1).padStart(2, "0")}] ${item.title}`,
            ...item.logs,
          ].join("\n"),
        )
        .join("\n\n"),
    [items],
  );

  const doc = useMemo(() => buildLogDoc(items), [items]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        blockquote: false,
        bold: false,
        bulletList: false,
        code: false,
        codeBlock: false,
        dropcursor: false,
        gapcursor: false,
        hardBreak: false,
        horizontalRule: false,
        italic: false,
        link: false,
        listItem: false,
        orderedList: false,
        strike: false,
        underline: false,
        undoRedo: false,
      }),
      LogDiscoveryExtension,
    ],
    content: doc,
    editable: false,
    editorProps: {
      attributes: {
        class:
          "p-3 text-[11px] leading-relaxed text-zinc-300 outline-none select-text",
        style: "font-family: var(--font-mono)",
      },
    },
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.commands.setContent(doc, { emitUpdate: false });
  }, [editor, doc]);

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
        <EditorContent editor={editor} />
      </ScrollArea>
    </CodeBlock>
  );
}
