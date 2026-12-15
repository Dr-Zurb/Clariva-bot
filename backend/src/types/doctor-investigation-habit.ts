/**
 * Per-doctor investigation habit: one test, panel, scan, or typed name.
 * Aggregated from attested prescriptions.investigations_orders_json.
 * No patient fields. Named sets are templates, so they are never a habit.
 */

import type { InvestigationOrderKind } from './prescription';

export interface DoctorInvestigationHabit {
  /** `panel:cbc` | `analyte:hb` | `imaging:cxr` | `custom:<typed name, lowercased>`. */
  key: string;
  kind: InvestigationOrderKind;
  label: string;
  useCount: number;
  lastUsedAt: string;
}
