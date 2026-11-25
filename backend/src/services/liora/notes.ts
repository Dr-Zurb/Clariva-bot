/**
 * Notes the doctor approved. One short line about the doctor or their social work.
 * A line the mask would change, a line about a patient, or a line about anyone's health is refused.
 * The audit row records the action, never the line.
 */

import { randomUUID } from 'crypto';

import { env } from '../../config/env';
import { logAuditEvent } from '../../utils/audit-logger';
import { ForbiddenError, NotFoundError, ValidationError } from '../../utils/errors';
import { HALO_SENSE_AGREEMENT_VERSION } from './agreement';
import { maskText } from './mask';
import { readDoctorPatientNames, type PatientNameBook } from './patient-names';
import type { LioraNote, LioraStore } from './store';
import { createSupabaseLioraStore } from './store';

export const HALO_SENSE_NOTE_LIMIT = 160;
export const HALO_SENSE_NOTE_COUNT = 20;

export const HALO_SENSE_NOTE_PATIENT = 'A note cannot be about a patient. It was not saved.';
export const HALO_SENSE_NOTE_HEALTH = "A note cannot be about anyone's health. It was not saved.";
export const HALO_SENSE_NOTE_PRIVATE = 'That note names a person or a private detail. It was not saved.';
export const HALO_SENSE_NOTE_CAP = `Halo Sense can keep ${HALO_SENSE_NOTE_COUNT} notes. Delete one to add another.`;
export const HALO_SENSE_NOTE_DUPLICATE = 'You already have that note.';
export const HALO_SENSE_NOTE_MISSING = 'That note is not here.';
export const HALO_SENSE_NOTE_OFF = 'Halo Sense is off.';
export const HALO_SENSE_NOTE_AGREE = 'Agree before saving a note.';

const PATIENT_NOTE =
  /\b(my patient|mera patient|meri patient|a patient|the patient|patients? named|testimonial)\b/i;
const HEALTH_NOTE =
  /\b(i was diagnosed|my diagnosis|my dose|my medicine|my prescription|\d+\s*mg|i (?:have|had) (?:a |an )?(?:diabetes|thyroid|pcos|cancer|hypertension|fever|pain))\b/i;

export type HaloSenseNoteAction = 'liora_note_save' | 'liora_note_edit' | 'liora_note_delete' | 'liora_note_clear';

export interface HaloSenseNoteAudit {
  doctorId: string;
  correlationId: string;
  action: HaloSenseNoteAction;
  noteId?: string;
}

export interface HaloSenseNotesDeps {
  store: LioraStore;
  enabled: boolean;
  now: () => Date;
  names: (doctorId: string, correlationId: string) => Promise<PatientNameBook>;
  audit: (event: HaloSenseNoteAudit) => Promise<void>;
  newId: () => string;
}

function defaultDeps(): HaloSenseNotesDeps {
  return {
    store: createSupabaseLioraStore(),
    enabled: env.LIORA_ENABLED,
    now: () => new Date(),
    names: (doctorId, correlationId) => readDoctorPatientNames(doctorId, correlationId),
    audit: writeNoteAudit,
    newId: () => randomUUID(),
  };
}

function requireOn(enabled: boolean): void {
  if (!enabled) throw new ForbiddenError(HALO_SENSE_NOTE_OFF);
}

