/**
 * Jest cannot import @react-pdf/renderer (ESM). The check runs under ts-node,
 * the same loader the API uses to build the slip.
 */

import { spawnSync } from 'child_process';
import * as path from 'path';

describe('page breaks on the printed slip', () => {
  it('prints everything once, with titles and medicines in one piece', () => {
    const script = path.join(__dirname, 'prescription-page-breaks.check.ts');
    const result = spawnSync('npx', ['ts-node', '--transpile-only', script], {
      cwd: path.join(__dirname, '../../..'),
      encoding: 'utf8',
      timeout: 90_000,
    });
    if (result.status !== 0) {
      throw new Error(result.stderr || result.stdout || 'The print check failed');
    }
    expect(result.stdout).toContain('page breaks ok');
  }, 90_000);
});
