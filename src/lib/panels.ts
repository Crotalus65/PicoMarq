export const panelTitles = {
  outline: 'Outline',
  control: 'Control Panel',
  source: 'Markdown Source',
  styles: 'Styles',
};
export const sectionTitles = {
  text: 'Text',
  special: 'Special formatting',
  tables: 'Tables',
  editing: 'Editing',
  file: 'File and appearance',
};
export type Side = 'left' | 'right';
export type Tab = keyof typeof panelTitles;
export type Group = keyof typeof sectionTitles;
export const groups = Object.keys(sectionTitles) as Group[];
export interface Panel { open: boolean; tab: Tab; width: number }
export interface Panels { left: Panel; right: Panel; preferred: Side }
export interface Sections { order: Group[]; closed: Group[] }
export const minimumWidth = 200;
export const edgeWidth = 12;
export const panelWidth = (width: number) => Math.max(minimumWidth, Math.min(640, Math.round(width)));
export const opposite = (side: Side) => side === 'left' ? 'right' : 'left';

export function restoreSections(saved?: Sections): Sections {
  const valid = (list?: Group[]) => Array.isArray(list) ? list.filter(id => groups.includes(id)) : [];
  return { order: [...new Set([...valid(saved?.order), ...groups])], closed: [...new Set(valid(saved?.closed))] };
}

export function restorePanels(saved?: Panels, legacyOutline = false): Panels {
  const restore = (side: Side, fallback: Tab): Panel => {
    const panel = saved?.[side];
    return {
      tab: panel && Object.prototype.hasOwnProperty.call(panelTitles, panel.tab) ? panel.tab : fallback,
      open: panel ? panel.open === true : side === 'left' && legacyOutline,
      width: panel && Number.isFinite(panel.width) ? panelWidth(panel.width) : 268,
    };
  };
  const left = restore('left', 'outline'), right = restore('right', 'control');
  if (left.tab === right.tab) right.tab = left.tab === 'control' ? 'outline' : 'control';
  return { left, right, preferred: saved?.preferred === 'right' ? 'right' : 'left' };
}

export function openTab(panels: Panels, side: Side, tab: Tab): Panels {
  const other = opposite(side);
  const next = { ...panels, preferred: side, [side]: { ...panels[side], open: true, tab } };
  if (panels[other].tab === tab) next[other] = { ...panels[other], tab: panels[side].tab };
  return next;
}

// Narrowing a window never overwrites the saved widths or closes either side.
export function fitPanels(panels: Panels, viewport: number): Record<Side, number> {
  const space = viewport - edgeWidth * 2;
  const budget = Math.max(0, Math.floor(space - Math.min(320, Math.max(128, space - minimumWidth))));
  const first = panels.preferred, second = opposite(first);
  const widths = { left: 0, right: 0 };
  if (budget < minimumWidth) return widths;
  const both = panels[first].open && panels[second].open && budget >= minimumWidth * 2;
  if (panels[first].open) widths[first] = Math.min(panels[first].width, budget - (both ? minimumWidth : 0));
  if (panels[second].open && (both || !panels[first].open)) widths[second] = Math.min(panels[second].width, budget - widths[first]);
  return widths;
}
