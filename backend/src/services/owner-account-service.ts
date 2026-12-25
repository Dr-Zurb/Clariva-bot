/**
 * The owner's own account. Nothing in the app is locked, counted or charged
 * there, so new things can be built and tried on it.
 *
 * It is the account marked `app_metadata.role = 'admin'`. Only the server can
 * set that mark, so no request and no email address is trusted here.
 *
 * Every new limit, lock or price must ask here first. What protects patients
 * is not a limit: consent, hidden names and the audit log stay for everyone.
 */

import type { Request } from 'express';
import { getSupabaseAdminClient } from '../config/database';
import { logger } from '../config/logger';

const KEEP_MS = 10 * 60 * 1000;
const KEEP_MAX = 5000;

const known = new Map<string, { owner: boolean; at: number }>();

export function isOwnerRole(role: unknown): boolean {
  return role === 'admin';
}

/** For a signed-in request, where the mark is already in the checked token. */
export function isOwnerRequest(req: Request): boolean {
  return isOwnerRole(req.user?.app_metadata?.role);
}

/** For jobs, and for an editor's request, where only the doctor's id is known. */
export async function isOwnerAccount(doctorId: string, correlationId: string): Promise<boolean> {
  const last = known.get(doctorId);
  if (last && Date.now() - last.at < KEEP_MS) return last.owner;
  try {
    const result = await getSupabaseAdminClient()?.auth.admin.getUserById(doctorId);
    if (!result || result.error || !result.data.user) return false;
    const owner = isOwnerRole(result.data.user.app_metadata?.role);
    if (known.size >= KEEP_MAX) known.clear();
    known.set(doctorId, { owner, at: Date.now() });
    return owner;
  } catch {
    // The ordinary plan applies until it can be read.
    logger.warn({ correlationId }, 'owner account: mark not read');
    return false;
  }
}

/** For tests. */
export function forgetOwnerAccounts(): void {
  known.clear();
}
