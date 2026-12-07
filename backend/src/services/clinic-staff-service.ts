/**
 * clinic_staff lookups and writes (receptionist-portal P1).
 *
 * Service-role only. The row is authoritative for staff access (DL-4).
 * Request auth reads it through a short cache (`findStaffLinkForAuth`);
 * every write in this file clears that cache. Never log display_name (DL-9).
 */

import { isEditorPower, normalizeEditorPowers } from '../auth/editor-powers';
import {
  DEFAULT_STAFF_CAPABILITIES,
  isStaffCapability,
  normalizeStaffCapabilities,
  roleForCapabilities,
  seatsOverlap,
} from '../auth/staff-capabilities';
import { EDITOR_ROLE } from '../auth/staff-roles';
import { getSupabaseAdminClient } from '../config/database';
import type { ClinicStaffLink } from '../types/clinic-staff';
import { logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { ConflictError, InternalError, NotFoundError, ValidationError } from '../utils/errors';

const LINK_COLUMNS = 'id, doctor_id, staff_user_id, role, status, capabilities';

type ClinicStaffRow = {
  id: string;
  doctor_id: string;
  staff_user_id: string;
  role: string;
  status: 'active' | 'suspended';
  capabilities?: string[] | null;
};

export type ClinicStaffAdminRow = ClinicStaffRow & {
  display_name: string | null;
  created_at: string;
  rounds_included?: number | null;
};

function toLink(row: ClinicStaffRow): ClinicStaffLink {
  const editor = row.role === EDITOR_ROLE;
  return {
    id: row.id,
    doctorId: row.doctor_id,
    staffUserId: row.staff_user_id,
    role: row.role,
    status: row.status,
    capabilities: editor
      ? (row.capabilities ?? []).filter((item): item is string => isEditorPower(item))
      : normalizeStaffCapabilities(row.capabilities ?? DEFAULT_STAFF_CAPABILITIES),
  };
}

/**
 * Fetch the staff link regardless of status.
 * Distinguishing missing vs suspended is the middleware's job.
 */
export async function findStaffLink(
  staffUserId: string,
  correlationId: string
): Promise<ClinicStaffLink | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data, error } = await admin
    .from('clinic_staff')
    .select(LINK_COLUMNS)
    .eq('staff_user_id', staffUserId)
    .maybeSingle();

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  if (!data) {
    return null;
  }

  return toLink(data as ClinicStaffRow);
}

/**
 * Staff-link cache for request auth (DL-4 amendment, 2026-12-07).
 *
 * Every desk request used to pay one database trip for this row. Entries
 * live for STAFF_LINK_CACHE_TTL_MS from the read (not sliding). Any write in
 * this file clears the whole cache on this server, so suspend / remove /
 * capability changes made here apply on the next request. A change made on
 * another server instance or directly in the database applies within the TTL.
 * A missing row is never cached, so a newly linked login works at once.
 */
export const STAFF_LINK_CACHE_TTL_MS = 60_000;
const STAFF_LINK_CACHE_MAX = 2_000;
const staffLinkCache = new Map<string, { link: ClinicStaffLink; expiresAt: number }>();
/** Bumped on every clear so a read that started before a write is not stored. */
let staffLinkCacheGeneration = 0;

export function clearStaffLinkCache(): void {
  staffLinkCacheGeneration += 1;
  staffLinkCache.clear();
}

/** Run a clinic_staff write, then drop cached links whatever the outcome. */
async function clearingStaffLinkCache<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } finally {
    clearStaffLinkCache();
  }
}

/**
 * `findStaffLink` for request auth middleware only. Writes and their
 * pre-checks keep calling `findStaffLink` for a fresh row.
 */
