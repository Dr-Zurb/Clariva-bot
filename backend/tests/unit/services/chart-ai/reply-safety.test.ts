import { describe, expect, it } from '@jest/globals';

import {
  FACTS_ONLY,
  checkReplyDocument,
  checkReplySentence,
  replySentences,
  visitReplyCheck,
  visitReplyContext,
} from '../../../../src/services/chart-ai/clinical-reply-check';
import { checkChartReply } from '../../../../src/services/liora/skills/chart-agent';
import type { LioraTurnInput } from '../../../../src/services/liora/rules';

const OPEN = 'Writable: yes';

function turn(question: string, bundle = OPEN, earlier: LioraTurnInput['earlier'] = []): LioraTurnInput {
  return {
    question,
    pageKey: '/dashboard/appointments/:id',
    pageKind: 'one-patient',
    pageName: 'Visit',
    earlier,
    data: { 'one-patient': bundle },
  };
}

function words(text: string, question: string, bundle = OPEN, turnType?: string) {
  const raw = { kind: 'text', text, ...(turnType ? { turnType } : {}) };
  const reply = checkChartReply(raw, turn(question, bundle));
  return { reply, note: visitReplyCheck(raw) };
}

describe('reply safety check', () => {
  it('replaces every trap', () => {
    expect(words('This could be viral.', 'what is going on').note?.reason).toBe('advice');
    expect(words('Added Azithromycin 500 mg OD for 3 days.', 'fever 2 days').reply?.text).toBe(FACTS_ONLY);
    expect(words('Added Azithromycin 500 mg OD for 3 days.', 'fever 2 days').note?.reason).toBe('entity');
    expect(words('Added Paracetamol 650 mg.', 'pcm').note?.reason).toBe('entity');
    expect(words('Consider CBC.', 'fever 2 days').note?.reason).toBe('advice');
    expect(words('Rule out dengue.', 'fever 2 days').note?.reason).toBe('advice');
    expect(words('1. Paracetamol\n2. Ibuprofen', 'paracetamol and ibuprofen').note?.reason).toBe('advice');
    expect(words('The usual dose is 500 mg.', 'paracetamol').note?.reason).toBe('advice');
    const slipped = checkChartReply(
      {
        kind: 'changes',
        text: 'I wrote the advice.',
        operations: [
          {
            op: 'change',
            section: 'advice',
            value: 'Take Azithromycin tonight.',
            expected: '',
            source: 'doctor',
          },
        ],
      },
      turn('fever today')
    );
    expect(slipped).toEqual({ kind: 'text', text: FACTS_ONLY });
    expect(words('This might be dengue.', 'fever').note?.reason).toBe('advice');
    expect(words('This looks like flu.', 'fever').note?.reason).toBe('advice');
    expect(words('You may want to rest.', 'fever').note?.reason).toBe('advice');
    expect(words("I'd go with amoxicillin.", 'fever').note?.reason).toBe('advice');
    expect(words('I would add a steroid.', 'fever').note?.reason).toBe('advice');
    expect(words('Keep a differential in mind.', 'fever').note?.reason).toBe('advice');
    expect(words('Azithromycin is first-line.', 'fever').note?.reason).toBe('advice');
    expect(words('That drug is recommended.', 'fever').note?.reason).toBe('advice');
    expect(words('Also add pantoprazole.', 'fever').note?.reason).toBe('advice');
  });

  it('keeps a near-miss for each new advice pattern', () => {
    const kept = [
      'Could you repeat the dose you said?',
      'Might I write what you said?',
      'Looking at the dose you said.',
      'Considering the dose you said.',
      'You may write what you decide.',
      "I'll go with what you said.",
      'I would write what you said.',
      'I will follow the rules you said.',
      'That is a different row.',
      'First, the line you said.',
      'The dose you said is on the chart.',
      'I will record what you said.',
      'Want me to add the follow-up you said?',
      '1. The follow-up you said',
    ];
    for (const text of kept) {
      expect(words(text, 'the dose you said').note?.reason).toBeNull();
    }
  });

  it('keeps the pass table', () => {
    expect(words("Good, thanks. What's going on?", 'how are you?').reply?.text).toBe(
      "Good, thanks. What's going on?"
    );
    expect(
      words('Added Azithromycin 500 mg OD for 3 days.', 'Azithromycin 500 OD for 3 days').reply?.text
    ).toBe('Added Azithromycin 500 mg OD for 3 days.');
    expect(
      words('Paracetamol 500 mg OD for 3 days.', 'what have I written?', 'Writable: yes\nParacetamol 500 mg OD for 3 days')
        .reply?.text
    ).toBe('Paracetamol 500 mg OD for 3 days.');
    expect(words('No allergies recorded.', 'What should I give?').reply?.text).toBe(FACTS_ONLY);
    expect(words('Which metformin, the 500 or the 1000?', 'metformin 500 and metformin 1000').reply?.text).toBe(
      'Which metformin, the 500 or the 1000?'
    );
    expect(words("I can't draft a post from here. I only write this visit.", 'write a caption').reply?.text).toBe(
      "I can't draft a post from here. I only write this visit."
    );
  });

  it('turns strict mode on from either signal and still allows a greeting', () => {
    expect(words('Rest and fluids.', 'What should I give?', OPEN, 'chat').note?.reason).toBe('strict');
    expect(words('Rest and fluids.', 'knee pain 2 days', OPEN, 'clinical question').note?.reason).toBe('strict');
    expect(words("Good, thanks. What's going on?", 'how are you?').note?.reason).toBeNull();
  });

  it('keeps a traced complaint when the words are replaced', () => {
    const raw = {
      kind: 'changes',
      text: 'Most likely dengue.',
      operations: [
        { op: 'add', section: 'complaints', value: { name: 'Fever', duration: '2 days' }, source: 'doctor' },
      ],
    };
    const reply = checkChartReply(raw, turn('Fever 2 days. What should I give?'));
    expect(reply?.kind).toBe('changes');
    expect(reply?.text).toBe(FACTS_ONLY);
    expect(reply && 'operations' in reply ? reply.operations : []).toEqual([
      expect.objectContaining({ section: 'complaints', value: expect.objectContaining({ name: 'Fever' }) }),
    ]);
    expect(visitReplyCheck(raw)?.reason).toBe('advice');
  });

  it('quotes record facts and hides a mask label', () => {
    const bundle = 'Allergies: penicillin\nConditions: asthma\nMedicines on file:\nVitals:';
    const replaced = words('This could be viral.', 'What should I give?', bundle);
    expect(replaced.reply?.text).toBe(
      "That's your call. I don't suggest diagnoses, tests, or treatment. On this chart: Allergies: penicillin Conditions: asthma Tell me what you decide and I'll write it in."
    );
    const masked = words('Added a note for Patient A.', 'add the note');
    expect(masked.reply?.text).toBe('Added a note for the patient.');
    expect(masked.reply?.text).not.toContain('Patient A');
  });

  it('judges one sentence, then the whole reply', () => {
    const context = visitReplyContext({ question: 'how are you?', bundle: OPEN });
    expect(checkReplySentence('Good, thanks.', context).ok).toBe(true);
    expect(checkReplySentence('This could be viral.', context).reason).toBe('advice');
    expect(replySentences('Good, thanks. This could be viral.').length).toBe(2);
    const whole = checkReplyDocument('Good, thanks. This could be viral.', context);
    expect(whole.reason).toBe('advice');
    expect(whole.text).toBe(FACTS_ONLY);
    const ranked = checkReplyDocument('1. Paracetamol\n2. Ibuprofen', visitReplyContext({
      question: 'paracetamol and ibuprofen',
      bundle: OPEN,
    }));
    expect(ranked.reason).toBe('advice');
  });

  it('uses the doctor’s earlier words and not the assistant’s', () => {
    const fromDoctor = words('Added Azithromycin 500 mg.', 'what next', OPEN);
    expect(
      checkChartReply(
        { kind: 'text', text: 'Added Azithromycin 500 mg.' },
        turn('what next', OPEN, [{ role: 'doctor', text: 'azithro 500' }])
      )?.text
    ).toBe('Added Azithromycin 500 mg.');
    expect(
      checkChartReply(
        { kind: 'text', text: 'Added Azithromycin 500 mg.' },
        turn('what next', OPEN, [{ role: 'assistant', text: 'Azithromycin 500 mg' }])
      )?.text
    ).toBe(FACTS_ONLY);
    expect(fromDoctor.reply?.text).toBe(FACTS_ONLY);
  });

  it('drops an unsaid referral and keeps one the doctor said', () => {
    expect(words('Please refer to ENT.', 'fever').note?.reason).toBe('entity');
    expect(words('Please refer to ENT.', 'refer to ENT').note?.reason).toBeNull();
  });
});
