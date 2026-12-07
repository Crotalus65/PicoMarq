import { IconButton } from "../ui";
import { XIcon } from "../icons";
import { cn } from "../../lib/utils";
import { mod, shift, shortcut } from "../../lib/platform";
import type { OutlineEntry } from "../../lib/outline";

/**
 * The outline: the document's headings in a strip beside the text. A click
 * goes to the heading; the one the caret is under is marked.
 */
export function Outline({ entries, current, onGo, onClose }: {
  entries: OutlineEntry[];
  /** The heading the caret is under, or -1. */
  current: number;
  onGo: (index: number) => void;
  onClose: () => void;
}) {
  // A document that starts at Heading 2 is not set in for it.
  const top = entries.reduce((least, entry) => Math.min(least, entry.level), 6);
  return (
    <aside data-outline aria-label="Outline" className="w-52 shrink-0 border-r border-border flex flex-col min-h-0 bg-bg text-xs select-none">
      <div className="h-7 shrink-0 flex items-center justify-between pl-3 pr-1 border-b border-border text-text-muted">
        <span className="font-medium">Outline</span>
        <IconButton size="xs" title={`Hide Outline (${shortcut(mod, shift, "O")})`} onClick={onClose}>
          <XIcon className="w-3.5 h-3.5 stroke-[1.6]" />
        </IconButton>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto py-1" role="list">
        {entries.length === 0 ? (
          <p className="px-3 py-2 text-text-muted leading-relaxed">
            No headings yet. A line set as a heading (Format &gt; Heading) is listed here. Click it to go there.
          </p>
        ) : entries.map((entry, index) => (
          <button
            key={`${index}:${entry.at}`}
            type="button"
            role="listitem"
            title={entry.text}
            aria-current={index === current ? "location" : undefined}
            tabIndex={-1}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onGo(index)}
            className={cn(
              "block w-full text-left truncate py-1 pr-2 cursor-pointer hover:bg-bg-muted",
              index === current ? "bg-bg-emphasis text-text font-medium" : "text-text",
              entry.level === top && "font-medium",
            )}
            style={{ paddingLeft: 12 + (entry.level - top) * 12 }}
          >
            {entry.text || <span className="text-text-muted italic">(empty heading)</span>}
          </button>
        ))}
      </div>
    </aside>
  );
}
