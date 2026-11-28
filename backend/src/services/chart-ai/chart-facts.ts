/**
 * Chart facts for one visit (cai-03, cai-55).
 * Doctor-scoped reads, then the chart mask. The text is not logged.
 */

import { getSupabaseAdminClient } from '../../config/database';
import { logger } from '../../config/logger';
import {
  listAllergies,
  listChronicConditions,
  listMedications,
  listVitals,
} from '../patient-chart-service';
import { evaluatePrescriptionWriteGuard } from '../prescription-write-guard';
import { listRxTemplates } from '../rx-template-service';
import { maskChartModelInput } from './mask-input';
import { formatChartFacts } from './chart-bundle';

export interface ChartFactsInput {
  doctorId: string;
  patientId: string;
  appointmentId: string;
  correlationId: string;
  zone: string;
  now?: Date;
}

function legacyFrequency(raw: string | null | undefined): string | null {
  const text = (raw ?? '').toUpperCase();
  if (/\b(SOS|PRN)\b/.test(text)) return 'PRN';
  if (/\b(BD|BID)\b/.test(text) || text.includes('TWICE')) return 'BID';
  if (/\b(TDS|TID)\b/.test(text)) return 'TID';
  if (/\b(QID)\b/.test(text)) return 'QID';
  if (/\b(OD)\b/.test(text)) return 'OD';
  if (/\b(HS|QHS)\b/.test(text)) return 'QHS';
  return null;
}

function strengthParts(dosage: string | null | undefined): { value: string; unit: string } | null {
  const match = (dosage ?? '').match(/(\d+(?:\.\d+)?)\s*(mg|g|mcg|iu|%)/i);
  if (!match) return null;
  const unit = match[2].toLowerCase() === '%' ? 'pct' : match[2].toLowerCase();
  return { value: match[1], unit };
}

function clip(value: string, max: number): string {
  const text = value.trim();
  if (text.length <= max) return text;
  return text.slice(0, max);
}

export async function buildChartFacts(input: ChartFactsInput): Promise<string> {
  const header = { writable: false, lockReason: 'undetermined', allergies: [] as string[], conditions: [] as string[], medicines: [] as string[], vitals: '', templates: [] as string[], lastVisit: [] as string[] };
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) return formatChartFacts(header);

    const appointment = await admin
      .from('appointments')
      .select('status')
      .eq('id', input.appointmentId)
      .eq('doctor_id', input.doctorId)
      .maybeSingle();
    const prescription = await admin
      .from('prescriptions')
      .select('id, superseded_by_id, issued_at, attested_at')
      .eq('appointment_id', input.appointmentId)
      .eq('doctor_id', input.doctorId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const status = typeof appointment.data?.status === 'string' ? appointment.data.status : '';
    const guard = evaluatePrescriptionWriteGuard({
      supersededById: prescription.data?.superseded_by_id ?? null,
      issuedAt: prescription.data?.issued_at ?? null,
      attestedAt: prescription.data?.attested_at ?? null,
      appointmentStatus: status,
      now: input.now ?? new Date(),
      timezone: input.zone || 'Asia/Kolkata',
    });
    header.writable = guard.ok;
    header.lockReason = guard.ok ? '' : guard.reason;

    const [allergies, conditions, medicines, vitals] = await Promise.all([
      listAllergies(input.patientId, input.correlationId, input.doctorId),
      listChronicConditions(input.patientId, input.correlationId, input.doctorId),
      listMedications(input.patientId, input.correlationId, input.doctorId),
      listVitals(input.patientId, input.correlationId, input.doctorId, 1),
    ]);
    header.allergies = allergies.map((row) => row.allergen).filter((item) => item.trim().length > 0).slice(0, 12);
    header.conditions = conditions.map((row) => row.condition).filter((item) => item.trim().length > 0).slice(0, 12);
    header.medicines = medicines.map((row) => row.drug_name).filter((item) => item.trim().length > 0).slice(0, 12);
    const latest = vitals[0];
    if (latest?.heart_rate != null) header.vitals = `hr ${latest.heart_rate}`;

    try {
      const templates = await listRxTemplates(input.correlationId, input.doctorId);
      header.templates = templates.slice(0, 8).map((row) => {
        const medicine = row.medicines_json?.[0];
        const strength = strengthParts(medicine?.dosage);
        const frequency = legacyFrequency(medicine?.frequencyCode ?? medicine?.frequency);
        const investigations = (row.investigations ?? '')
          .split(/[;\n]/)
          .map((item) => item.trim())
          .filter((item) => item.length > 0)
          .slice(0, 6);
        const complaint = row.cc ? clip(row.cc.split(/[,\n]/)[0] ?? '', 80) : '';
        return [
          'Template:',
          row.name,
          complaint ? `complaint: ${complaint}` : '',
          medicine?.medicineName ? `medicine: ${medicine.medicineName}` : '',
          strength ? `strength: ${strength.value}` : '',
          strength ? `unit: ${strength.unit}` : '',
          frequency ? `frequency: ${frequency}` : '',
          investigations.length > 0 ? `investigations: ${investigations.join('; ')}` : '',
        ]
          .filter((part) => part.length > 0)
          .join(' | ')
          .replace('Template: | ', 'Template: ');
      });
    } catch {
      header.templates = [];
    }

    const previous = await admin
      .from('prescriptions')
      .select('id')
      .eq('doctor_id', input.doctorId)
      .eq('patient_id', input.patientId)
      .neq('appointment_id', input.appointmentId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (previous.data?.id) {
      const rows = await admin
        .from('prescription_medicines')
        .select('medicine_name, dosage, frequency')
        .eq('prescription_id', previous.data.id)
        .order('sort_order', { ascending: true })
        .limit(8);
      header.lastVisit = (rows.data ?? []).flatMap((row) => {
        const name = typeof row.medicine_name === 'string' ? row.medicine_name.trim() : '';
        if (!name) return [];
        const strength = strengthParts(typeof row.dosage === 'string' ? row.dosage : null);
        const frequency = legacyFrequency(typeof row.frequency === 'string' ? row.frequency : null);
        return [[
          'Last visit:',
          `medicine: ${name}`,
          strength ? `strength: ${strength.value}` : '',
          strength ? `unit: ${strength.unit}` : '',
          frequency ? `frequency: ${frequency}` : '',
        ].filter((part) => part.length > 0).join(' | ').replace('Last visit: | ', 'Last visit: ')];
      });
    }

    const masked = await maskChartModelInput(formatChartFacts(header), input.doctorId, input.correlationId);
    return masked.text;
  } catch {
    logger.warn({ correlationId: input.correlationId }, 'Chart facts unavailable');
    return formatChartFacts(header);
  }
}
