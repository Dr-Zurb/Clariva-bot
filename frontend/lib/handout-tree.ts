/** The handout library as folders: what is where, finding things, and the trash. */

import type {
  DoctorHandout,
  HandoutFolder,
  HandoutLibrary,
  HandoutSelection,
} from "@/types/handout";

export const HANDOUT_ROOT_NAME = "Handouts";

/** How many guides given before come first in the visit's search box. */
const OFTEN_FIRST = 6;

export type HandoutSort = "name" | "date" | "given";

/** One line in the browser. */
export type HandoutEntry =
  | { type: "folder"; key: string; folder: HandoutFolder }
  | { type: "handout"; key: string; handout: DoctorHandout };

export interface HandoutTree {
  /** The folder, or null at the top level or when it is gone. */
  folder: (id: string | null) => HandoutFolder | null;
  foldersIn: (parentId: string | null) => HandoutFolder[];
  handoutsIn: (folderId: string | null) => DoctorHandout[];
  /** From the top level down to the folder itself. */
  path: (folderId: string | null) => HandoutFolder[];
  /** Guides in the folder and in every folder inside it. */
  countInside: (folderId: string) => number;
  handouts: readonly DoctorHandout[];
  folders: readonly HandoutFolder[];
}

const compareNames = (a: string, b: string): number =>
  a.localeCompare(b, "en", { numeric: true, sensitivity: "base" });

export const isSameName = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

