import { describe, expect, it } from '@jest/globals';

import { clearHaloSenseAccountData } from '../../../../src/services/account-deletion-pii-scrub';
import { HALO_SENSE_AGREEMENT_VERSION } from '../../../../src/services/liora/agreement';
import { askHaloSense, withdrawHaloSense } from '../../../../src/services/liora/ask';
import {
  addHaloSenseNote,
  clearHaloSenseNotes,
  deleteHaloSenseNote,
  editHaloSenseNote,
  HALO_SENSE_NOTE_AGREE,
  HALO_SENSE_NOTE_CAP,
  HALO_SENSE_NOTE_COUNT,
  HALO_SENSE_NOTE_DUPLICATE,
  HALO_SENSE_NOTE_HEALTH,
  HALO_SENSE_NOTE_PATIENT,
  HALO_SENSE_NOTE_PRIVATE,
  listHaloSenseNotes,
  notesTextForSkill,
  type HaloSenseNoteAudit,
} from '../../../../src/services/liora/notes';
import { lioraAskProviders, lioraProviders, lioraSkills } from '../../../../src/services/liora/registry';
import { prepareLioraAsk } from '../../../../src/services/liora/rules';
import { createMemoryLioraStore } from '../../../../src/services/liora/store';
import { ForbiddenError, ValidationError } from '../../../../src/utils/errors';

const NOW = new Date('2026-11-25T12:00:00.000Z');
const KEPT = 'I mostly post in Hindi for young parents';

function kit(names: string[] = []) {
  const store = createMemoryLioraStore();
  const audits: HaloSenseNoteAudit[] = [];
  let next = 0;
  const deps = {
    store,
    enabled: true,
    now: () => NOW,
    names: async () => ({ names, cueNames: [] as string[], available: true }),
    audit: async (event: HaloSenseNoteAudit) => {
      audits.push(event);
    },
    newId: () => {
      next += 1;
      return `00000000-0000-4000-8000-${String(next).padStart(12, '0')}`;
    },
  };
  return { store, audits, deps };
}

async function agree(store: ReturnType<typeof createMemoryLioraStore>, doctorId = 'doctor-a'): Promise<void> {
  await store.saveAgreement(doctorId, HALO_SENSE_AGREEMENT_VERSION, NOW.toISOString());
}