export async function findStaffLinkForAuth(
  staffUserId: string,
  correlationId: string
): Promise<ClinicStaffLink | null> {
  const now = Date.now();
  const hit = staffLinkCache.get(staffUserId);
  if (hit && hit.expiresAt > now) {
    return { ...hit.link, capabilities: [...hit.link.capabilities] };
  }
  if (hit) {
    staffLinkCache.delete(staffUserId);
  }

  const generation = staffLinkCacheGeneration;
  const link = await findStaffLink(staffUserId, correlationId);
  if (link && generation === staffLinkCacheGeneration) {
    if (staffLinkCache.size >= STAFF_LINK_CACHE_MAX) {
      staffLinkCache.clear();
    }
    staffLinkCache.set(staffUserId, { link, expiresAt: Date.now() + STAFF_LINK_CACHE_TTL_MS });
  }
  return link;
}

export async function listActiveStaffForDoctor(
  doctorId: string,
  correlationId: string
): Promise<ClinicStaffLink[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data, error } = await admin
    .from('clinic_staff')
    .select(LINK_COLUMNS)
    .eq('doctor_id', doctorId)
    .eq('status', 'active');

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  return ((data ?? []) as ClinicStaffRow[]).map(toLink);
}

/** First active front_desk seat, else first active desk row. An editor is neither. */
export async function findActiveStaffForDoctor(
  doctorId: string,
  correlationId: string
): Promise<ClinicStaffLink | null> {
  const rows = await listActiveStaffForDoctor(doctorId, correlationId);
  const desk = rows.filter((row) => row.role !== EDITOR_ROLE);
  return desk.find((row) => row.capabilities.includes('front_desk')) ?? desk[0] ?? null;
}

export async function listClinicStaffRowsForDoctor(
  doctorId: string,
  correlationId: string
): Promise<ClinicStaffAdminRow[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data, error } = await admin
    .from('clinic_staff')
    .select(
      'id, doctor_id, staff_user_id, role, status, capabilities, display_name, created_at, rounds_included'
    )
    .eq('doctor_id', doctorId)
    .order('created_at', { ascending: false });

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  return (data ?? []) as ClinicStaffAdminRow[];
}

async function suspendConflictingActiveStaff(
  doctorId: string,
  keepStaffUserId: string,
  incomingCapabilities: readonly string[],
  correlationId: string
): Promise<void> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const actives = await listActiveStaffForDoctor(doctorId, correlationId);
  for (const other of actives) {
    if (other.staffUserId === keepStaffUserId) continue;
    if (!seatsOverlap(other.capabilities, incomingCapabilities)) continue;
    const { error } = await admin
      .from('clinic_staff')
      .update({ status: 'suspended' })
      .eq('id', other.id)
      .eq('status', 'active');
    if (error) {
      handleSupabaseError(error, correlationId);
    }
  }
}

async function upsertClinicStaffLinkWrite(
  input: {
    doctorId: string;
    staffUserId: string;
    displayName?: string;
    status?: 'active' | 'suspended';
    capabilities?: string[];
  },
  correlationId: string
): Promise<ClinicStaffLink> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const existing = await findStaffLink(input.staffUserId, correlationId);
  if (existing && existing.doctorId !== input.doctorId) {
    throw new ConflictError('Staff account is already linked to another practice');
  }

  const capabilities = normalizeStaffCapabilities(
    input.capabilities ?? existing?.capabilities
  );

  let status = input.status;
  if (!status) {
    if (existing && existing.doctorId === input.doctorId) {
      status = existing.status;
    } else {
      const actives = await listActiveStaffForDoctor(input.doctorId, correlationId);
      const conflict = actives.some((row) => seatsOverlap(row.capabilities, capabilities));
      status = conflict ? 'suspended' : 'active';
    }
  }

  if (status === 'active') {
    await suspendConflictingActiveStaff(
      input.doctorId,
      input.staffUserId,
      capabilities,
      correlationId
    );
  }

  const payload: Record<string, unknown> = {
    doctor_id: input.doctorId,
    staff_user_id: input.staffUserId,
    role: roleForCapabilities(capabilities),
    status,
    capabilities,
  };
  if (input.displayName !== undefined) {
    payload.display_name = input.displayName;
  }

  const { data, error } = await admin
    .from('clinic_staff')
    .upsert(payload, { onConflict: 'staff_user_id' })
    .select(LINK_COLUMNS)
    .single();

  if (error || !data) {
    handleSupabaseError(error, correlationId);
  }

  return toLink(data as ClinicStaffRow);
}

