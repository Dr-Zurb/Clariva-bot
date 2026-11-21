/**
 * Checks on an editor login. They are not desk seats.
 * An empty list is a login created before the checks, and it means Cut.
 */

import { ValidationError } from '../utils/errors';

export const EDITOR_POWERS = ['write', 'cut', 'schedule'] as const;
export type EditorPower = (typeof EDITOR_POWERS)[number];

export function isEditorPower(value: unknown): value is EditorPower {
  return typeof value === 'string' && (EDITOR_POWERS as readonly string[]).includes(value);
}

/** What the doctor and the editor see. An empty stored list is Cut. */
export function editorPowersFromStored(input?: readonly unknown[] | null): EditorPower[] {
  const held = new Set<EditorPower>();
  for (const raw of input ?? []) {
    if (isEditorPower(raw)) held.add(raw);
  }
  if (held.size === 0) return ['cut'];
  return EDITOR_POWERS.filter((power) => held.has(power));
}

/** A save. Empty is refused. Desk jobs are refused. */
export function normalizeEditorPowers(input: unknown): EditorPower[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new ValidationError('Choose at least one capability');
  }
  const held = new Set<EditorPower>();
  for (const raw of input) {
    if (!isEditorPower(raw)) {
      throw new ValidationError('An editor does not take a desk seat');
    }
    held.add(raw);
  }
  if (held.size === 0) {
    throw new ValidationError('Choose at least one capability');
  }
  return EDITOR_POWERS.filter((power) => held.has(power));
}
