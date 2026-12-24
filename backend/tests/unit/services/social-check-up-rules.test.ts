import { describe, expect, it } from '@jest/globals';
import {
  BIO_MAX,
  checkUp,
  composeBio,
  saysName,
  saysNumber,
  saysQualification,
  saysTopic,
} from '../../../src/services/social-check-up-rules';
import type { RegistrationFacts } from '../../../src/services/social-registration-line-service';
import type { CheckUpLine, InstagramAccount, InstagramPost, PostingPlan } from '../../../src/types/social-check-up';

const NOW = new Date('2026-12-24T06:00:00.000Z');
const daysAgo = (days: number): string => new Date(NOW.getTime() - days * 86_400_000).toISOString();

const FACTS: RegistrationFacts = {
  status: 'verified',
  name: 'Dr Asha Verma',
  number: 'PMC-00123',
  council: 'Punjab Medical Council',
  qualification: 'MBBS, MD (Dermatology)',
};
const PLAN: PostingPlan = {
  topics: ['Acne', 'Hair fall', 'Winter skin'],
  audience: 'Young adults',
  language: 'Hindi and English',
  postsPerWeek: 2,
  series: 'One skin myth a week',
  weeklyIdeas: true,
  paceSince: daysAgo(40),
  updatedAt: daysAgo(40),
};
const GOOD_BIO = 'Dr Asha Verma, M.D. Dermatology\nAcne and hair, explained simply\nReg. No. PMC 00123';

function posts(count: number, everyDays: number, change: Partial<InstagramPost> = {}, first = 1): InstagramPost[] {
  return Array.from({ length: count }, (_, at) => ({
    id: `p${at}`,
    postedAt: daysAgo(first + at * everyDays),
    isReel: true,
    permalink: `https://www.instagram.com/p/${at}/`,
    caption: 'Drink water before you feel thirsty.',
    ...change,
  }));
}

function account(change: Partial<InstagramAccount> = {}): InstagramAccount {
  return {
    username: 'dr.asha.demo',
    name: 'Skin with Asha',
    bio: GOOD_BIO,
    website: 'https://example.com',
    postCount: 30,
    posts: posts(30, 3),
    ...change,
  };
}

function run(change: Partial<Parameters<typeof checkUp>[0]> = {}): ReturnType<typeof checkUp> & {
  line: (id: CheckUpLine['id']) => CheckUpLine;
} {
  const result = checkUp({ account: account(), facts: FACTS, plan: PLAN, link: 'opens', now: NOW, ...change });
  return { ...result, line: (id) => result.lines.find((item) => item.id === id) as CheckUpLine };
}

describe('what a bio says', () => {
  it('finds a name with or without Dr, and with initials', () => {
    expect(saysName('DR. ASHA VERMA', 'Dr Asha Verma')).toBe(true);
    expect(saysName('Dr Asha', 'Dr Asha Verma')).toBe(false);
    expect(saysName('Drishti Rao | Skin', 'Dr Drishti Rao')).toBe(true);
    expect(saysName('Dr R K Sharma', 'Dr R.K. Sharma')).toBe(true);
  });

  it('finds a degree, and does not take the specialty for one', () => {
    expect(saysQualification('M.D. Skin', FACTS.qualification)).toBe(true);
    expect(saysQualification('I love dermatology', FACTS.qualification)).toBe(false);
  });

  it('finds the number, and not inside a phone number', () => {
    expect(saysNumber('Reg. No. 12345', '12345')).toBe(true);
    expect(saysNumber('Reg PMC/00123.', 'PMC-00123')).toBe(true);
    expect(saysNumber('Call 9812345678', '12345')).toBe(false);
  });

  it('finds a topic by its words', () => {
    expect(saysTopic('Talking about hair and why it falls', 'Hair fall')).toBe(true);
    expect(saysTopic('Skin care', 'Hair fall')).toBe(false);
  });
});

