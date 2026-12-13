/**
 * Jest cannot import @react-pdf/renderer (ESM). The check runs under ts-node,
 * the same loader the API uses to build the slip.
 */

import { spawnSync } from 'child_process';
import * as path from 'path';

function runCheck(...args: string[]): void {
  const script = path.join(__dirname, 'prescription-letters-print.check.ts');
  const result = spawnSync('npx', ['ts-node', '--transpile-only', script, ...args], {
    cwd: path.join(__dirname, '../../..'),
    encoding: 'utf8',
    timeout: 90_000,
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || 'The print check failed');
  }
  expect(result.stdout).toContain('letters print ok');
}

describe('Hindi letters and symbols on the printed slip', () => {
  it('prints every letter, breaks lines cleanly, and leaves English alone', () => {
    runCheck();
  }, 90_000);

  it('still prints when the font files are missing', () => {
    runCheck('missing-fonts');
  }, 90_000);
});
