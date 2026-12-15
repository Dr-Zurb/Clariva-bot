/**
 * Handout library as a file system: folders, moving, and the trash (migration 303).
 *
 * Throwing away a folder gives it and everything in it the same `removed_at`.
 * That time is how they come back together, and how something thrown away
 * earlier from the same folder stays in the trash.
 *
 * Never log folder names.
 */

import type {
  DoctorHandout,
  HandoutFolder,
  HandoutLibrary,
  HandoutSelection,
  HandoutSourceInput,
} from '../types/handout';
import { logDataAccess, logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { ConflictError, NotFoundError } from '../utils/errors';
import {
  createDoctorHandout,
  HANDOUT_COLUMNS,
  HANDOUT_RESOURCE,
  toHandout,
  type HandoutRow,
} from './doctor-handout-service';
import { handoutAdmin } from './handout-storage';

export const HANDOUT_FOLDERS_MAX = 1000;
export const HANDOUT_NAME_MAX = 120;

const FOLDER_RESOURCE = 'doctor_handout_folder';
const UNIQUE_VIOLATION = '23505';
/** The most rows one answer holds. */
const PAGE = 1000;
/** Ids travel in the address of the request, which cannot be too long. */
const IDS_PER_REQUEST = 100;

interface FolderRow {
  id: string;
  parent_id: string | null;
  name: string;
  removed_at: string | null;
}

/** Where a guide is, and whether it is in the trash. */
type PlacedHandout = Pick<HandoutRow, 'id' | 'folder_id' | 'removed_at'>;

type Table = 'doctor_handouts' | 'doctor_handout_folders';

function toFolder(row: FolderRow): HandoutFolder {
  return { id: row.id, parentId: row.parent_id, name: row.name, removedAt: row.removed_at };
}

async function readAll<T>(
  table: Table,
  columns: string,
  doctorId: string,
  correlationId: string
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await handoutAdmin()
      .from(table)
      .select(columns)
      .eq('doctor_id', doctorId)
      .order('id')
      .range(rows.length, rows.length + PAGE - 1);
    if (error) handleSupabaseError(error, correlationId);
    const page = (data ?? []) as unknown as T[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

const readFolders = (doctorId: string, correlationId: string): Promise<FolderRow[]> =>
  readAll('doctor_handout_folders', 'id, parent_id, name, removed_at', doctorId, correlationId);

const readPlaces = (doctorId: string, correlationId: string): Promise<PlacedHandout[]> =>
  readAll('doctor_handouts', 'id, folder_id, removed_at', doctorId, correlationId);

async function patchRows(
  table: Table,
  ids: readonly string[],
  patch: Record<string, unknown>,
  doctorId: string,
  correlationId: string
): Promise<void> {
  for (let from = 0; from < ids.length; from += IDS_PER_REQUEST) {
    const { error } = await handoutAdmin()
      .from(table)
      .update(patch)
      .eq('doctor_id', doctorId)
      .in('id', ids.slice(from, from + IDS_PER_REQUEST));
    if (error?.code === UNIQUE_VIOLATION) throw sameName();
    if (error) handleSupabaseError(error, correlationId);
  }
}

function sameName(): ConflictError {
  return new ConflictError('There is already a folder with this name here');
}

/** The folder and every folder inside it. */
function withInside(folders: readonly FolderRow[], rootId: string): Set<string> {
  const found = new Set([rootId]);
  // A Set also visits what is added while it is being walked.
  for (const id of found) {
    for (const folder of folders) if (folder.parent_id === id) found.add(folder.id);
  }
  return found;
}

function findAll<T extends { id: string }>(rows: readonly T[], ids: readonly string[]): T[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return [...new Set(ids)].map((id) => {
    const row = byId.get(id);
    if (!row) throw new NotFoundError('Handout or folder not found');
    return row;
  });
}

function assertOpenFolder(folders: readonly FolderRow[], folderId: string | null): void {
  if (folderId === null) return;
  const folder = folders.find((row) => row.id === folderId);
  if (!folder || folder.removed_at) throw new NotFoundError('Folder not found');
}

/** The chosen things, with everything that is in the same state inside chosen folders. */
async function readChosen(
  doctorId: string,
  chosen: HandoutSelection,
  correlationId: string
): Promise<{ allFolders: FolderRow[]; folders: FolderRow[]; handouts: PlacedHandout[] }> {
  const [allFolders, places] = await Promise.all([
    readFolders(doctorId, correlationId),
    readPlaces(doctorId, correlationId),
  ]);
  const folders = new Map<string, FolderRow>();
  const handouts = new Map(findAll(places, chosen.handoutIds).map((row) => [row.id, row]));
  for (const top of findAll(allFolders, chosen.folderIds)) {
    const together = allFolders.filter((row) => row.removed_at === top.removed_at);
    const inside = withInside(together, top.id);
    for (const row of together) if (inside.has(row.id)) folders.set(row.id, row);
    for (const row of places) {
      if (row.folder_id && inside.has(row.folder_id) && row.removed_at === top.removed_at) {
        handouts.set(row.id, row);
      }
    }
  }
  return { allFolders, folders: [...folders.values()], handouts: [...handouts.values()] };
}

async function logChosen(
  chosen: HandoutSelection,
  doctorId: string,
  field: string,
  correlationId: string
): Promise<void> {
  await Promise.all([
    ...chosen.handoutIds.map((id) =>
      logDataModification(correlationId, doctorId, 'update', HANDOUT_RESOURCE, id, [field])
    ),
    ...chosen.folderIds.map((id) =>
      logDataModification(correlationId, doctorId, 'update', FOLDER_RESOURCE, id, [field])
    ),
  ]);
}

const idsOf = (rows: ReadonlyArray<{ id: string }>): string[] => rows.map((row) => row.id);

/** Everything, the trash included. The screen puts it in folders. */
export async function getHandoutLibrary(
  doctorId: string,
  correlationId: string
): Promise<HandoutLibrary> {
  const [folders, handouts] = await Promise.all([
    readFolders(doctorId, correlationId),
    readAll<HandoutRow>('doctor_handouts', HANDOUT_COLUMNS, doctorId, correlationId),
  ]);
  await logDataAccess(correlationId, doctorId, HANDOUT_RESOURCE);
  return { folders: folders.map(toFolder), handouts: handouts.map(toHandout) };
}

export async function addHandoutToFolder(
  doctorId: string,
  input: { title: string; folderId: string | null; source: HandoutSourceInput },
  correlationId: string
): Promise<DoctorHandout> {
  if (input.folderId) assertOpenFolder(await readFolders(doctorId, correlationId), input.folderId);
  return createDoctorHandout(doctorId, input, correlationId);
}

export async function createHandoutFolder(
  doctorId: string,
  input: { name: string; parentId: string | null },
  correlationId: string
): Promise<HandoutFolder> {
  const folders = await readFolders(doctorId, correlationId);
  assertOpenFolder(folders, input.parentId);
  if (folders.filter((row) => !row.removed_at).length >= HANDOUT_FOLDERS_MAX) {
    throw new ConflictError(`The library holds up to ${HANDOUT_FOLDERS_MAX} folders`);
  }
  const { data, error } = await handoutAdmin()
    .from('doctor_handout_folders')
    .insert({ doctor_id: doctorId, parent_id: input.parentId, name: input.name })
    .select('id, parent_id, name, removed_at')
    .single();
  if (error?.code === UNIQUE_VIOLATION) throw sameName();
  if (error) handleSupabaseError(error, correlationId);
  const folder = data as FolderRow;
  await logDataModification(correlationId, doctorId, 'create', FOLDER_RESOURCE, folder.id);
  return toFolder(folder);
}

export async function renameHandoutFolder(
  folderId: string,
  doctorId: string,
  name: string,
  correlationId: string
): Promise<void> {
  findAll(await readFolders(doctorId, correlationId), [folderId]);
  await patchRows('doctor_handout_folders', [folderId], { name }, doctorId, correlationId);
  await logChosen({ handoutIds: [], folderIds: [folderId] }, doctorId, 'name', correlationId);
}

export async function moveHandouts(
  doctorId: string,
  chosen: HandoutSelection,
  toFolderId: string | null,
  correlationId: string
): Promise<void> {
  const [folders, places] = await Promise.all([
    readFolders(doctorId, correlationId),
    readPlaces(doctorId, correlationId),
  ]);
  assertOpenFolder(folders, toFolderId);
  const moving = [...findAll(folders, chosen.folderIds), ...findAll(places, chosen.handoutIds)];
  if (moving.some((row) => row.removed_at)) {
    throw new ConflictError('Put this back from the trash before moving it');
  }
  if (toFolderId && chosen.folderIds.some((id) => withInside(folders, id).has(toFolderId))) {
    throw new ConflictError('A folder cannot be moved into itself');
  }
  // Folders first: a repeated name can stop them, and then nothing has moved.
  await patchRows(
    'doctor_handout_folders',
    chosen.folderIds,
    { parent_id: toFolderId },
    doctorId,
    correlationId
  );
  await patchRows(
    'doctor_handouts',
    chosen.handoutIds,
    { folder_id: toFolderId },
    doctorId,
    correlationId
  );
  await logChosen(chosen, doctorId, 'folder', correlationId);
}

/**
 * To the trash, or hide from patients what is there already. Patients who have a
 * guide keep it unless `hideFromPatients` is set.
 */
export async function removeHandouts(
  doctorId: string,
  chosen: HandoutSelection,
  hideFromPatients: boolean,
  correlationId: string
): Promise<void> {
  const { folders, handouts } = await readChosen(doctorId, chosen, correlationId);
  const now = new Date().toISOString();
  const patch = (table: Table, ids: string[], change: Record<string, string>): Promise<void> =>
    patchRows(table, ids, change, doctorId, correlationId);

  const isOpen = (row: { removed_at: string | null }): boolean => row.removed_at === null;
  await patch('doctor_handouts', idsOf(handouts.filter(isOpen)), {
    removed_at: now,
    ...(hideFromPatients ? { withdrawn_at: now } : {}),
  });
  if (hideFromPatients) {
    const alreadyThere = handouts.filter((row) => !isOpen(row));
    await patch('doctor_handouts', idsOf(alreadyThere), { withdrawn_at: now });
  }
  // Guides go first. A folder in the trash with guides still outside would lose them.
  await patch('doctor_handout_folders', idsOf(folders.filter(isOpen)), { removed_at: now });
  await logChosen(chosen, doctorId, hideFromPatients ? 'withdrawn' : 'removed', correlationId);
}

/** "Diet", then "Diet (2)", then "Diet (3)". */
function freeName(name: string, taken: ReadonlySet<string>): string {
  let next = name;
  for (let n = 2; taken.has(next.toLowerCase()); n += 1) {
    const ending = ` (${n})`;
    next = `${name.slice(0, HANDOUT_NAME_MAX - ending.length)}${ending}`;
  }
  return next;
}

/**
 * Out of the trash, back where it was. Patients see the guides again. When the
 * folder it was in is still in the trash, the screen shows it at the top level.
 */
export async function restoreHandouts(
  doctorId: string,
  chosen: HandoutSelection,
  correlationId: string
): Promise<void> {
  const { allFolders, folders, handouts } = await readChosen(doctorId, chosen, correlationId);
  for (const folder of folders.filter((row) => row.removed_at)) {
    const taken = allFolders
      .filter((row) => row.parent_id === folder.parent_id && !row.removed_at)
      .map((row) => row.name.toLowerCase());
    await patchRows(
      'doctor_handout_folders',
      [folder.id],
      { removed_at: null, name: freeName(folder.name, new Set(taken)) },
      doctorId,
      correlationId
    );
    folder.removed_at = null;
  }
  await patchRows(
    'doctor_handouts',
    idsOf(handouts),
    { removed_at: null, withdrawn_at: null },
    doctorId,
    correlationId
  );
  await logChosen(chosen, doctorId, 'restored', correlationId);
}