function sameLine(left: string, right: string): boolean {
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

export function noteRefusal(original: string, masked: string): string | null {
  if (PATIENT_NOTE.test(original)) return HALO_SENSE_NOTE_PATIENT;
  if (HEALTH_NOTE.test(original)) return HALO_SENSE_NOTE_HEALTH;
  if (masked !== original) return HALO_SENSE_NOTE_PRIVATE;
  return null;
}

async function writeNoteAudit(event: HaloSenseNoteAudit): Promise<void> {
  await logAuditEvent({
    correlationId: event.correlationId,
    userId: event.doctorId,
    action: event.action,
    resourceType: 'liora_note',
    resourceId: event.noteId,
    status: 'success',
  });
}

async function requireAgreement(store: LioraStore, doctorId: string): Promise<void> {
  const row = await store.getAgreement(doctorId);
  if (!row || row.agreedVersion !== HALO_SENSE_AGREEMENT_VERSION || row.withdrawnAt) {
    throw new ForbiddenError(HALO_SENSE_NOTE_AGREE);
  }
}

async function checkedLine(
  full: HaloSenseNotesDeps,
  doctorId: string,
  correlationId: string,
  text: string
): Promise<string> {
  const line = text.trim();
  if (!line || line.length > HALO_SENSE_NOTE_LIMIT) {
    throw new ValidationError(HALO_SENSE_NOTE_PRIVATE);
  }
  const [book, profile] = await Promise.all([
    full.names(doctorId, correlationId),
    full.store.getProfile(doctorId),
  ]);
  const masked = maskText(line, {
    patientNames: book.names,
    cueNames: book.cueNames,
    doctorCity: profile.city ?? '',
  });
  const reason = noteRefusal(line, masked.text);
  if (reason) throw new ValidationError(reason);
  return line;
}

async function remember(full: HaloSenseNotesDeps, event: HaloSenseNoteAudit): Promise<void> {
  try {
    await full.audit(event);
  } catch {
    // A failed audit does not undo the save, and the line is not logged.
  }
}

export async function listHaloSenseNotes(
  doctorId: string,
  deps?: Partial<HaloSenseNotesDeps>
): Promise<{ notes: LioraNote[] }> {
  const full = { ...defaultDeps(), ...deps };
  requireOn(full.enabled);
  return { notes: await full.store.listNotes(doctorId) };
}

export async function addHaloSenseNote(
  input: { doctorId: string; correlationId: string; text: string },
  deps?: Partial<HaloSenseNotesDeps>
): Promise<{ note: LioraNote }> {
  const full = { ...defaultDeps(), ...deps };
  requireOn(full.enabled);
  await requireAgreement(full.store, input.doctorId);
  const line = await checkedLine(full, input.doctorId, input.correlationId, input.text);
  const existing = await full.store.listNotes(input.doctorId);
  if (existing.length >= HALO_SENSE_NOTE_COUNT) throw new ValidationError(HALO_SENSE_NOTE_CAP);
  if (existing.some((note) => sameLine(note.text, line))) throw new ValidationError(HALO_SENSE_NOTE_DUPLICATE);
  const note: LioraNote = { id: full.newId(), text: line, updatedAt: full.now().toISOString() };
  await full.store.addNote(input.doctorId, note);
  await remember(full, {
    doctorId: input.doctorId,
    correlationId: input.correlationId,
    action: 'liora_note_save',
    noteId: note.id,
  });
  return { note };
}

export async function editHaloSenseNote(
  input: { doctorId: string; correlationId: string; id: string; text: string },
  deps?: Partial<HaloSenseNotesDeps>
): Promise<{ note: LioraNote }> {
  const full = { ...defaultDeps(), ...deps };
  requireOn(full.enabled);
  await requireAgreement(full.store, input.doctorId);
  const line = await checkedLine(full, input.doctorId, input.correlationId, input.text);
  const existing = await full.store.listNotes(input.doctorId);
  if (existing.some((note) => note.id !== input.id && sameLine(note.text, line))) {
    throw new ValidationError(HALO_SENSE_NOTE_DUPLICATE);
  }
  const updatedAt = full.now().toISOString();
  const saved = await full.store.updateNote(input.doctorId, input.id, line, updatedAt);
  if (!saved) throw new NotFoundError(HALO_SENSE_NOTE_MISSING);
  await remember(full, {
    doctorId: input.doctorId,
    correlationId: input.correlationId,
    action: 'liora_note_edit',
    noteId: input.id,
  });
  return { note: { id: input.id, text: line, updatedAt } };
}

export async function deleteHaloSenseNote(
  input: { doctorId: string; correlationId: string; id: string },
  deps?: Partial<HaloSenseNotesDeps>
): Promise<{ deleted: true }> {
  const full = { ...defaultDeps(), ...deps };
  requireOn(full.enabled);
  const deleted = await full.store.deleteNote(input.doctorId, input.id);
  if (!deleted) throw new NotFoundError(HALO_SENSE_NOTE_MISSING);
  await remember(full, {
    doctorId: input.doctorId,
    correlationId: input.correlationId,
    action: 'liora_note_delete',
    noteId: input.id,
  });
  return { deleted: true };
}

export async function clearHaloSenseNotes(
  input: { doctorId: string; correlationId: string },
  deps?: Partial<HaloSenseNotesDeps>
): Promise<{ cleared: true }> {
  const full = { ...defaultDeps(), ...deps };
  requireOn(full.enabled);
  await full.store.clearNotes(input.doctorId);
  await remember(full, {
    doctorId: input.doctorId,
    correlationId: input.correlationId,
    action: 'liora_note_clear',
  });
  return { cleared: true };
}

/** Lines a skill may receive. A failed read, an empty list, or a line the mask would change returns nothing. */
export async function notesTextForSkill(
  doctorId: string,
  correlationId: string,
  deps?: Partial<HaloSenseNotesDeps>
): Promise<string | null> {
  try {
    const full = { ...defaultDeps(), ...deps, enabled: true };
    const { notes } = await listHaloSenseNotes(doctorId, full);
    if (notes.length === 0) return null;
    const [book, profile] = await Promise.all([
      full.names(doctorId, correlationId),
      full.store.getProfile(doctorId),
    ]);
    const kept: string[] = [];
    for (const note of notes) {
      const masked = maskText(note.text, {
        patientNames: book.names,
        cueNames: book.cueNames,
        doctorCity: profile.city ?? '',
      });
      if (masked.text === note.text) kept.push(`- ${note.text}`);
    }
    return kept.length > 0 ? kept.join('\n') : null;
  } catch {
    return null;
  }
}

const PROPOSING_SKILLS = new Set(['coach', 'writing']);

/** Lines already offered in this sitting. The panel marks them. Chat is not stored. */
export function proposedLines(text: string): string[] {
  const lines: string[] = [];
  for (const match of text.matchAll(/^Proposed: (.+)$/gm)) {
    const line = match[1]?.trim();
    if (line) lines.push(line);
  }
  return lines;
}

/**
 * A proposal is not saved. A bad line, a line already kept, or a line already offered is dropped.
 * The reply text still shows. The line is not logged.
 */
export async function screenProposedNote(
  input: {
    skillKey: string;
    doctorId: string;
    correlationId: string;
    note?: string;
    earlier?: readonly { text: string }[];
  },
  deps?: Partial<HaloSenseNotesDeps>
): Promise<string | undefined> {
  if (!PROPOSING_SKILLS.has(input.skillKey)) return undefined;
  const line = input.note?.trim() ?? '';
  if (!line || line.length > HALO_SENSE_NOTE_LIMIT) return undefined;
  const seen = (input.earlier ?? []).flatMap((message) => proposedLines(message.text));
  if (seen.some((item) => sameLine(item, line))) return undefined;
  try {
    const full = { ...defaultDeps(), ...deps, enabled: true };
    const existing = await full.store.listNotes(input.doctorId);
    if (existing.some((note) => sameLine(note.text, line))) return undefined;
    const [book, profile] = await Promise.all([
      full.names(input.doctorId, input.correlationId),
      full.store.getProfile(input.doctorId),
    ]);
    const masked = maskText(line, {
      patientNames: book.names,
      cueNames: book.cueNames,
      doctorCity: profile.city ?? '',
    });
    if (noteRefusal(line, masked.text)) return undefined;
    return line;
  } catch {
    return undefined;
  }
}