function groupBy<T>(items: readonly T[], keyOf: (item: T) => string | null): Map<string | null, T[]> {
  const groups = new Map<string | null, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

/**
 * Only what is in use. A guide whose folder is in the trash shows at the top
 * level, so nothing in use can be out of reach.
 */
export function buildHandoutTree(library: HandoutLibrary | undefined): HandoutTree {
  const folders = (library?.folders ?? [])
    .filter((folder) => !folder.removedAt)
    .sort((a, b) => compareNames(a.name, b.name));
  const handouts = (library?.handouts ?? []).filter((handout) => !handout.removedAt);
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const place = (id: string | null): string | null => (id !== null && byId.has(id) ? id : null);
  const subfolders = groupBy(folders, (folder) => place(folder.parentId));
  const files = groupBy(handouts, (handout) => place(handout.folderId));

  const path = (folderId: string | null): HandoutFolder[] => {
    const found: HandoutFolder[] = [];
    for (let id = place(folderId); id !== null; ) {
      const folder: HandoutFolder = byId.get(id)!;
      if (found.includes(folder)) break;
      found.unshift(folder);
      id = place(folder.parentId);
    }
    return found;
  };
  const countInside = (folderId: string): number =>
    (files.get(folderId)?.length ?? 0) +
    (subfolders.get(folderId) ?? []).reduce((sum, folder) => sum + countInside(folder.id), 0);

  return {
    folder: (id) => (id === null ? null : (byId.get(id) ?? null)),
    foldersIn: (parentId) => subfolders.get(parentId) ?? [],
    handoutsIn: (folderId) => files.get(folderId) ?? [],
    path,
    countInside,
    handouts,
    folders,
  };
}

/** "Knee pain › Exercises". The name of the top level for a guide outside folders. */
export function pathText(tree: HandoutTree, folderId: string | null): string {
  const names = tree.path(folderId).map((folder) => folder.name);
  return names.length > 0 ? names.join(" › ") : HANDOUT_ROOT_NAME;
}

export function sortHandouts(
  handouts: readonly DoctorHandout[],
  sort: HandoutSort,
): DoctorHandout[] {
  return [...handouts].sort((a, b) => {
    if (sort === "date" && a.versionAddedAt !== b.versionAddedAt) {
      return a.versionAddedAt < b.versionAddedAt ? 1 : -1;
    }
    if (sort === "given" && a.useCount !== b.useCount) return b.useCount - a.useCount;
    return compareNames(a.title, b.title);
  });
}

export const folderEntry = (folder: HandoutFolder): HandoutEntry => ({
  type: "folder",
  key: `folder-${folder.id}`,
  folder,
});
export const handoutEntry = (handout: DoctorHandout): HandoutEntry => ({
  type: "handout",
  key: `handout-${handout.id}`,
  handout,
});
export const entryName = (entry: HandoutEntry): string =>
  entry.type === "folder" ? entry.folder.name : entry.handout.title;

/** What is in one folder: folders by name, then guides. */
export function entriesIn(
  tree: HandoutTree,
  folderId: string | null,
  sort: HandoutSort,
): HandoutEntry[] {
  return [
    ...tree.foldersIn(folderId).map(folderEntry),
    ...sortHandouts(tree.handoutsIn(folderId), sort).map(handoutEntry),
  ];
}

/**
 * Looks in every folder. Each word has to be in the name or in the folders it is
 * in, so "knee hindi" finds "Exercises" kept in Knee pain › Hindi. A folder is
 * found by its own name.
 */
export function searchEntries(tree: HandoutTree, search: string, sort: HandoutSort): HandoutEntry[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const hasAll = (text: string) => words.every((word) => text.toLowerCase().includes(word));
  return [
    ...tree.folders.filter((folder) => hasAll(folder.name)).map(folderEntry),
    ...sortHandouts(
      tree.handouts.filter((handout) =>
        hasAll(
          [...tree.path(handout.folderId).map((folder) => folder.name), handout.title].join(" "),
        ),
      ),
      sort,
    ).map(handoutEntry),
  ];
}

/** Last given first, then given most often, without repeats. */
export function oftenGiven(tree: HandoutTree, limit: number): DoctorHandout[] {
  const used = tree.handouts.filter((handout) => handout.lastUsedAt);
  const recent = [...used].sort((a, b) => (a.lastUsedAt! < b.lastUsedAt! ? 1 : -1));
  const most = sortHandouts(used, "given");
  const half = Math.ceil(limit / 2);
  return Array.from(new Set([...recent.slice(0, half), ...most, ...recent])).slice(0, limit);
}

/**
 * Guides for the search box in a visit. A name that fits comes before a folder that
 * fits, so typing "diet" gives "Diet" and not "Diabetic diet". Without text it is
 * the ones given before, then the rest by name.
 */
export function quickMatches(tree: HandoutTree, search: string): DoctorHandout[] {
  const typed = search.trim().toLowerCase();
  if (!typed) {
    const often = oftenGiven(tree, OFTEN_FIRST);
    return [
      ...often,
      ...sortHandouts(tree.handouts, "name").filter((handout) => !often.includes(handout)),
    ];
  }
  const rank = ({ title }: DoctorHandout): number => {
    const name = title.toLowerCase();
    if (name === typed) return 0;
    if (name.startsWith(typed)) return 1;
    return typed.split(/\s+/).every((word) => name.includes(word)) ? 2 : 3;
  };
  return searchEntries(tree, search, "given")
    .flatMap((entry) => (entry.type === "handout" ? [entry.handout] : []))
    .sort((a, b) => rank(a) - rank(b));
}

export function toSelection(entries: readonly HandoutEntry[]): HandoutSelection {
  return {
    handoutIds: entries.flatMap((entry) => (entry.type === "handout" ? [entry.handout.id] : [])),
    folderIds: entries.flatMap((entry) => (entry.type === "folder" ? [entry.folder.id] : [])),
  };
}

/** False when the folder is one of those being moved, or is inside one of them. */
export function canMoveTo(
  tree: HandoutTree,
  chosen: HandoutSelection,
  toFolderId: string | null,
): boolean {
  return !tree.path(toFolderId).some((folder) => chosen.folderIds.includes(folder.id));
}

/** Every folder with how deep it is, in the order a person reads them. */
export function folderList(
  tree: HandoutTree,
  parentId: string | null = null,
  depth = 0,
): Array<{ folder: HandoutFolder; depth: number }> {
  return tree
    .foldersIn(parentId)
    .flatMap((folder) => [{ folder, depth }, ...folderList(tree, folder.id, depth + 1)]);
}

export interface TrashEntry {
  entry: HandoutEntry;
  removedAt: string;
  /** Guides that went to the trash with this folder. 1 for a guide. */
  handouts: DoctorHandout[];
}

/** One line for each thing thrown away. What went with a folder stays inside its line. */
export function trashEntries(library: HandoutLibrary | undefined): TrashEntry[] {
  const folders = (library?.folders ?? []).filter((folder) => folder.removedAt);
  const handouts = (library?.handouts ?? []).filter((handout) => handout.removedAt);
  const byId = new Map(folders.map((folder) => [folder.id, folder]));

  /** The outermost folder that went at the same time, or null. */
  const wentWith = (parentId: string | null, removedAt: string | null): HandoutFolder | null => {
    let top: HandoutFolder | null = null;
    const seen = new Set<string>();
    for (let id = parentId; id !== null && !seen.has(id); ) {
      seen.add(id);
      const folder = byId.get(id);
      if (!folder || folder.removedAt !== removedAt) break;
      top = folder;
      id = folder.parentId;
    }
    return top;
  };

  const insideOf = groupBy(
    handouts,
    (handout) => wentWith(handout.folderId, handout.removedAt)?.id ?? null,
  );
  const tops = folders.filter((folder) => !wentWith(folder.parentId, folder.removedAt));
  return [
    ...tops.map((folder) => ({
      entry: folderEntry(folder),
      removedAt: folder.removedAt!,
      handouts: insideOf.get(folder.id) ?? [],
    })),
    ...(insideOf.get(null) ?? []).map((handout) => ({
      entry: handoutEntry(handout),
      removedAt: handout.removedAt!,
      handouts: [handout],
    })),
  ].sort((a, b) => (a.removedAt < b.removedAt ? 1 : -1));
}
