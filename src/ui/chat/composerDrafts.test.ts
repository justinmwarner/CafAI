import { describe, expect, it } from 'vitest';
import { composerDraftsFor, createComposerDrafts } from './composerDrafts.ts';

describe('composerDrafts', () => {
  it('keeps one draft a bag, and forgets an emptied one', () => {
    const drafts = createComposerDrafts();
    expect(drafts.get('a')).toBe('');
    drafts.set('a', 'too sour');
    drafts.set('b', 'flat');
    expect(drafts.get('a')).toBe('too sour');
    expect(drafts.get('b')).toBe('flat');
    drafts.set('a', '');
    expect(drafts.get('a')).toBe('');
    expect(drafts.get('b')).toBe('flat');
  });

  it('is the same for one services instance, and never shared with another', () => {
    const [one, other] = [{}, {}];
    composerDraftsFor(one).set('a', 'too sour');
    expect(composerDraftsFor(one).get('a')).toBe('too sour');
    expect(composerDraftsFor(other).get('a')).toBe('');
  });
});