describe('halo sense notes', () => {
  it('saves a note for one doctor and hides it from the other', async () => {
    const { store, audits, deps } = kit();
    await agree(store);
    const saved = await addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: KEPT }, deps);
    expect(saved.note.text).toBe(KEPT);
    expect((await listHaloSenseNotes('doctor-a', deps)).notes).toHaveLength(1);
    expect((await listHaloSenseNotes('doctor-b', deps)).notes).toHaveLength(0);
    await expect(
      deleteHaloSenseNote({ doctorId: 'doctor-b', correlationId: 'c1', id: saved.note.id }, deps)
    ).rejects.toThrow('That note is not here.');
    expect((await listHaloSenseNotes('doctor-a', deps)).notes).toHaveLength(1);
    expect(JSON.stringify(audits)).not.toContain('Hindi');
    expect(audits[0]).toMatchObject({ action: 'liora_note_save', doctorId: 'doctor-a', noteId: saved.note.id });
    expect(audits[0]).not.toHaveProperty('text');
  });

  it('refuses a dummy patient name, a patient line, and a health line', async () => {
    const named = kit(['Meera']);
    await agree(named.store);
    await expect(
      addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: 'Meera likes short Reels' }, named.deps)
    ).rejects.toThrow(HALO_SENSE_NOTE_PRIVATE);
    expect((await listHaloSenseNotes('doctor-a', named.deps)).notes).toHaveLength(0);

    const plain = kit();
    await agree(plain.store);
    await expect(
      addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: 'my patient felt better' }, plain.deps)
    ).rejects.toThrow(HALO_SENSE_NOTE_PATIENT);
    await expect(
      addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: 'I have diabetes' }, plain.deps)
    ).rejects.toThrow(HALO_SENSE_NOTE_HEALTH);
    expect((await listHaloSenseNotes('doctor-a', plain.deps)).notes).toHaveLength(0);
  });

  it('lets a doctor delete without an agreement, and refuses a save until they agree', async () => {
    const { store, deps } = kit();
    await store.addNote('doctor-a', { id: '00000000-0000-4000-8000-000000000099', text: KEPT, updatedAt: NOW.toISOString() });
    await deleteHaloSenseNote(
      { doctorId: 'doctor-a', correlationId: 'c1', id: '00000000-0000-4000-8000-000000000099' },
      deps
    );
    expect((await listHaloSenseNotes('doctor-a', deps)).notes).toHaveLength(0);
    await expect(addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: KEPT }, deps)).rejects.toBeInstanceOf(
      ForbiddenError
    );
    await expect(addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: KEPT }, deps)).rejects.toThrow(
      HALO_SENSE_NOTE_AGREE
    );
  });

  it('clears notes on withdraw and keeps the profile', async () => {
    const { store, deps } = kit();
    await agree(store);
    await store.saveProfile('doctor-a', { city: 'Pune', languages: ['English'], claims: [] });
    await addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: KEPT }, deps);
    await withdrawHaloSense('doctor-a', { store, enabled: true, now: () => NOW });
    expect((await listHaloSenseNotes('doctor-a', deps)).notes).toHaveLength(0);
    expect(await store.getProfile('doctor-a')).toMatchObject({ city: 'Pune', languages: ['English'] });
  });

  it('edits one note, refuses a duplicate, and stops at the cap', async () => {
    const { deps } = kit();
    await agree(deps.store);
    const first = await addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: KEPT }, deps);
    const second = await addHaloSenseNote(
      { doctorId: 'doctor-a', correlationId: 'c1', text: 'I post twice a week' },
      deps
    );
    await expect(
      editHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', id: second.note.id, text: KEPT }, deps)
    ).rejects.toThrow(HALO_SENSE_NOTE_DUPLICATE);
    const edited = await editHaloSenseNote(
      { doctorId: 'doctor-a', correlationId: 'c1', id: first.note.id, text: 'I post in Hindi for young parents' },
      deps
    );
    expect(edited.note.text).toBe('I post in Hindi for young parents');

    await clearHaloSenseNotes({ doctorId: 'doctor-a', correlationId: 'c1' }, deps);
    for (let index = 0; index < HALO_SENSE_NOTE_COUNT; index += 1) {
      await addHaloSenseNote(
        { doctorId: 'doctor-a', correlationId: 'c1', text: `I post about topic ${index + 1}` },
        deps
      );
    }
    await expect(
      addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: 'I post about one more topic' }, deps)
    ).rejects.toThrow(HALO_SENSE_NOTE_CAP);
  });

  it('account deletion clears notes and the profile', async () => {
    const seen: string[] = [];
    await clearHaloSenseAccountData('doctor-a', {
      from(table) {
        return {
          delete: () => ({
            eq: async (_column, id) => {
              seen.push(`${table}:${id}`);
              return { error: null };
            },
          }),
        };
      },
    });
    expect(seen).toEqual(['liora_notes:doctor-a', 'liora_profiles:doctor-a', 'liora_ratings:doctor-a']);
  });

  it('stays off when the switch is off', async () => {
    const { deps } = kit();
    await expect(listHaloSenseNotes('doctor-a', { ...deps, enabled: false })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('gives a note to the coach and the writing skill, and not to app help', async () => {
    const { store, deps } = kit();
    await agree(store);
    await addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: KEPT }, deps);
    const help = await lioraAskProviders({
      doctorId: 'doctor-a',
      correlationId: 'c1',
      store,
      skills: lioraSkills,
      pageKey: '/dashboard/settings',
    });
    expect(help.notes).toBeUndefined();
    const preparedHelp = prepareLioraAsk({
      skills: lioraSkills,
      pageKey: '/dashboard/settings',
      question: 'Where do I set my fee?',
      earlier: [],
      providers: { ...lioraProviders(), notes: () => KEPT },
    });
    expect(preparedHelp.ok).toBe(true);
    if (!preparedHelp.ok) return;
    expect(preparedHelp.dataClasses).not.toContain('notes');
    expect(preparedHelp.prompt).not.toContain('young parents');

    const coach = await lioraAskProviders({
      doctorId: 'doctor-a',
      correlationId: 'c1',
      store,
      skills: lioraSkills,
      pageKey: '/dashboard/social',
    });
    const noteText = coach.notes?.({ pageKey: '/dashboard/social', pageKind: 'content', pageName: 'Social' });
    expect(noteText).toContain(KEPT);
    const prepared = prepareLioraAsk({
      skills: lioraSkills,
      pageKey: '/dashboard/social',
      question: 'what should I post',
      earlier: [],
      providers: { ...lioraProviders(), profile: () => null, board: () => null, notes: () => noteText ?? null },
    });
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.dataClasses).toContain('notes');
    expect(prepared.prompt).toContain(KEPT);

    await store.addNote('doctor-a', {
      id: '00000000-0000-4000-8000-000000000077',
      text: 'Meera likes short Reels',
      updatedAt: NOW.toISOString(),
    });
    const hidden = await notesTextForSkill('doctor-a', 'c1', {
      ...deps,
      names: async () => ({ names: ['Meera'], cueNames: [], available: true }),
    });
    expect(hidden ?? '').not.toContain('Meera');
    expect(hidden).toContain(KEPT);
  });

  it('refuses an ask agreed on the old wording', async () => {
    const { store } = kit();
    await store.saveAgreement('doctor-a', '2026-11-18', NOW.toISOString());
    await expect(
      askHaloSense(
        {
          doctorId: 'doctor-a',
          correlationId: 'c-old',
          question: 'Where do I set my fee?',
          pageKey: '/dashboard/settings',
        },
        { store, enabled: true, now: () => NOW }
      )
    ).rejects.toThrow('Agree before asking AxoAid.');
  });

  it('does not keep a refused line in the audit', async () => {
    const { audits, deps } = kit(['Meera']);
    await agree(deps.store);
    await expect(
      addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: 'Meera likes short Reels' }, deps)
    ).rejects.toBeInstanceOf(ValidationError);
    expect(audits).toEqual([]);
  });

  it('proposes one note and drops a patient line, a repeat, and a note already saved', async () => {
    const { store, deps } = kit(['Meera']);
    await agree(store);
    const askAudits: Record<string, unknown>[] = [];
    const scripts = [
      JSON.stringify({ kind: 'text', text: 'Got it.', note: 'Meera likes short Reels' }),
      JSON.stringify({ kind: 'text', text: 'I will not keep that.', note: 'my patient felt better' }),
      JSON.stringify({ kind: 'text', text: 'I will lean on that.', note: KEPT }),
      JSON.stringify({ kind: 'text', text: 'I will lean on that.', note: KEPT }),
      JSON.stringify({ kind: 'text', text: 'I will lean on that.', note: KEPT }),
      JSON.stringify({ kind: 'text', text: 'Fees are on Pricing.', note: KEPT }),
      JSON.stringify({ kind: 'draft', text: 'Here is a caption.', draft: 'Dry hands need a simple routine.', note: 'I post twice a week' }),
    ];
    let cursor = 0;
    const askDeps = {
      store,
      enabled: true,
      now: () => NOW,
      skills: lioraSkills,
      providers: { ...lioraProviders(), profile: () => null, board: () => null, notes: () => null },
      patientNames: deps.names,
      isPaying: async () => true,
      audit: async (metadata: Record<string, unknown>) => {
        askAudits.push(metadata);
      },
      callModel: async () => ({
        text: scripts[cursor++] ?? '{}',
        tokensSent: 1,
        tokensReceived: 1,
      }),
    };
    const input = {
      doctorId: 'doctor-a',
      correlationId: 'c-note',
      pageKey: '/dashboard/social',
    };
    const named = await askHaloSense({ ...input, question: 'She likes short Reels' }, askDeps);
    expect(named.reply.text).toBe('Got it.');
    expect(named.reply.note).toBeUndefined();
    const patient = await askHaloSense({ ...input, question: 'Remember that my patient felt better' }, askDeps);
    expect(patient.reply.note).toBeUndefined();
    const offered = await askHaloSense({ ...input, question: KEPT }, askDeps);
    expect(offered.reply.note).toBe(KEPT);
    expect((await listHaloSenseNotes('doctor-a', deps)).notes).toHaveLength(0);
    const repeat = await askHaloSense(
      {
        ...input,
        question: 'Same as before',
        earlier: [{ role: 'assistant', text: `I will lean on that.\nProposed: ${KEPT}` }],
      },
      askDeps
    );
    expect(repeat.reply.note).toBeUndefined();
    await addHaloSenseNote({ doctorId: 'doctor-a', correlationId: 'c1', text: KEPT }, deps);
    const saved = await askHaloSense({ ...input, question: KEPT }, askDeps);
    expect(saved.reply.text).toBe('I will lean on that.');
    expect(saved.reply.note).toBeUndefined();
    const help = await askHaloSense(
      { ...input, question: 'Where do I set my fee?', pageKey: '/dashboard/settings' },
      askDeps
    );
    expect(help.reply.note).toBeUndefined();
    const draft = await askHaloSense(
      {
        ...input,
        question: 'Write a hook and caption',
        pageKey: '/dashboard/social/making',
        pageSummary: 'Title: Winter skin\nTopic: Dry hands\nFormat: reel\nNote: A short note.',
      },
      askDeps
    );
    expect(draft.reply.kind).toBe('draft');
    expect(draft.reply.note).toBe('I post twice a week');
    const logged = JSON.stringify(askAudits);
    expect(logged).not.toContain('Meera');
    expect(logged).not.toContain('young parents');
    expect(logged).not.toContain('twice a week');
  });
});