/**
 * Link an editor to one doctor. The checks are write, cut, and schedule.
 * A new editor is Cut. An existing empty list is left empty and read as Cut.
 * No desk seat is taken and no other active login is suspended. A second
 * editor for the same doctor is allowed. A login already used by another
 * doctor is refused.
 */
async function upsertEditorStaffLinkWrite(
  input: {
    doctorId: string;
    staffUserId: string;
    displayName?: string;
    status?: 'active' | 'suspended';
    powers?: string[];
  },
  correlationId: string
): Promise<ClinicStaffLink> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const existing = await findStaffLink(input.staffUserId, correlationId);
  if (existing && existing.doctorId !== input.doctorId) {
    throw new ConflictError('Staff account is already linked to another practice');
  }
  if (existing && existing.role !== EDITOR_ROLE) {
    throw new ConflictError('That email already has an account');
  }

  let capabilities: string[];
  if (input.powers !== undefined) {
    if (input.powers.some((power) => isStaffCapability(power))) {
      throw new ValidationError('An editor does not take a desk seat');
    }
    capabilities = normalizeEditorPowers(input.powers);
  } else if (existing?.role === EDITOR_ROLE) {
    capabilities = existing.capabilities.length === 0 ? [] : normalizeEditorPowers(existing.capabilities);
  } else {
    capabilities = ['cut'];
  }

  const payload: Record<string, unknown> = {
    doctor_id: input.doctorId,
    staff_user_id: input.staffUserId,
    role: EDITOR_ROLE,
    status: input.status ?? existing?.status ?? 'active',
    capabilities,
  };
  if (input.displayName !== undefined) {
    payload.display_name = input.displayName;
  }

  const { data, error } = await admin
    .from('clinic_staff')
    .upsert(payload, { onConflict: 'staff_user_id' })
    .select(LINK_COLUMNS)
    .single();

  if (error || !data) {
    handleSupabaseError(error, correlationId);
  }

  return toLink(data as ClinicStaffRow);
}

async function setClinicStaffStatusWrite(
  staffUserId: string,
  status: 'active' | 'suspended',
  correlationId: string
): Promise<ClinicStaffLink> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  if (status === 'active') {
    const existing = await findStaffLink(staffUserId, correlationId);
    if (!existing) {
      throw new NotFoundError('Staff account is not linked to a practice');
    }
    await suspendConflictingActiveStaff(
      existing.doctorId,
      staffUserId,
      existing.capabilities,
      correlationId
    );
  }

  const { data, error } = await admin
    .from('clinic_staff')
    .update({ status })
    .eq('staff_user_id', staffUserId)
    .select(LINK_COLUMNS)
    .maybeSingle();

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  if (!data) {
    throw new NotFoundError('Staff account is not linked to a practice');
  }

  return toLink(data as ClinicStaffRow);
}

/** Admin directory — includes display_name for the console only. Never log it. */
export async function listClinicStaffRows(
  correlationId: string
): Promise<ClinicStaffAdminRow[]> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data, error } = await admin
    .from('clinic_staff')
    .select('id, doctor_id, staff_user_id, role, status, capabilities, display_name, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  return (data ?? []) as ClinicStaffAdminRow[];
}

