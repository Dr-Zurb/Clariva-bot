import { describe, expect, it } from '@jest/globals';
import { claimWordsIn, neverClaim } from '../../../../src/services/liora/skills/never';
import { readIdeaTitles } from '../../../../src/services/liora/skills/idea-titles';
import { postingPlanPrompt, readPostingPlan } from '../../../../src/services/liora/skills/posting-plan';

describe('neverClaim', () => {
  it.each(['100% safe', 'Safe, 100%.', '100 percent safe', '20% off', '20 % off today', 'Discounts this week'])(
    'finds the claim in "%s"',
    (text) => {
      expect(neverClaim(text)).not.toBeNull();
    }
  );

  it.each(['1000 steps a day', 'Turn the lights off', 'The best time to walk'])('leaves "%s" alone', (text) => {
    expect(neverClaim(text)).toBeNull();
  });
});

describe('claimWordsIn', () => {
  it('names each word once', () => {
    expect(claimWordsIn('Guaranteed results. guaranteed!\nBest doctor in town')).toEqual(['Guaranteed', 'Best doctor']);
  });

  it('leaves questions, denials, and fees alone', () => {
    expect(claimWordsIn('Does oiling cure hair fall? There is no cure. Fees ₹500.')).toEqual([]);
    expect(claimWordsIn('Fees ₹500. 20% off this week.')).toEqual(['20% off']);
  });
});

describe('titles AxoAid suggests', () => {
  it('drops a title with a claim and keeps the rest', () => {
    const reply = { titles: ['Cure acne in a week', 'Winter skin', 'Dry lips'] };
    expect(readIdeaTitles(reply, 3, [])).toEqual(['Winter skin', 'Dry lips']);
    expect(readIdeaTitles(reply, 2, [])).toEqual(['Winter skin', 'Dry lips']);
  });

  it('gives none when every title makes a claim', () => {
    expect(readIdeaTitles({ titles: ['100% clear skin'] }, 1, [])).toBeNull();
  });
});

describe('a suggested posting plan', () => {
  it('keeps three topics, and blanks a line with a claim', () => {
    expect(
      readPostingPlan({
        topics: ['Acne', 'acne', ' Hair  fall. ', 'Guaranteed glow', 'Winter skin', 'Dandruff'],
        audience: 'Young adults',
        language: 'Hindi and English',
        postsPerWeek: 40,
        series: 'One cure a week',
      })
    ).toEqual({
      topics: ['Acne', 'Hair fall', 'Winter skin'],
      audience: 'Young adults',
      language: 'Hindi and English',
      postsPerWeek: 2,
      series: '',
    });
  });

  it('is nothing without a topic', () => {
    expect(readPostingPlan({ topics: ['x'.repeat(41)], audience: 'Parents' })).toBeNull();
    expect(readPostingPlan('text')).toBeNull();
  });

  it('asks with the profile and the month only', () => {
    const prompt = postingPlanPrompt({ profile: 'Specialty: Skin', month: 'December' });
    expect(prompt).toContain('Month: December\nProfile:\nSpecialty: Skin');
    expect(prompt).not.toMatch(/instagram (?:bio|numbers|captions)/i);
  });
});
