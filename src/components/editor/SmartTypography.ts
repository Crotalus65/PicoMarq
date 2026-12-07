import { Extension, InputRule } from "@tiptap/core";
import { ELIDED_WORDS, quoteState } from "../../lib/smart-typography";

/**
 * As-you-type smart typography for the formatted view: curly quotes, em
 * dashes and ellipses. Each rule is undone by Backspace like any TipTap
 * input rule, and rules never fire inside code blocks or inline code (TipTap
 * skips those) or inside an unfinished $$ formula.
 *
 * The rules consult `enabled()` on every keystroke so the Settings toggle
 * takes effect immediately without recreating the editor.
 */
export interface SmartTypographyOptions {
  enabled: () => boolean;
}

function replacementRule(find: RegExp, replace: string, enabled: () => boolean): InputRule {
  return new InputRule({
    find,
    handler: ({ state, range, match }) => {
      if (!enabled()) return null;
      // Leave an unfinished $$ formula alone; a single $ is just a dollar sign.
      const $end = state.doc.resolve(range.to);
      const beforeCursor = $end.parent.textBetween(0, $end.parentOffset, undefined, " ");
      if ((beforeCursor.match(/\$\$/g) || []).length % 2 === 1) return null;
      // Same replacement logic as TipTap's textInputRule: when the pattern has
      // a capture group, only that group is replaced.
      let insert = replace;
      let start = range.from;
      const end = range.to;
      if (match[1]) {
        const offset = match[0].lastIndexOf(match[1]);
        insert += match[0].slice(offset + match[1].length);
        start += offset;
        const cutOff = start - end;
        if (cutOff > 0) {
          insert = match[0].slice(offset - cutOff, offset) + insert;
          start = end;
        }
      }
      state.tr.insertText(insert, start, end);
    },
  });
}

// The text of the paragraph ahead of a position, or null inside an
// unfinished $$ formula, which is left alone.
function proseBefore(state: Parameters<InputRule["handler"]>[0]["state"], position: number): string | null {
  const $end = state.doc.resolve(position);
  const before = $end.parent.textBetween(0, $end.parentOffset, undefined, " ");
  return (before.match(/\$\$/g) || []).length % 2 === 1 ? null : before;
}

export const SmartTypography = Extension.create<SmartTypographyOptions>({
  name: "smartTypography",
  // TipTap runs input rules from the highest-priority extension down, so a
  // low priority lets StarterKit's rules (e.g. "---" → horizontal rule, which
  // already understands the em dash) take precedence over these.
  priority: 50,

  addOptions() {
    return { enabled: () => true };
  },

  addInputRules() {
    const enabled = () => this.options.enabled();
    const opening = "[\\s([{<\\u2018\\u201C'\"\\u2014\\u2013\\u00A0]";
    const elided = ELIDED_WORDS.join("|");
    return [
      // A quote right after a dash closes when a quotation is open (“I
      // thought—”) and opens otherwise, which the rules below see to.
      new InputRule({
        find: /[—–](["'])$/,
        handler: ({ state, range, match }) => {
          if (!enabled()) return null;
          const before = proseBefore(state, range.to);
          if (before === null) return null;
          const open = quoteState(before);
          if (match[1] === '"' ? !open.double : !open.single) return null;
          state.tr.insertText(match[1] === '"' ? "”" : "’", range.from + 1, range.to);
        },
      }),
      // rock ’n’ roll: the quote before the n was an apostrophe as well.
      new InputRule({
        find: /‘(n)'$/i,
        handler: ({ state, range, match }) => {
          if (!enabled() || proseBefore(state, range.to) === null) return null;
          state.tr.insertText(`’${match[1]}’`, range.from, range.to);
        },
      }),
      replacementRule(new RegExp(`(?:^|${opening})(")$`), "“", enabled),
      replacementRule(/"$/, "”", enabled),
      replacementRule(new RegExp(`(?:^|${opening})(')$`), "‘", enabled),
      replacementRule(/'$/, "’", enabled),
      // What follows shows that an opening quote was an apostrophe: after a
      // two-digit year (the ’90s; a longer number, as in ‘1984’, keeps its
      // quote) and before a word whose front was left off (’tis, get ’em).
      // Backspace right afterward gives the opening quote back.
      replacementRule(/(‘)\d\d[^\d'’"]$/, "’", enabled),
      replacementRule(new RegExp(`(‘)(?:(?:${elided})[^\\p{L}\\p{N}'’"]|n\\s)$`, "iu"), "’", enabled),
      // A dash between two numbers is the shorter one: 12--15 gives 12–15.
      replacementRule(/\d(—)\d$/, "–", enabled),
      // A third hyphen gives the two back, so "---" still makes a horizontal
      // rule; only a pair of hyphens not preceded by another becomes a dash.
      replacementRule(/—-$/, "---", enabled),
      replacementRule(/(?:^|[^-])(--)$/, "—", enabled),
      replacementRule(/\.\.\.$/, "…", enabled),
    ];
  },
});
