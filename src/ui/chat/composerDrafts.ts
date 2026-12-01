/**
 * What is typed to the coach and not sent, one draft a bag (D-QAC-3): it
 * waits here while another screen, or another bag's chat, is up. Screen-only
 * state for this session, as the stats card's place is (statsCard.ts): never
 * stored, never sent to the coach before Send, and a reload starts afresh.
 */
export interface ComposerDrafts {
  /** The bag's draft, or '' when there is none. */
  get(bagId: string): string;
  /** Keep the bag's draft; '' forgets it. */
  set(bagId: string, text: string): void;
}

export function createComposerDrafts(): ComposerDrafts {
  const drafts = new Map<string, string>();
  return {
    get: (bagId) => drafts.get(bagId) ?? '',
    set(bagId, text) {
      if (text === '') drafts.delete(bagId);
      else drafts.set(bagId, text);
    },
  };
}

const kept = new WeakMap<object, ComposerDrafts>();

/** The drafts for one services instance, keyed as statsCardFor is. */
export function composerDraftsFor(key: object): ComposerDrafts {
  let drafts = kept.get(key);
  if (!drafts) {
    drafts = createComposerDrafts();
    kept.set(key, drafts);
  }
  return drafts;
}
