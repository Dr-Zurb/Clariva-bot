/**
 * Loads the drug master and this doctor's favourites once per visit ask (cai-64).
 * The order catalog is already in memory. A failed load keeps the short-form seed.
 * Nothing here is logged.
 */

import { searchDrugs } from '../drug-master-service';
import { listDoctorDrugFavorites } from '../doctor-drug-favorites-service';
import type { DrugSearchResult } from '../../types/drug-master';
import {
  type CatalogMedicine,
  type CatalogStrength,
  type NameCatalogs,
  defaultNameCatalogs,
  mergeMedicines,
} from './name-catalog';

function parseStrength(raw: string | null): { value: number; unit: CatalogStrength['unit'] } | null {
  if (!raw) return null;
  const match = raw.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(mg|g|mcg|iu|%|pct)?$/);
  if (!match) return null;
  const unit = match[2] === '%' || match[2] === 'pct' ? 'pct' : match[2];
  if (unit !== 'mg' && unit !== 'g' && unit !== 'mcg' && unit !== 'iu' && unit !== 'pct') return null;
  return { value: Number(match[1]), unit };
}

export function medicineFromDrug(row: DrugSearchResult): CatalogMedicine {
  const terms = [row.generic_name, ...(row.brand_names ?? [])]
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
  const parsed = parseStrength(row.strength);
  const strengths: CatalogStrength[] = [];
  if (parsed) {
    for (const brand of row.brand_names ?? []) {
      const term = `${brand} ${parsed.value}`.trim().toLowerCase();
      strengths.push({ term, value: parsed.value, unit: parsed.unit });
    }
    strengths.push({ term: `${row.generic_name} ${parsed.value}`.trim().toLowerCase(), value: parsed.value, unit: parsed.unit });
  }
  return { name: row.generic_name.trim(), terms, strengths };
}

/** No doctor id means no favourites. The live eval uses that, so it reads the shared drug list only. */
export async function loadVisitCatalogs(doctorId: string | null, correlationId: string): Promise<NameCatalogs> {
  const base = defaultNameCatalogs();
  try {
    const drugs = await searchDrugs('');
    const medicines = mergeMedicines(base.medicines, drugs.map(medicineFromDrug));
    let favourites: string[] = [];
    try {
      const rows = doctorId ? await listDoctorDrugFavorites(correlationId, doctorId) : [];
      favourites = rows
        .map((row) => row.template.medicineName.trim() || row.name.trim())
        .filter((name) => name.length > 0);
    } catch {
      favourites = [];
    }
    return { ...base, medicines, favourites };
  } catch {
    return base;
  }
}
