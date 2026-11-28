import { describe, expect, it } from '@jest/globals';

import { checkReplySentence, visitReplyContext } from '../../../../src/services/chart-ai/clinical-reply-check';
import { VisitSentenceHold, readVisitTextField } from '../../../../src/services/liora/visit-stream';

const clinical = visitReplyContext({ question: 'What should I give?', bundle: 'Writable: yes' });

function allow(sentence: string): boolean {
  return checkReplySentence(sentence, clinical).ok;
}

function feed(raw: string): string {
  const hold = new VisitSentenceHold(allow);
  let shown = '';
  for (let index = 0; index < raw.length; index += 5) {
    shown += hold.push(raw.slice(index, index + 5));
  }
  shown += hold.end();
  return shown;
}

describe('visit sentence stream', () => {
  it('sends a finished sentence and keeps the operations out of the words', () => {
    const raw = JSON.stringify({
      text: 'Good, thanks. Tell me what you decide.',
      turnType: 'chat',
      operations: '[{"op":"add","section":"medicines","value":{"name":"Azithromycin"}}]',
      undo: false,
    });
    const shown = feed(raw);
    expect(shown).toContain('Good, thanks.');
    expect(shown).toContain('Tell me what you decide.');
    expect(shown).not.toContain('Azithromycin');
    expect(shown).not.toContain('operations');
    expect(shown).not.toContain('turnType');
  });

  it('never emits a sentence that trips the check', () => {
    const raw = JSON.stringify({
      text: 'Good, thanks. This could be viral. Tell me what you decide.',
      turnType: 'clinical question',
      operations: '[]',
      undo: false,
    });
    const shown = feed(raw);
    expect(shown).toContain('Good, thanks.');
    expect(shown).toContain('Tell me what you decide.');
    expect(shown).not.toContain('could be');
    expect(shown).not.toContain('viral');
  });

  it('reads an unfinished text field without the rest of the object', () => {
    const partial = '{"text":"Fever for 3 days.';
    expect(readVisitTextField(partial)).toEqual({ value: 'Fever for 3 days.', closed: false });
    expect(readVisitTextField(`${partial}","operations":"[]"}`)?.closed).toBe(true);
  });
});
