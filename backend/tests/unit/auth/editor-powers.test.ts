import { describe, expect, it } from '@jest/globals';
import { editorPowersFromStored, normalizeEditorPowers } from '../../../src/auth/editor-powers';
import { ValidationError } from '../../../src/utils/errors';

describe('editor powers', () => {
  it('reads an empty list as cut', () => {
    expect(editorPowersFromStored([])).toEqual(['cut']);
    expect(editorPowersFromStored(null)).toEqual(['cut']);
  });

  it('keeps a mix and drops nothing that is a check', () => {
    expect(normalizeEditorPowers(['schedule', 'write', 'write'])).toEqual(['write', 'schedule']);
  });

  it('refuses none and refuses a desk job', () => {
    expect(() => normalizeEditorPowers([])).toThrow(ValidationError);
    expect(() => normalizeEditorPowers(['front_desk'])).toThrow(ValidationError);
    expect(() => normalizeEditorPowers(['vitals'])).toThrow(ValidationError);
  });
});
