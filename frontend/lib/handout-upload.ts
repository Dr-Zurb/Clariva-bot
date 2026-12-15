/** Files and whole folders from the doctor's computer into the handout library. */

import { createHandout, createHandoutFolder, replaceHandout } from "@/lib/api/handouts";
import { HANDOUT_NAME_MAX, handoutFileProblem, titleFromFileName } from "@/lib/handouts";
import { isSameName, type HandoutTree } from "@/lib/handout-tree";
import type { DoctorHandout } from "@/types/handout";

/** A file, and the folders it was in on the computer. */
export interface PickedFile {
  path: string[];
  file: File;
}

export interface UploadItem {
  path: string[];
  title: string;
  file: File;
  /** A guide with this name is already in the folder it goes to. */
  existing: DoctorHandout | null;
}

export interface UploadProblem {
  name: string;
  problem: string;
}

export interface UploadPlan {
  items: UploadItem[];
  problems: UploadProblem[];
}

export interface UploadResult {
  added: DoctorHandout[];
  failed: Array<{ item: UploadItem; problem: string }>;
}

const AT_ONCE = 3;

/** Some computers do not say what a file is, so its ending decides. */
const TYPE_OF_ENDING: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  mov: "video/quicktime",
};

function withType(file: File): File {
  if (file.type) return file;
  const type = TYPE_OF_ENDING[file.name.split(".").pop()?.toLowerCase() ?? ""];
  return type ? new File([file], file.name, { type, lastModified: file.lastModified }) : file;
}

/** Files that computers add to folders by themselves. */
const isSystemFile = (name: string): boolean =>
  name.startsWith(".") || /^(thumbs\.db|desktop\.ini)$/i.test(name);

/** From a file or folder chooser. A folder chooser adds the path. */
export function pickedFromChooser(files: FileList | readonly File[]): PickedFile[] {
  return Array.from(files).map((file) => ({
    path: (file.webkitRelativePath ?? "").split("/").slice(0, -1).filter(Boolean),
    file,
  }));
}

async function readEntry(entry: FileSystemEntry, path: string[]): Promise<PickedFile[]> {
  if (entry.isFile) {
    const file = await new Promise<File>((done, fail) =>
      (entry as FileSystemFileEntry).file(done, fail),
    );
    return [{ path, file }];
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const inside = [...path, entry.name];
  const found: PickedFile[] = [];
  // One call gives a part of a large folder. An empty answer is the end.
  for (;;) {
    const part = await new Promise<FileSystemEntry[]>((done, fail) =>
      reader.readEntries(done, fail),
    );
    if (part.length === 0) return found;
    for (const child of part) found.push(...(await readEntry(child, inside)));
  }
}

/** From a drop. Folders are read with everything in them. */
export async function pickedFromDrop(data: DataTransfer): Promise<PickedFile[]> {
  // The browser empties the drop after the first wait, so take everything first.
  const entries = Array.from(data.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => item.webkitGetAsEntry?.() ?? null);
  const files = Array.from(data.files ?? []);
  if (entries.length === 0 || entries.some((entry) => entry === null)) {
    return pickedFromChooser(files);
  }
  return (await Promise.all(entries.map((entry) => readEntry(entry!, [])))).flat();
}

/** The folder at this path under `from`, if every part of it is there. */
function findFolder(
  tree: HandoutTree,
  from: string | null,
  path: readonly string[],
): string | null | undefined {
  let at: string | null = from;
  for (const name of path) {
    const next = tree.foldersIn(at).find((folder) => isSameName(folder.name, name));
    if (!next) return undefined;
    at = next.id;
  }
  return at;
}

/** What can be added, what cannot, and which names are taken. Nothing is sent yet. */
export function planUpload(
  tree: HandoutTree,
  picked: readonly PickedFile[],
  toFolderId: string | null,
): UploadPlan {
  const items: UploadItem[] = [];
  const problems: UploadProblem[] = [];
  for (const { path: rawPath, file: rawFile } of picked) {
    if (isSystemFile(rawFile.name) || rawPath.some((name) => name.startsWith("."))) continue;
    const file = withType(rawFile);
    const problem = handoutFileProblem(file);
    if (problem) {
      problems.push({ name: file.name, problem });
      continue;
    }
    const path = rawPath.map((name) => name.trim().slice(0, HANDOUT_NAME_MAX).trim());
    const title = titleFromFileName(file.name) || "Handout";
    const folderId = findFolder(tree, toFolderId, path);
    const existing =
      folderId === undefined
        ? undefined
        : tree.handoutsIn(folderId).find((handout) => isSameName(handout.title, title));
    items.push({ path, title, file, existing: existing ?? null });
  }
  return { items, problems };
}

/** "Diet", then "Diet (2)". */
export function freeTitle(title: string, taken: readonly string[]): string {
  let next = title;
  for (let n = 2; taken.some((name) => isSameName(name, next)); n += 1) {
    const ending = ` (${n})`;
    next = `${title.slice(0, HANDOUT_NAME_MAX - ending.length)}${ending}`;
  }
  return next;
}

const messageOf = (error: unknown): string =>
  error instanceof Error && error.message ? error.message : "Could not be added.";

/**
 * Makes the folders that are missing, then sends the files, a few at a time. An
 * item that still has `existing` replaces that guide. One failure does not stop
 * the rest.
 */
export async function runUpload(
  token: string,
  tree: HandoutTree,
  items: readonly UploadItem[],
  toFolderId: string | null,
  onDone: (done: number) => void,
): Promise<UploadResult> {
  const result: UploadResult = { added: [], failed: [] };
  let done = 0;
  const finish = () => onDone((done += 1));

  /** One request for each folder, even when many files wait for it. */
  const folders = new Map<string, Promise<string | null>>();
  const folderFor = (path: readonly string[]): Promise<string | null> => {
    if (path.length === 0) return Promise.resolve(toFolderId);
    const key = path.map((name) => name.toLowerCase()).join("/");
    const known = folders.get(key);
    if (known) return known;
    const made = (async () => {
      const there = findFolder(tree, toFolderId, path);
      if (there !== undefined) return there;
      const parentId = await folderFor(path.slice(0, -1));
      return (await createHandoutFolder(token, path[path.length - 1]!, parentId)).id;
    })();
    folders.set(key, made);
    return made;
  };

  const queue = [...items];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const source = { type: "file", file: item.file } as const;
      try {
        result.added.push(
          item.existing
            ? await replaceHandout(token, item.existing.id, source)
            : await createHandout(
                token,
                { title: item.title, folderId: await folderFor(item.path) },
                source,
              ),
        );
      } catch (error) {
        result.failed.push({ item, problem: messageOf(error) });
      }
      finish();
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return result;
}