async function setClinicStaffStatusByIdWrite(
  id: string,
  status: 'active' | 'suspended',
  correlationId: string,
  opts?: { doctorId: string }
): Promise<ClinicStaffLink> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data: current, error: readError } = await admin
    .from('clinic_staff')
    .select(LINK_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (readError) {
    handleSupabaseError(readError, correlationId);
  }

  if (!current || (opts?.doctorId && (current as ClinicStaffRow).doctor_id !== opts.doctorId)) {
    throw new NotFoundError('Staff account is not linked to a practice');
  }

  const row = current as ClinicStaffRow;
  if (status === 'active') {
    await suspendConflictingActiveStaff(
      row.doctor_id,
      row.staff_user_id,
      toLink(row).capabilities,
      correlationId
    );
  }

  let query = admin
    .from('clinic_staff')
    .update({ status })
    .eq('id', id);
  if (opts?.doctorId) {
    query = query.eq('doctor_id', opts.doctorId);
  }

  const { data, error } = await query
    .select(LINK_COLUMNS)
    .maybeSingle();

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  if (!data) {
    throw new NotFoundError('Staff account is not linked to a practice');
  }

  return toLink(data as ClinicStaffRow);
}

async function updateClinicStaffCapabilitiesWrite(
  id: string,
  capabilities: string[],
  correlationId: string,
  opts?: { doctorId: string }
): Promise<ClinicStaffLink> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data: current, error: readError } = await admin
    .from('clinic_staff')
    .select(LINK_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (readError) {
    handleSupabaseError(readError, correlationId);
  }

  if (!current || (opts?.doctorId && (current as ClinicStaffRow).doctor_id !== opts.doctorId)) {
    throw new NotFoundError('Staff account is not linked to a practice');
  }

  const row = current as ClinicStaffRow;
  const editorKeys = capabilities.some((item) => isEditorPower(item));
  if (row.role === EDITOR_ROLE) {
    const powers = normalizeEditorPowers(capabilities);
    let editorQuery = admin.from('clinic_staff').update({ capabilities: powers }).eq('id', id);
    if (opts?.doctorId) {
      editorQuery = editorQuery.eq('doctor_id', opts.doctorId);
    }
    const saved = await editorQuery.select(LINK_COLUMNS).maybeSingle();
    if (saved.error) {
      handleSupabaseError(saved.error, correlationId);
    }
    if (!saved.data) {
      throw new NotFoundError('Staff account is not linked to a practice');
    }
    return toLink(saved.data as ClinicStaffRow);
  }
  if (editorKeys) {
    throw new ValidationError('Choose at least one capability');
  }
  const next = normalizeStaffCapabilities(capabilities);
  if (row.status === 'active') {
    await suspendConflictingActiveStaff(row.doctor_id, row.staff_user_id, next, correlationId);
  }

  let query = admin
    .from('clinic_staff')
    .update({ capabilities: next, role: roleForCapabilities(next) })
    .eq('id', id);
  if (opts?.doctorId) {
    query = query.eq('doctor_id', opts.doctorId);
  }

  const { data, error } = await query.select(LINK_COLUMNS).maybeSingle();
  if (error) {
    handleSupabaseError(error, correlationId);
  }
  if (!data) {
    throw new NotFoundError('Staff account is not linked to a practice');
  }
  return toLink(data as ClinicStaffRow);
}

export async function updateClinicStaffDisplayName(
  id: string,
  displayName: string | null,
  correlationId: string,
  opts?: { doctorId: string }
): Promise<ClinicStaffLink> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data: current, error: readError } = await admin
    .from('clinic_staff')
    .select(LINK_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (readError) {
    handleSupabaseError(readError, correlationId);
  }

  if (!current || (opts?.doctorId && (current as ClinicStaffRow).doctor_id !== opts.doctorId)) {
    throw new NotFoundError('Staff account is not linked to a practice');
  }

  let query = admin
    .from('clinic_staff')
    .update({ display_name: displayName })
    .eq('id', id);
  if (opts?.doctorId) {
    query = query.eq('doctor_id', opts.doctorId);
  }

  const { data, error } = await query
    .select(LINK_COLUMNS)
    .maybeSingle();

  if (error) {
    handleSupabaseError(error, correlationId);
  }

  if (!data) {
    throw new NotFoundError('Staff account is not linked to a practice');
  }

  return toLink(data as ClinicStaffRow);
}

