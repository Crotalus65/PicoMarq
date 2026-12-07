import { useEffect, type RefObject } from "react";
import { Input, IconButton } from "../ui";
import {
  ArrowUpIcon,
  ArrowDownIcon,
  XIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from "../icons";
import { mod } from "../../lib/platform";
import { cn } from "../../lib/utils";

interface SearchToolbarProps {
  query: string;
  onChange: (query: string) => void;
  onNext: () => void;
  onPrevious: () => void;
  onClose: () => void;
  currentMatch: number;
  totalMatches: number;
  /** There are more matches than Find lists: the count is shown with a plus sign. */
  moreMatches?: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  /** Capital and small letters must be as typed. */
  matchCase: boolean;
  onMatchCase: (value: boolean) => void;
  /** The match must not be part of a longer word. */
  wholeWord: boolean;
  onWholeWord: (value: boolean) => void;
  // Replace functionality props
  replaceQuery: string;
  onReplaceChange: (value: string) => void;
  onReplace: () => void;
  onReplaceAll: () => void;
  isReplaceOpen: boolean;
  onToggleReplace: () => void;
}

// A choice that is on or off, named in words.
function Option({ label, title, pressed, onChange }: { label: string; title: string; pressed: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={pressed}
      tabIndex={-1}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onChange(!pressed)}
      className={cn(
        "h-7 px-2 shrink-0 rounded-md border text-xs whitespace-nowrap transition-colors cursor-pointer",
        pressed ? "border-accent bg-accent/15 text-text" : "border-border text-text-muted hover:bg-bg-muted hover:text-text",
      )}
    >
      {label}
    </button>
  );
}

// A command named in words (Replace, Replace All).
function Command({ label, title, disabled, onClick }: { label: string; title: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      tabIndex={-1}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="h-7 px-2.5 shrink-0 rounded-md border border-border text-xs whitespace-nowrap text-text hover:bg-bg-muted transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
    >
      {label}
    </button>
  );
}

/**
 * Find and Replace: a strip of its own between the toolbar and the text.
 * (Through 1.6.1 it lay over the top right corner of the text, where it
 * covered whatever it had just found there.)
 */
export function SearchToolbar({
  query,
  onChange,
  onNext,
  onPrevious,
  onClose,
  currentMatch,
  totalMatches,
  moreMatches = false,
  inputRef,
  matchCase,
  onMatchCase,
  wholeWord,
  onWholeWord,
  replaceQuery,
  onReplaceChange,
  onReplace,
  onReplaceAll,
  isReplaceOpen,
  onToggleReplace,
}: SearchToolbarProps) {
  // Auto-focus input on mount
  useEffect(() => {
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [inputRef]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (e.shiftKey) {
        onPrevious();
      } else {
        onNext();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "Tab") {
      // Allow tab navigation within toolbar
      e.stopPropagation();
    }
  };

  const handleReplaceKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (e.metaKey || e.ctrlKey) {
        onReplaceAll();
      } else {
        onReplace();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === "Tab") {
      e.stopPropagation();
    }
  };

  return (
    <div role="search" aria-label="Find and Replace" className="shrink-0 flex flex-col gap-1.5 border-b border-border bg-bg px-3 py-1.5 text-text search-toolbar-container">
      {/* First Row: Find */}
      <div className="flex items-center gap-1.5">
        <IconButton
          onClick={onToggleReplace}
          title={isReplaceOpen ? "Hide Replace" : "Show Replace"}
          className="shrink-0"
        >
          {isReplaceOpen ? (
            <ChevronDownIcon className="w-4 h-4 stroke-[1.8]" />
          ) : (
            <ChevronRightIcon className="w-4 h-4 stroke-[1.8]" />
          )}
        </IconButton>

        <Input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Find…"
          aria-label="Find"
          className="w-72 min-w-32 shrink h-8 text-sm"
          onKeyDown={handleKeyDown}
        />

        <span data-find-count className="text-xs text-text-muted whitespace-nowrap px-1 min-w-10 text-right tabular-nums">
          {totalMatches > 0 ? `${currentMatch}/${totalMatches}${moreMatches ? "+" : ""}` : "0/0"}
        </span>

        <div className="flex items-center gap-px shrink-0">
          <IconButton
            onClick={onPrevious}
            disabled={totalMatches === 0}
            title="Previous match (Shift+Enter)"
          >
            <ArrowUpIcon className="w-4.5 h-4.5 stroke-[1.5]" />
          </IconButton>

          <IconButton
            onClick={onNext}
            disabled={totalMatches === 0}
            title="Next match (Enter)"
          >
            <ArrowDownIcon className="w-4.5 h-4.5 stroke-[1.5]" />
          </IconButton>
        </div>

        <Option label="Match case" title="Find capital and small letters only as typed" pressed={matchCase} onChange={onMatchCase} />
        <Option label="Whole word" title="Leave out matches that are part of a longer word" pressed={wholeWord} onChange={onWholeWord} />

        <div className="flex-1 min-w-0" />
        <IconButton onClick={onClose} title="Close (Esc)" className="shrink-0">
          <XIcon className="w-4.5 h-4.5 stroke-[1.5]" />
        </IconButton>
      </div>

      {/* Second Row: Replace */}
      {isReplaceOpen && (
        <div className="flex items-center gap-1.5 pl-8.5">
          <Input
            type="text"
            value={replaceQuery}
            onChange={(e) => onReplaceChange(e.target.value)}
            placeholder="Replace with…"
            aria-label="Replace with"
            className="w-72 min-w-32 shrink h-8 text-sm"
            onKeyDown={handleReplaceKeyDown}
          />
          <Command label="Replace" title="Replace this match (Enter)" disabled={totalMatches === 0} onClick={onReplace} />
          <Command label="Replace All" title={`Replace every match (${mod}+Enter)`} disabled={totalMatches === 0} onClick={onReplaceAll} />
        </div>
      )}
    </div>
  );
}