describe('checkUp', () => {
  it('has nothing to fix on a good page', () => {
    const result = run();
    expect(result.fixes).toEqual([]);
    expect(result).toMatchObject({ done: 9, total: 9 });
  });

  it('puts every missing part of the bio in one fix, with a bio to copy', () => {
    const result = run({ account: account({ bio: 'Skin doctor. 100% results guaranteed.' }) });
    expect(result.fixes[0]).toEqual({
      id: 'bio',
      title: 'Change your bio',
      detail:
        'Add your name, your qualification, your registration number and what you talk about. Take out “guaranteed” and “100%”.',
      bio: 'Dr Asha Verma, MBBS, MD (Dermatology)\nAcne, hair fall and winter skin, explained simply\nReg. No. PMC-00123, Punjab Medical Council',
      links: [],
    });
    expect(result.line('bio_claims')).toMatchObject({ state: 'todo', note: 'It says “guaranteed” and “100%”.' });
  });

  it('does not call an English name missing from a Hindi bio', () => {
    const result = run({ account: account({ name: '', bio: 'डॉ आशा वर्मा\nReg. No. PMC-00123' }) });
    expect(result.line('name').state).toBe('unknown');
    expect(result.line('subject').state).toBe('unknown');
    expect(result.line('registration').state).toBe('done');
    expect(result.fixes).toEqual([]);
  });

  it('asks a doctor who is not verified to get verified, and offers no bio', () => {
    const facts: RegistrationFacts = { ...FACTS, status: 'not_verified', name: '', number: '', council: '' };
    const result = run({ facts, account: account({ bio: 'Skin' }) });
    expect(result.fixes.map((fix) => [fix.id, fix.bio])).toEqual([
      ['bio', null],
      ['verify', null],
    ]);
    expect(result.line('name').state).toBe('unknown');
  });

  it('waits while a registration is being checked', () => {
    const facts: RegistrationFacts = { ...FACTS, status: 'in_review', name: '', number: '', council: '' };
    const result = run({ facts });
    expect(result.fixes).toEqual([]);
    expect(result.line('registration').state).toBe('unknown');
  });

  it('asks for the qualification when it was never typed', () => {
    const result = run({ facts: { ...FACTS, qualification: '' } });
    expect(result.fixes.map((fix) => fix.id)).toEqual(['qualification']);
  });

  it('is right for an empty account', () => {
    const result = run({ account: account({ bio: '', website: '', posts: [], postCount: 0 }), link: null });
    expect(result.fixes.map((fix) => fix.title)).toEqual([
      'Change your bio',
      'You have not posted yet',
      'Your page has no link',
    ]);
    expect(result.line('reels')).toMatchObject({ state: 'unknown' });
    expect(result.line('caption_claims')).toMatchObject({ state: 'unknown', note: 'You have not posted yet.' });
  });

  it('gives the days since the last post, and not the pace as well', () => {
    const result = run({ account: account({ posts: posts(12, 5, {}, 24) }) });
    expect(result.fixes.map((fix) => fix.title)).toEqual(['Your last post was 24 days ago']);
    expect(result.fixes[0]?.detail).toBe(
      'Your plan is 2 posts a week. A steady pace is easier to keep than a burst.'
    );
    expect(run({ account: account({ posts: posts(12, 5, {}, 6) }) }).line('recent').state).toBe('done');
    expect(run({ account: account({ posts: posts(12, 5, {}, 7) }) }).line('recent').state).toBe('todo');
  });

  it('judges the pace only once the plan is four weeks old', () => {
    const slow = account({ posts: posts(12, 9) });
    expect(run({ account: slow }).fixes[0]?.title).toBe('You planned 8 posts in 4 weeks and made 4');
    expect(run({ account: slow, plan: { ...PLAN, paceSince: daysAgo(27) } }).line('pace').state).toBe('unknown');
    expect(run({ account: slow, plan: null }).line('pace')).toMatchObject({
      state: 'unknown',
      note: 'Make your plan first.',
    });
  });

  it('counts reels in the last 12 posts, and waits below six', () => {
    const photos = posts(12, 2, { isReel: false }).map((post, at) => ({ ...post, isReel: at < 4 }));
    expect(run({ account: account({ posts: photos }) }).line('reels').note).toBe(
      'Only 4 of your last 12 posts are reels.'
    );
    const one = photos.map((post, at) => ({ ...post, isReel: at === 0 }));
    expect(run({ account: account({ posts: one }) }).line('reels').note).toBe(
      'Only 1 of your last 12 posts is a reel.'
    );
    expect(run({ account: account({ posts: photos.slice(0, 5) }), plan: null }).line('reels').state).toBe('unknown');
  });

  it('points at the captions that promise, and leaves teaching alone', () => {
    const list = posts(12, 2);
    list[0] = { ...(list[0] as InstagramPost), caption: 'Does toothpaste cure pimples? There is no cure in a tube.' };
    list[3] = { ...(list[3] as InstagramPost), caption: 'Clear skin, guaranteed.' };
    const result = run({ account: account({ posts: list }) });
    expect(result.line('caption_claims').note).toBe('1 caption uses “guaranteed”.');
    expect(result.fixes).toHaveLength(1);
    expect(result.fixes[0]).toMatchObject({
      title: 'Look again at 1 caption',
      links: [{ label: 'Open the post', href: 'https://www.instagram.com/p/3/' }],
    });
  });

  it('says when Instagram does not send something, and does not count it', () => {
    const result = run({ account: account({ bio: null, website: null, posts: posts(12, 2, { caption: null }) }) });
    expect(result.lines.filter((line) => line.state === 'unknown').map((line) => line.id)).toEqual([
      'name',
      'registration',
      'subject',
      'bio_claims',
      'link',
      'caption_claims',
    ]);
    expect(result).toMatchObject({ done: 3, total: 3, fixes: [] });
  });

  it('tells a dead link from one it could not check', () => {
    expect(run({ link: 'broken' }).fixes.map((fix) => fix.title)).toEqual(['The link on your page does not open']);
    expect(run({ link: 'unsure' }).line('link').state).toBe('unknown');
  });

  it('shows three fixes at most', () => {
    const result = run({
      account: account({ bio: '', website: '', posts: posts(12, 2, { isReel: false, caption: 'Best doctor in town' }, 30) }),
    });
    expect(result.fixes.map((fix) => fix.id)).toEqual(['bio', 'captions', 'recent']);
  });
});

describe('composeBio', () => {
  it('drops parts until it fits', () => {
    const long = composeBio({ ...FACTS, qualification: 'MBBS, MD (Dermatology), DNB, Fellowship in Hair Transplant' }, PLAN);
    expect([...(long ?? '')].length).toBeLessThanOrEqual(BIO_MAX);
    expect(long).toContain('Reg. No. PMC-00123');
    expect(long).toContain('Acne');
  });

  it('passes its own check-up', () => {
    const bio = composeBio(FACTS, PLAN);
    expect(run({ account: account({ name: '', bio }) }).fixes).toEqual([]);
  });

  it('gives none when it cannot fit or is not verified', () => {
    expect(composeBio({ ...FACTS, qualification: 'M'.repeat(150) }, PLAN)).toBeNull();
    expect(composeBio({ ...FACTS, status: 'in_review' }, PLAN)).toBeNull();
  });
});