async function deleteClinicStaffLinkWrite(
  id: string,
  correlationId: string,
  opts?: { doctorId: string }
): Promise<void> {
  const admin = getSupabaseAdminClient();
  if (!admin) {
    throw new InternalError('Service role client not available');
  }

  const { data: current, error: readError } = await admin
    .from('clinic_staff')
    .select('id, doctor_id')
    .eq('id', id)
    .maybeSingle();

  if (readError) {
    handleSupabaseError(readError, correlationId);
  }

  if (
    !current ||
    (opts?.doctorId && (current as { doctor_id: string }).doctor_id !== opts.doctorId)
  ) {
    throw new NotFoundError('Staff account is not linked to a practice');
  }

  let del = admin.from('clinic_staff').delete().eq('id', id);
  if (opts?.doctorId) {
    del = del.eq('doctor_id', opts.doctorId);
  }

  const { error } = await del;
  if (error) {
    handleSupabaseError(error, correlationId);
  }
}

function wholeRounds(value: unknown): number | null {
  return typeof value === 'number' && value >= 1 && value <= 10 ? value : null;
}

/** The number on the signed-in editor's own row. Empty when it was never set. */
export async function readOwnEditorRounds(
  staffUserId: string,
  correlationId: string
): Promise<number | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  const { data, error } = await admin
    .from('clinic_staff')
    .select('rounds_included')
    .eq('staff_user_id', staffUserId)
    .eq('role', EDITOR_ROLE)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  return wholeRounds((data as { rounds_included?: unknown } | null)?.rounds_included);
}

/** Writes the signed-in editor's own row. A card already handed keeps its copy. */
export async function updateOwnEditorRounds(
  staffUserId: string,
  roundsIncluded: number | null,
  correlationId: string
): Promise<number | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) throw new InternalError('Service role client not available');
  const { data, error } = await admin
    .from('clinic_staff')
    .update({ rounds_included: roundsIncluded })
    .eq('staff_user_id', staffUserId)
    .eq('role', EDITOR_ROLE)
    .select('id, rounds_included')
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  const row = data as { id?: string; rounds_included?: unknown } | null;
  if (!row?.id) throw new NotFoundError('Staff account is not linked to a practice');
  await logDataModification(correlationId, staffUserId, 'update', 'clinic_staff', row.id, [
    'rounds_included',
  ]);
  return wholeRounds(row.rounds_included);
}

// Writers that change who can do what: each clears the request-auth cache.
export const upsertClinicStaffLink: typeof upsertClinicStaffLinkWrite = (...args) =>
  clearingStaffLinkCache(() => upsertClinicStaffLinkWrite(...args));
export const upsertEditorStaffLink: typeof upsertEditorStaffLinkWrite = (...args) =>
  clearingStaffLinkCache(() => upsertEditorStaffLinkWrite(...args));
export const setClinicStaffStatus: typeof setClinicStaffStatusWrite = (...args) =>
  clearingStaffLinkCache(() => setClinicStaffStatusWrite(...args));
export const setClinicStaffStatusById: typeof setClinicStaffStatusByIdWrite = (...args) =>
  clearingStaffLinkCache(() => setClinicStaffStatusByIdWrite(...args));
export const updateClinicStaffCapabilities: typeof updateClinicStaffCapabilitiesWrite = (...args) =>
  clearingStaffLinkCache(() => updateClinicStaffCapabilitiesWrite(...args));
export const deleteClinicStaffLink: typeof deleteClinicStaffLinkWrite = (...args) =>
  clearingStaffLinkCache(() => deleteClinicStaffLinkWrite(...args));
