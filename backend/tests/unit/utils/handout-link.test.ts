import { describe, expect, it } from '@jest/globals';
import {
  handoutLinkHost,
  isVideoLink,
  normalizeHandoutLink,
  youtubeVideoId,
} from '../../../src/utils/handout-link';

describe('handout links', () => {
  it('accepts an ordinary website, with or without https://', () => {
    expect(normalizeHandoutLink(' youtu.be/abc ')).toBe('https://youtu.be/abc');
    expect(normalizeHandoutLink('https://www.youtube.com/watch?v=a&t=3')).toBe(
      'https://www.youtube.com/watch?v=a&t=3'
    );
  });

  it.each([
    'http://example.com',
    'javascript:alert(1)',
    'data:text/html,hi',
    'https://user:pass@example.com',
    'https://127.0.0.1/a',
    'https://[::1]/a',
    'https://2130706433/a',
    'https://localhost/a',
    'https://clinic.local/a',
    'https://example.com:8443/a',
    'my video link',
    '',
  ])('refuses %s', (link) => {
    expect(normalizeHandoutLink(link)).toBeNull();
  });

  it('knows a video site from a copycat', () => {
    expect(isVideoLink('https://m.youtube.com/watch?v=jNQXAC9IVRw')).toBe(true);
    expect(isVideoLink('https://player.vimeo.com/video/1')).toBe(true);
    expect(isVideoLink('https://notyoutube.com/watch?v=jNQXAC9IVRw')).toBe(false);
    expect(handoutLinkHost('https://www.who.int/a')).toBe('who.int');
  });

  it('tells an Instagram reel from a post', () => {
    expect(isVideoLink('https://www.instagram.com/reel/Cabc123/?igsh=x')).toBe(true);
    expect(isVideoLink('https://www.instagram.com/clinic/reel/Cabc123/')).toBe(true);
    expect(isVideoLink('https://www.instagram.com/p/Cabc123/')).toBe(false);
    expect(isVideoLink('https://www.instagram.com/clinic/')).toBe(false);
  });

  it.each([
    'https://www.youtube.com/watch?v=jNQXAC9IVRw&t=30s',
    'https://m.youtube.com/watch?app=desktop&v=jNQXAC9IVRw',
    'https://youtu.be/jNQXAC9IVRw?si=abc',
    'https://youtube.com/shorts/jNQXAC9IVRw?feature=share',
    'https://www.youtube.com/live/jNQXAC9IVRw',
    'https://www.youtube-nocookie.com/embed/jNQXAC9IVRw',
  ])('finds the video in %s', (link) => {
    expect(youtubeVideoId(link)).toBe('jNQXAC9IVRw');
  });

  it.each([
    'https://www.youtube.com/@clinic',
    'https://www.youtube.com/playlist?list=PL123',
    'https://www.youtube.com/watch?v=short',
    'https://youtu.be.example.com/jNQXAC9IVRw',
    'https://vimeo.com/jNQXAC9IVRw',
  ])('finds no YouTube video in %s', (link) => {
    expect(youtubeVideoId(link)).toBeNull();
  });
});
