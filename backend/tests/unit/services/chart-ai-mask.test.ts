/**
 * Chart parser mask (cai-46).
 * A capturing model double must not see a dummy name. Drugs and complaint
 * words stay. The same model payload still bounds to the same parser output.
 */

import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const getOpenAIClient = jest.fn();

jest.mock('../../../src/config/openai', () => ({
  getOpenAIClient: () => getOpenAIClient(),
  getOpenAIComplaintParseConfig: () => ({ model: 'gpt-test', maxTokens: 40, tier: 'default' }),
  getOpenAIMedicineParseConfig: () => ({ model: 'gpt-test', maxTokens: 40, tier: 'default' }),
  getOpenAIDiagnosisResolveConfig: () => ({ model: 'gpt-test', maxTokens: 40, tier: 'default' }),
  getOpenAIInvestigationResolveConfig: () => ({ model: 'gpt-test', maxTokens: 40, tier: 'default' }),
}));

jest.mock('../../../src/config/logger', () => ({
  logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

jest.mock('../../../src/utils/audit-logger', () => ({
  logAIClassification: jest.fn(async () => undefined),
}));

jest.mock('../../../src/services/diagnosis-catalog-service', () => ({
  searchDiagnosisCatalog: jest.fn(async () => []),
}));

import { logAIClassification } from '../../../src/utils/audit-logger';
import { parseComplaintWithAI } from '../../../src/services/complaint-parse-service';
import { parseMedicineWithAI } from '../../../src/services/medicine-parse-service';
import {
  resolveDiagnosisWithAI,
  type DiagnosisCatalogSearchFn,
} from '../../../src/services/diagnosis-resolver-service';
import { resolveInvestigationWithAI } from '../../../src/services/investigation-resolver-service';
import { maskChartModelInput } from '../../../src/services/chart-ai/mask-input';
import type { PatientNameBook } from '../../../src/services/liora/patient-names';
import { CHART_MASK_SENTENCES } from '../../fixtures/chart-mask-sentences';

const audit = logAIClassification as jest.MockedFunction<typeof logAIClassification>;

const NAMES = [...new Set(CHART_MASK_SENTENCES.flatMap((row) => row.hide))].filter(
  (name) => !name.includes('@') && !/^\d+$/.test(name),
);

function patientNames(): Promise<PatientNameBook> {
  return Promise.resolve({ names: NAMES, cueNames: [], available: true });
}

const deps = { doctorId: 'doctor-1', patientNames };

const complaintSpec = [{ key: 'duration', label: 'Duration', type: 'duration' as const }];

const catalog: DiagnosisCatalogSearchFn = async () => [
  {
    id: 'row-1',
    code: 'MG31',
    title: 'Fever',
    synonyms: [],
    chapter: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
];

function withoutNames(text: string, hide: readonly string[]): string {
  const sorted = [...hide].sort((a, b) => b.length - a.length);
  let out = text;
  for (const name of sorted) {
    const body = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(body, 'gi'), '');
  }
  return out.replace(/\s+/g, ' ').trim();
}

beforeEach(() => {
  getOpenAIClient.mockReset();
  audit.mockClear();
});

describe('maskChartModelInput', () => {
  it('hides a dummy name and keeps a drug that is also on the name list', async () => {
    const result = await maskChartModelInput(
      'Priya ko fever, Crocin 650 and Pan 40, pain in chest',
      'doctor-1',
      'cid',
      {
        patientNames: async () => ({
          names: ['Priya', 'Crocin', 'Fever', 'Pan', 'Chest'],
          cueNames: [],
          available: true,
        }),
      },
    );

    expect(result.text.toLowerCase()).not.toContain('priya');
    expect(result.text).toContain('Crocin');
    expect(result.text.toLowerCase()).toContain('fever');
    expect(result.text).toContain('Pan');
    expect(result.text.toLowerCase()).toContain('chest');
    expect(result.text).toContain('650');
    expect(result.audit.mask_person).toBeGreaterThan(0);
    expect(result.audit.mask_list_ready).toBe(true);
    expect(JSON.stringify(result.audit)).not.toContain('Priya');
  });
});

describe('maskChartModelInput: a complaint keeps its meaning', () => {
  const mask = async (text: string): Promise<string> =>
    (await maskChartModelInput(text, 'doctor-1', 'cid', { patientNames })).text;

  it.each([
    'pain in left leg 3 days',
    'numbness in both hands',
    'pain in upper abdomen',
    'burning in soles',
    'tingling in fingers',
    'difficulty in breathing',
    'difficulty in swallowing',
    'cough at night',
    'pain at rest',
    'blood in stool 2 days',
    'stiffness in morning',
    'itching in private parts',
    'Fever, Sneezing, Severe headache',
    'Bukhar, Zukam',
    'ghutne me dard 3 din se',
  ])('%s reaches the model as written', async (text) => {
    expect(await mask(text)).toBe(text);
  });

  it('still hides a name, a town and a number next to them', async () => {
    const text = await mask('Priya Sharma from Rohtak, pain in left leg at night, 9876543210');
    expect(text).toContain('pain in left leg at night');
    expect(text).not.toMatch(/Priya|Sharma|Rohtak|9876543210/i);
  });
});

describe('chart parsers', () => {
  it('has 30 dictation fixtures', () => {
    expect(CHART_MASK_SENTENCES).toHaveLength(30);
  });

  it('never sends a dummy name, and the bounded output does not change', async () => {
    for (const row of CHART_MASK_SENTENCES) {
      const seen: { prompt: string; maskAudit?: Record<string, number | boolean> }[] = [];
      const capture = (payload: unknown) => async (args: {
        userPrompt: string;
        maskAudit?: Record<string, number | boolean>;
      }) => {
        seen.push({ prompt: args.userPrompt, maskAudit: args.maskAudit });
        return {
          content: JSON.stringify(payload),
          model: 'gpt-test',
          finishReason: 'stop' as const,
        };
      };
      const complaintRun = capture({
        complaints: [{ name: 'Fever', patch: { duration: '3 days' }, associated: [] }],
      });
      const medicineRun = capture({
        medicines: [{ name: 'Crocin', strengthValue: 650, strengthUnit: 'mg', frequencyCode: 'PRN' }],
      });
      const diagnosisRun = capture({ candidates: [{ term: 'Fever', confidence: 0.8 }] });
      const investigationRun = capture({ candidates: [{ term: 'CBC', confidence: 0.9 }] });

      const bare = withoutNames(row.text, row.hide);
      const [complaint, complaintBare, medicine, medicineBare, diagnosis, diagnosisBare, investigation, investigationBare] =
        await Promise.all([
          parseComplaintWithAI({ text: row.text, fieldSpec: complaintSpec }, row.id, { ...deps, runLlm: complaintRun }),
          parseComplaintWithAI({ text: bare, fieldSpec: complaintSpec }, `${row.id}-bare`, { ...deps, runLlm: complaintRun }),
          parseMedicineWithAI({ text: row.text }, row.id, { ...deps, runLlm: medicineRun }),
          parseMedicineWithAI({ text: bare }, `${row.id}-bare`, { ...deps, runLlm: medicineRun }),
          resolveDiagnosisWithAI({ text: row.text }, row.id, { ...deps, runLlm: diagnosisRun, searchCatalog: catalog }),
          resolveDiagnosisWithAI({ text: bare }, `${row.id}-bare`, { ...deps, runLlm: diagnosisRun, searchCatalog: catalog }),
          resolveInvestigationWithAI({ text: row.text }, row.id, { ...deps, runLlm: investigationRun }),
          resolveInvestigationWithAI({ text: bare }, `${row.id}-bare`, { ...deps, runLlm: investigationRun }),
        ]);

      expect(seen).toHaveLength(8);
      for (const hit of seen) {
        const sent = hit?.prompt ?? '';
        const lowered = sent.toLowerCase();
        for (const secret of row.hide) {
          if (lowered.includes(secret.toLowerCase())) {
            throw new Error(`${row.id} sent a dummy identifier in: ${sent}`);
          }
        }
        for (const word of row.keep) {
          if (!sent.includes(word)) {
            throw new Error(`${row.id} dropped "${word}" from: ${sent}`);
          }
        }
        expect(hit?.maskAudit?.mask_person).toEqual(expect.any(Number));
        expect(hit?.maskAudit?.mask_list_ready).toBe(true);
        expect(JSON.stringify(hit?.maskAudit)).not.toContain(row.hide[0] ?? '');
      }

      expect(complaint).toEqual(complaintBare);
      expect(medicine).toEqual(medicineBare);
      expect(diagnosis).toEqual(diagnosisBare);
      expect(investigation).toEqual(investigationBare);
      expect(complaint.complaints[0]?.name).toBe('Fever');
      expect(medicine.medicines[0]?.name).toBe('Crocin');
      expect(diagnosis.suggestions[0]?.code).toBe('MG31');
      expect(investigation.candidates[0]?.term).toBe('CBC');
    }
  });

  it('writes mask counts on the real model audit for each parser', async () => {
    const create = jest.fn(async () => ({
      choices: [{ message: { content: '{"complaints":[],"medicines":[],"candidates":[]}' }, finish_reason: 'stop' }],
      usage: { total_tokens: 6 },
    }));
    getOpenAIClient.mockReturnValue({ chat: { completions: { create } } });

    const text = 'Priya has fever and needs Crocin 650';
    const names = {
      patientNames: async () => ({
        names: ['Priya', 'Crocin', 'Fever'],
        cueNames: [],
        available: true,
      }),
    };

    await parseComplaintWithAI({ text, fieldSpec: complaintSpec }, 'audit-c', { doctorId: 'doctor-1', ...names });
    await parseMedicineWithAI({ text }, 'audit-m', { doctorId: 'doctor-1', ...names });
    await resolveDiagnosisWithAI({ text }, 'audit-d', { doctorId: 'doctor-1', ...names, searchCatalog: catalog });
    await resolveInvestigationWithAI({ text }, 'audit-i', { doctorId: 'doctor-1', ...names });

    expect(create).toHaveBeenCalledTimes(4);
    for (const call of create.mock.calls as unknown as [{ messages: { content: string }[] }][]) {
      const user = call[0].messages[1]?.content ?? '';
      expect(user.toLowerCase()).not.toContain('priya');
      expect(user).toContain('Crocin');
      expect(user.toLowerCase()).toContain('fever');
    }

    expect(audit).toHaveBeenCalledTimes(4);
    for (const call of audit.mock.calls as unknown as [{
      maskAudit?: Record<string, number | boolean>;
      redactionApplied?: boolean;
    }][]) {
      const row = call[0];
      expect(row.maskAudit?.mask_person).toBeGreaterThan(0);
      expect(row.redactionApplied).toBe(true);
      expect(JSON.stringify(row)).not.toContain('Priya');
      expect(JSON.stringify(row)).not.toContain('Crocin');
    }
  });
});
