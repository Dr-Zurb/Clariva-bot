import { afterEach, describe, expect, it, jest } from '@jest/globals';
import dns from 'dns';
import http from 'http';
import type { AddressInfo } from 'net';
import { checkPublicLink, isPublicAddress, publicLookup, publicWebUrl } from '../../../src/utils/public-link-check';

describe('isPublicAddress', () => {
  it.each(['8.8.8.8', '172.32.0.1', '2606:4700::1111'])('allows %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '::1',
    '::ffff:127.0.0.1',
    '64:ff9b::7f00:1',
    'fe80::1',
    'fd00::1',
    '2002:7f00:1::',
    '2001::1',
    'not-an-address',
  ])('refuses %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
});

describe('publicWebUrl', () => {
  it('takes an ordinary page, with or without https', () => {
    expect(publicWebUrl('example.com/clinic')).toBe('https://example.com/clinic');
    expect(publicWebUrl('http://example.com')).toBe('http://example.com/');
  });

  it.each([
    'https://127.0.0.1/',
    'https://[::1]/',
    'https://2130706433/',
    'https://0x7f.1/',
    'https://localhost/',
    'https://db.internal/',
    'https://example.com:8443/',
    'https://user:pass@example.com/',
    'file:///etc/passwd',
    'javascript:alert(1)',
  ])('refuses %s', (link) => {
    expect(publicWebUrl(link)).toBeNull();
  });
});

describe('checkPublicLink', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('does not reach a public name that points at this machine', async () => {
    let reached = false;
    const server = http.createServer((_req, res) => {
      reached = true;
      res.end('inside');
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    try {
      jest.spyOn(dns, 'lookup').mockImplementation(((_host: string, _options: unknown, done: unknown) => {
        (done as (error: null, found: { address: string; family: number }[]) => void)(null, [
          { address: '127.0.0.1', family: 4 },
        ]);
      }) as never);
      const { port } = server.address() as AddressInfo;
      const outcome = await new Promise<string>((done) => {
        http
          .get({ host: 'looks-public.example', port, lookup: publicLookup }, () => done('reached'))
          .on('error', (error) => done(error.message));
      });
      expect(outcome).toBe('Address not allowed');
      expect(reached).toBe(false);
      await expect(checkPublicLink('https://looks-public.example')).resolves.toBe('unsure');
    } finally {
      server.close();
    }
  });
});
