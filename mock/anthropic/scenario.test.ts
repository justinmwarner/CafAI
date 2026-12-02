import { describe, expect, it } from 'vitest';
import { TOOL, TOOL_INPUTS, type ToolName } from '../../src/coach/contract.ts';
import type { FunFact } from '../../src/coach/facts/types.ts';
import { buildSystemPrompt } from '../../src/coach/prompt.ts';
import { TEMPLATES } from '../../src/coach/templates/index.ts';
import {
  BAG_PHOTO_ANSWER,
  createScenarioMemory,
  promptTemperatureUnit,
  respond,
  wantedVersion,
  type ScenarioMemory,
  type ScenarioResponse,
} from './scenario.ts';

type Block = Record<string, unknown>;
type Message = { role: 'user' | 'assistant'; content: Block[] };

const HEADERS: Record<string, string> = {
  'content-type': 'application/json',
  'x-api-key': 'sk-ant-test',
  'anthropic-version': '2023-06-01',
  'anthropic-dangerous-direct-browser-access': 'true',
};

const TOOLS = Object.keys(TOOL_INPUTS).map((name) => ({
  name,
  description: name,
  input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  strict: true,
}));

const text = (t: string): Block => ({ type: 'text', text: t });
const toolUse = (id: string, name: string, input: unknown = {}): Block => ({ type: 'tool_use', id, name, input });
const toolResult = (id: string, payload: unknown): Block => ({
  type: 'tool_result',
  tool_use_id: id,
  content: typeof payload === 'string' ? payload : JSON.stringify(payload),
});
const user = (...content: Block[]): Message => ({ role: 'user', content });
const assistant = (...content: Block[]): Message => ({ role: 'assistant', content });

function request(messages: Message[], over: Record<string, unknown> = {}) {
  return {
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    stream: true,
    system: 'You are an espresso coach.',
    messages,
    tools: TOOLS,
    tool_choice: { type: 'auto' },
    cache_control: { type: 'ephemeral' },
    output_config: { effort: 'medium' },
    ...over,
  };
}

function call(
  messages: Message[],
  options: { memory?: ScenarioMemory; headers?: Record<string, string>; over?: Record<string, unknown> } = {},
): ScenarioResponse {
  const headers = new Headers({ ...HEADERS, ...options.headers });
  return respond(request(messages, options.over), headers, options.memory ?? createScenarioMemory({ session: 't' }));
}

function ok(result: ScenarioResponse) {
  if (result.status !== 200 || !('content' in result)) throw new Error(`expected 200, got ${JSON.stringify(result)}`);
  const content = result.content as Block[];
  const stopReason = (result.events.at(-2)?.data.delta as { stop_reason: string }).stop_reason;
  return {
    content,
    stopReason,
    text: content.filter((b) => b.type === 'text').map((b) => b.text as string).join(''),
    tools: content.filter((b) => b.type === 'tool_use') as Array<{ id: string; name: ToolName; input: unknown }>,
  };
}

function errorOf(result: ScenarioResponse) {
  if (!('errorBody' in result)) throw new Error('expected an error response');
  return { status: result.status, type: result.errorBody.error.type, message: result.errorBody.error.message };
}

function expectValidInputs(tools: Array<{ name: ToolName; input: unknown }>) {
  for (const tool of tools) {
    const parsed = TOOL_INPUTS[tool.name].safeParse(tool.input);
    expect(parsed.success, `${tool.name}: ${JSON.stringify(parsed.error?.issues)}`).toBe(true);
  }
}

// A conversation the engine could have sent, following ENGINE_PROTOCOL.md.
const INTAKE = user(
  text('Kiambu AA, light roast, washed, from Kenya. Blackcurrant and grapefruit.'),
  text('[context]\n{"grinder":{"name":"Niche Zero","setting":"14"},"scaleConnected":true}'),
);
const INTAKE_REPLY = assistant(
  text('Lovely.'),
  toolUse('t_save', TOOL.saveBagDetails, { name: 'Kiambu AA' }),
  toolUse('t_tpl', TOOL.proposeTemplates, { suggestions: [] }),
);
const PICKED = user(
  toolResult('t_save', { saved: true }),
  toolResult('t_tpl', { picked: 'blooming-espresso', version: 1, title: 'Kiambu AA v1', uploaded: true, note: null }),
);
const LOADED_REPLY = assistant(text('Loaded Kiambu AA v1.'));
/** A shot event; `summary` overrides the summary's fields (it gave 36.2 g of its 36 g target by default). */
const shot = (levers: Record<string, number>, templateId = 'blooming-espresso', version = 1, summary: Record<string, unknown> = {}) =>
  user(
    text(
      '[event:shot_completed]\n' +
        JSON.stringify({
          shotRef: 'latest',
          shotId: 'shot-1',
          version,
          templateId,
          levers,
          doseG: 18,
          targetYieldG: 36,
          summary: { shotId: 'shot-1', durationS: 28.4, yieldG: 36.2, doseG: 18, ...summary },
        }),
    ),
  );
const BLOOMING_LEVERS = { temp: 92, yield: 36, bloom: 30, piExit: 4, flow: 2.2 };
const SHOT_REPLY = assistant(text('Got it.'), toolUse('t_ask', TOOL.askUser, { question: 'How did it taste?' }));
const answer = (selected: string[], other: string | null = null) => user(toolResult('t_ask', { selected, other }));
const ANSWER_REPLY = assistant(text('Thanks.'), toolUse('t_series', TOOL.getShotSeries, { shot: 'latest' }));
const SERIES = user(toolResult('t_series', { metric: 'pressure', tS: [0, 1, 2], values: [0, 4, 9] }));
const ADJUST_REPLY = assistant(toolUse('t_adj', TOOL.proposeAdjustment, { variable: 'profile' }));

const UP_TO_SHOT = [INTAKE, INTAKE_REPLY, PICKED, LOADED_REPLY];

const DECLINED_TEXT = 'OK, we keep v1 as it is. Tell me what you would like to try instead, or ask for this change again if you change your mind.';

function adjustmentFor(
  selected: string[],
  levers: Record<string, number> = BLOOMING_LEVERS,
  templateId = 'blooming-espresso',
  options: { other?: string; summary?: Record<string, unknown> } = {},
) {
  const reply = ok(
    call([...UP_TO_SHOT, shot(levers, templateId, 1, options.summary), SHOT_REPLY, answer(selected, options.other ?? null), ANSWER_REPLY, SERIES]),
  );
  expect(reply.tools.map((t) => t.name)).toEqual([TOOL.proposeAdjustment]);
  expectValidInputs(reply.tools);
  return reply.tools[0]?.input as Record<string, unknown>;
}

/** A Blooming shot that aims at 50 g. */
const AT_50 = { ...BLOOMING_LEVERS, yield: 50 };
/** It ran out of steps at 41.5 g: a yield move is never reached (like the demo's shot four). */
const STOPPED_SHORT = { yieldG: 41.5, stopReason: 'machineEnded' };

describe('request checks', () => {
  it('answers 400 for missing or wrong headers', () => {
    for (const [name, value] of [
      ['x-api-key', ''],
      ['anthropic-version', '2024-01-01'],
      ['anthropic-dangerous-direct-browser-access', 'false'],
      ['content-type', 'text/plain'],
    ] as const) {
      const error = errorOf(call([INTAKE], { headers: { [name]: value } }));
      expect(error, name).toMatchObject({ status: 400, type: 'invalid_request_error' });
      expect(error.message).toContain(name);
    }
  });

  it('answers 401 for the invalid test key and 529 for the overloaded one', () => {
    expect(errorOf(call([INTAKE], { headers: { 'x-api-key': 'sk-ant-invalid' } }))).toMatchObject({
      status: 401,
      type: 'authentication_error',
    });
    expect(errorOf(call([INTAKE], { headers: { 'x-api-key': 'sk-ant-overloaded' } }))).toMatchObject({
      status: 529,
      type: 'overloaded_error',
    });
  });

  it('answers 400 when the request does not stream, forces a tool, or has a non-strict tool', () => {
    expect(errorOf(call([INTAKE], { over: { stream: false } })).message).toContain('stream');
    expect(errorOf(call([INTAKE], { over: { tool_choice: { type: 'any' } } })).message).toContain('tool_choice');
    expect(errorOf(call([INTAKE], { over: { tool_choice: undefined } })).message).toContain('tool_choice');
    const loose = TOOLS.map((t, i) => (i === 3 ? { ...t, strict: false } : t));
    expect(errorOf(call([INTAKE], { over: { tools: loose } })).message).toContain('strict');
  });

  it('takes save_bag_details without strict, and answers 400 past the limit on union types across the strict schemas (D278)', () => {
    const loose = TOOLS.map((t) => (t.name === TOOL.saveBagDetails ? { ...t, strict: false } : t));
    expect(ok(call([INTAKE], { over: { tools: loose } })).tools.map((t) => t.name)).toEqual([TOOL.saveBagDetails, TOOL.proposeTemplates]);
    const nullable = { anyOf: [{ type: 'string' }, { type: 'null' }] };
    const names = Array.from({ length: 17 }, (_, i) => `p${i}`);
    const crowded = {
      name: 'crowded',
      description: 'crowded',
      input_schema: { type: 'object', properties: Object.fromEntries(names.map((n) => [n, nullable])), required: names, additionalProperties: false },
      strict: true,
    };
    expect(errorOf(call([INTAKE], { over: { tools: [...TOOLS, crowded] } })).message).toContain('17 parameters with union types');
    // Kept out of strict, the same schema is no part of it.
    expect(ok(call([INTAKE], { over: { tools: [...TOOLS, { ...crowded, name: TOOL.saveBagDetails, strict: false }] } })).tools).toHaveLength(2);
  });

  it('takes the web search server tool beside the strict tools, with no strict of its own, and never searches (D203)', () => {
    const tools = [...TOOLS, { type: 'web_search_20250305', name: 'web_search', max_uses: 1 }];
    const reply = ok(call([INTAKE], { over: { tools } }));
    expect(reply.tools.map((t) => t.name)).toEqual([TOOL.saveBagDetails, TOOL.proposeTemplates]);
    expect(reply.content.map((b) => b.type)).not.toContain('server_tool_use');
    // A client tool still needs strict: a tool of another type, or one with a schema, is none of Anthropic's searches.
    expect(errorOf(call([INTAKE], { over: { tools: [...tools, { type: 'bash_20250124', name: 'bash' }] } })).message).toContain('strict');
    expect(errorOf(call([INTAKE], { over: { tools: [...TOOLS, { type: 'web_search_20250305', name: 'web_search', input_schema: {} }] } })).message).toContain(
      'strict',
    );
  });

  it('answers 400 when a tool_use is not answered in the next user message', () => {
    const error = errorOf(call([INTAKE, INTAKE_REPLY, user(toolResult('t_save', { saved: true }))]));
    expect(error.status).toBe(400);
    expect(error.message).toContain('t_tpl');
  });

  it('answers 400 for a tool_result that answers no tool_use', () => {
    const error = errorOf(call([INTAKE, INTAKE_REPLY, user(...PICKED.content, toolResult('t_ghost', {}))]));
    expect(error.status).toBe(400);
    expect(error.message).toContain('t_ghost');
  });

  it('answers 400 for assistant prefill (the last message must be from the user)', () => {
    expect(errorOf(call([INTAKE, assistant(text('Sure'))])).status).toBe(400);
  });

  it('answers 400 when an assistant turn it produced comes back modified, and only then', () => {
    const memory = createScenarioMemory({ session: 'replay' });
    const first = ok(call([INTAKE], { memory }));
    const reply = assistant(...first.content);
    const answers = user(
      toolResult(first.tools[0]!.id, { saved: true }),
      toolResult(first.tools[1]!.id, { picked: 'd-flow', version: 1, title: 'Kiambu AA v1', uploaded: true, note: null }),
    );
    expect(call([INTAKE, reply, answers], { memory }).status).toBe(200);

    const edited = assistant(...first.content.map((b) => (b.type === 'text' ? { ...b, text: 'Edited.' } : b)));
    expect(errorOf(call([INTAKE, edited, answers], { memory })).message).toMatch(/modified/);

    const withoutThinking = assistant(...first.content.slice(1));
    expect(errorOf(call([INTAKE, withoutThinking, answers], { memory })).message).toMatch(/modified/);

    // A fresh memory (a page reload) does not know the turn and does not check it.
    expect(call([INTAKE, edited, answers], { memory: createScenarioMemory({ session: 'other' }) }).status).toBe(200);
  });
});

describe('scripted replies', () => {
  it('starts every reply with an empty thinking block whose signature is unique', () => {
    const memory = createScenarioMemory({ session: 's' });
    const a = ok(call([INTAKE], { memory }));
    const b = ok(call([INTAKE], { memory }));
    expect(a.content[0]).toMatchObject({ type: 'thinking', thinking: '' });
    expect(typeof a.content[0]?.signature).toBe('string');
    expect(a.content[0]?.signature).not.toBe(b.content[0]?.signature);
    expect(a.tools[0]?.id).not.toBe(b.tools[0]?.id);
  });

  it('rule 7: intake saves the bag details and proposes templates ranked for a light roast', () => {
    const reply = ok(call([INTAKE]));
    expect(reply.text).toBe('Lovely. Here is where I would start.');
    expect(reply.stopReason).toBe('tool_use');
    expect(reply.tools.map((t) => t.name)).toEqual([TOOL.saveBagDetails, TOOL.proposeTemplates]);
    expectValidInputs(reply.tools);
    expect(reply.tools[0]?.input).toEqual({
      name: 'Kiambu AA',
      roaster: null,
      origin: 'Kenya',
      roastLevel: 'light',
      process: 'washed',
      notes: null,
      roastDate: null,
      producer: null,
      variety: null,
      altitude: null,
      other: null,
    });
    const suggestions = (reply.tools[1]?.input as { suggestions: Array<{ templateId: string; confidence: string }> })
      .suggestions;
    expect(suggestions.map((s) => [s.templateId, s.confidence])).toEqual([
      ['blooming-espresso', 'high'],
      ['allonge', 'medium'],
      ['d-flow', 'low'],
    ]);
  });

  it('rule 7: ranks templates for dark and for other roasts', () => {
    const ranking = (description: string) => {
      const reply = ok(call([user(text(description))]));
      const input = reply.tools[1]?.input as { suggestions: Array<{ templateId: string; confidence: string }> };
      return { roast: (reply.tools[0]?.input as { roastLevel: unknown }).roastLevel, order: input.suggestions.map((s) => `${s.templateId}:${s.confidence}`) };
    };
    expect(ranking('Italian Job, dark roast, natural')).toEqual({
      roast: 'dark',
      order: ['londonium:high', 'gentle-and-sweet:medium', 'd-flow:low'],
    });
    const middle = ['d-flow:high', 'gentle-and-sweet:medium', 'blooming-espresso:medium', 'londonium:low'];
    expect(ranking('Some blend, medium-light, honey')).toEqual({ roast: 'medium-light', order: middle });
    expect(ranking('Mystery beans')).toEqual({ roast: null, order: middle });
  });

  it('rule 7: names the bag from the text before the first comma, at most 40 characters', () => {
    const long = ok(call([user(text('A very long coffee name that goes on and on forever and ever'))]));
    const name = (long.tools[0]?.input as { name: string }).name;
    expect(name.length).toBeLessThanOrEqual(40);
    expect('A very long coffee name that goes on and on forever and ever'.startsWith(name)).toBe(true);
    expectValidInputs(long.tools);
  });

  describe("rule 7a: a bag picked from Decaid's bean library or read from a photo (6.1, 6.8)", () => {
    const PICKED_BAG = {
      name: 'Ethiopia Chelchele',
      roaster: 'Heart Coffee Roasters',
      origin: 'Ethiopia, Guji',
      roastLevel: 'light',
      process: 'natural',
      notes: null,
      roastDate: '2026-09-03',
    };
    const PICK = user(
      text("The user picked Ethiopia Chelchele by Heart Coffee Roasters from Decaid's bean library: Ethiopia, Guji; natural; light roast; roasted 2026-09-03."),
      text(
        `[context]\n${JSON.stringify({
          grinder: { name: 'Niche Zero', setting: '14', settingType: null, step: null, values: null, linked: false },
          scaleConnected: true,
          doseG: 18,
          bag: PICKED_BAG,
          roast: 'Roasted 2026-09-03 (18 days ago; 12 days in the freezer not counted)',
        })}`,
      ),
    );

    it('offers the starting profiles for its roast and saves nothing: the details are saved already', () => {
      const reply = ok(call([PICK]));
      expect(reply.text).toBe('Lovely. Here is where I would start.');
      expect(reply.tools.map((t) => t.name)).toEqual([TOOL.proposeTemplates]);
      expectValidInputs(reply.tools);
      const suggestions = (reply.tools[0]?.input as { suggestions: Array<{ templateId: string }> }).suggestions;
      expect(suggestions.map((s) => s.templateId)).toEqual(['blooming-espresso', 'allonge', 'd-flow']);
    });

    it('offers them again for the same roast when they were set aside, and still saves nothing (rule 7b)', () => {
      const memory = createScenarioMemory({ session: 't' });
      const first = ok(call([PICK], { memory }));
      const tpl = first.tools[0]!.id;
      const again = ok(
        call([PICK, assistant(...first.content), user(toolResult(tpl, { answered: false, note: 'The user typed a message instead.' }), text('Something gentler?'))], {
          memory,
        }),
      );
      expect(again.text).toBe('Here are the starting profiles again. Tap one to begin.');
      expect(again.tools.map((t) => t.name)).toEqual([TOOL.proposeTemplates]);
      expect((again.tools[0]?.input as { suggestions: Array<{ templateId: string }> }).suggestions[0]?.templateId).toBe('blooming-espresso');
    });
  });

  describe('rule 0: a photo of the bag (6.8)', () => {
    const photo = (source: Record<string, unknown>) =>
      call([user({ type: 'image', source }, text('Read the bag.'))], { over: { system: undefined, tools: undefined, tool_choice: undefined } });

    it('answers with the canned bag as JSON, and nothing else', () => {
      const reply = ok(photo({ type: 'base64', media_type: 'image/jpeg', data: '/9j/4AAQSkZJRg==' }));
      expect(reply.tools).toEqual([]);
      expect(reply.stopReason).toBe('end_turn');
      expect(JSON.parse(reply.text)).toEqual(BAG_PHOTO_ANSWER);
    });

    it('answers 400 for an image that is not base64 JPEG, PNG, GIF or WebP data', () => {
      for (const source of [
        { type: 'url', url: 'https://example.com/bag.jpg' },
        { type: 'base64', media_type: 'image/heic', data: 'AAAA' },
        { type: 'base64', media_type: 'image/jpeg', data: 'data:image/jpeg;base64,AAAA' },
        { type: 'base64', media_type: 'image/jpeg', data: '' },
      ]) {
        expect(errorOf(photo(source)), JSON.stringify(source)).toMatchObject({ status: 400, type: 'invalid_request_error' });
      }
    });
  });

  it('rule 5: a picked template is loaded', () => {
    const reply = ok(call([INTAKE, INTAKE_REPLY, PICKED]));
    expect(reply.text).toBe('Loaded Kiambu AA v1. Pull a shot when you are ready; I will read the curves.');
    expect(reply.tools).toEqual([]);
    expect(reply.stopReason).toBe('end_turn');
  });

  it('rule 5: a pick that did not load on the machine asks for a retry', () => {
    const failed = user(
      toolResult('t_save', { saved: true }),
      toolResult('t_tpl', { picked: 'blooming-espresso', version: 1, title: 'Kiambu AA v1', uploaded: false, note: null }),
    );
    const reply = ok(call([INTAKE, INTAKE_REPLY, failed]));
    expect(reply.text).toBe('I saved Kiambu AA v1, but it did not load on the machine. Tap Retry above, then pull a shot.');
    expect(reply.tools).toEqual([]);
  });

  it('rules 1 and 5: a version saved while the machine is offline is not called loaded', () => {
    const offlinePick = user(
      toolResult('t_save', { saved: true }),
      toolResult('t_tpl', { picked: 'blooming-espresso', version: 1, title: 'Kiambu AA v1', uploaded: true, onMachine: false, note: null }),
    );
    expect(ok(call([INTAKE, INTAKE_REPLY, offlinePick])).text).toBe(
      'Saved Kiambu AA v1. Decaid loads it when the machine connects; pull a shot after that.',
    );
    const base = [...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Sour / sharp']), ANSWER_REPLY, SERIES, ADJUST_REPLY];
    const offlineChange = user(toolResult('t_adj', { applied: true, variable: 'profile', version: 2, title: 'Kiambu AA v2', onMachine: false }));
    expect(ok(call([...base, offlineChange])).text).toBe('Saved v2. Decaid loads it when the machine connects; pull another shot after that.');
  });

  it('rules 1 and 5: a version the connected machine has not confirmed asks for Retry, not for the machine to connect', () => {
    const notConfirmed = 'The machine did not answer over Bluetooth in time.';
    const pick = (onMachine: boolean | null) =>
      user(
        toolResult('t_save', { saved: true }),
        toolResult('t_tpl', {
          picked: 'blooming-espresso',
          version: 1,
          title: 'Kiambu AA v1',
          yieldG: 50,
          doseG: 18,
          uploaded: true,
          onMachine,
          loadError: notConfirmed,
          note: null,
        }),
      );
    const retryPick = 'I saved Kiambu AA v1, but the machine has not confirmed it. Tap Retry above, then pull a shot.';
    expect(ok(call([INTAKE, INTAKE_REPLY, pick(null)])).text).toBe(retryPick);
    // The reason wins over an "offline" reading of onMachine.
    expect(ok(call([INTAKE, INTAKE_REPLY, pick(false)])).text).toBe(retryPick);

    const base = [...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Sour / sharp']), ANSWER_REPLY, SERIES, ADJUST_REPLY];
    const change = user(
      toolResult('t_adj', { applied: true, variable: 'profile', version: 2, title: 'Kiambu AA v2', onMachine: null, loadError: notConfirmed }),
    );
    expect(ok(call([...base, change])).text).toBe('Saved v2, but the machine has not confirmed it. Tap Retry above, then pull another shot.');

    // No reason: the replies stay as they were.
    const loaded = user(
      toolResult('t_save', { saved: true }),
      toolResult('t_tpl', { picked: 'blooming-espresso', version: 1, title: 'Kiambu AA v1', uploaded: true, onMachine: true, loadError: null, note: null }),
    );
    expect(ok(call([INTAKE, INTAKE_REPLY, loaded])).text).toBe('Loaded Kiambu AA v1. Pull a shot when you are ready; I will read the curves.');
    const applied = user(
      toolResult('t_adj', { applied: true, variable: 'profile', version: 2, title: 'Kiambu AA v2', onMachine: true, loadError: null }),
    );
    expect(ok(call([...base, applied])).text).toBe('Done. v2 is on the machine. Pull another shot and tell me how it tastes.');
  });

  it('a question the user typed past is not a pick, a taste or a decision', () => {
    const typedPast = { answered: false, note: 'The user typed a message instead.' };
    const nudge = 'Got it. Pull a shot when you are ready, or tell me more about the coffee.';
    // Typing past the suggestions is no pick: rule 7b offers them again.
    const pastTemplates = user(toolResult('t_save', { saved: true }), toolResult('t_tpl', typedPast), text('Which is sweetest?'));
    const again = ok(call([INTAKE, INTAKE_REPLY, pastTemplates]));
    expect(again.text).toBe('Here are the starting profiles again. Tap one to begin.');
    expect(again.tools.map((t) => t.name)).toEqual([TOOL.proposeTemplates]);
    expect((again.tools[0]?.input as { suggestions: Array<{ templateId: string }> }).suggestions[0]?.templateId).toBe(
      'blooming-espresso',
    );
    expectValidInputs(again.tools);

    // Another question typed past (the puck): its {"answered":false} is no answer, and the text no taste.
    const puckQuestion = assistant(text('Hm.'), toolUse('t_ask', TOOL.askUser, { question: 'What does the puck look like?' }));
    const pastPuck = user(toolResult('t_ask', typedPast), text('Is the grinder too coarse?'));
    const puck = ok(call([...UP_TO_SHOT, shot(BLOOMING_LEVERS), puckQuestion, pastPuck]));
    expect(puck.text).toBe(nudge);
    expect(puck.tools).toEqual([]);

    const base = [...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Sour / sharp']), ANSWER_REPLY, SERIES, ADJUST_REPLY];
    const pastChange = ok(call([...base, user(toolResult('t_adj', typedPast), text('What does that change do?'))]));
    expect(pastChange.text).toBe(nudge);
  });

  describe('rules 7a, 7b and 12: text typed under the taste question', () => {
    const AFTER_SHOT = [...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY];
    const keptOpen = {
      answered: false,
      note: 'The user typed a message instead, not the taste: answer it. The taste question stays open on their screen, so do not ask it again; their taste comes as [event:shot_tasted] when they give it.',
    };
    const typedPast = { answered: false, note: 'The user typed a message instead.' };
    const asked = (words: string) => user(toolResult('t_ask', keptOpen), text(words));
    const tasted = (selected: string[], other: string | null = null) =>
      user(text(`[event:shot_tasted]\n${JSON.stringify({ shotId: 'shot-1', selected, other })}`));
    const open = 'Good question; the short answer is in the curves. The taste question stays open: answer it when you are ready.';
    const nudge = 'Got it. Pull a shot when you are ready, or tell me more about the coffee.';

    it('7a: a typed taste comes as the answer under Other, and reads as one', () => {
      const look = ok(call([...AFTER_SHOT, answer([], 'It tasted a bit sour, sharp at the end')]));
      expect(look.text).toBe('Thanks. Let me look at the pressure curve.');
      expect(look.tools.map((t) => [t.name, t.input])).toEqual([
        [TOOL.getShotSeries, { shot: 'latest', metric: 'pressure', fromS: null, toS: null }],
      ]);
      const proposal = ok(call([...AFTER_SHOT, answer([], 'It tasted a bit sour, sharp at the end'), ANSWER_REPLY, SERIES]));
      expect(proposal.tools.map((t) => t.name)).toEqual([TOOL.proposeAdjustment]);
      expect(proposal.tools[0]?.input).toMatchObject({ variable: 'profile', lever: 'temp', value: 93 });
      expectValidInputs(proposal.tools);
    });

    it('7b: a question typed past the taste question gets a line, no tool call, and the question stays open', () => {
      const reply = ok(call([...AFTER_SHOT, asked('Why did the pressure dip at the start?')]));
      expect(reply.text).toBe(open);
      expect(reply.tools).toEqual([]);
      // A second question while it stays open: the same, not the nudge to pull a shot.
      const again = ok(call([...AFTER_SHOT, asked('Why did the pressure dip at the start?'), assistant(text(open)), user(text('And what would a longer bloom do'))]));
      expect(again.text).toBe(open);
      expect(again.tools).toEqual([]);
    });

    it('12: the taste given late reads as the answer: the curve first, then the change from its words', () => {
      const base = [...AFTER_SHOT, asked('Why did the pressure dip at the start?'), assistant(text(open))];
      const look = ok(call([...base, tasted(['Sour / sharp'])]));
      expect(look.text).toBe('Thanks. Let me look at the pressure curve.');
      expect(look.tools.map((t) => t.name)).toEqual([TOOL.getShotSeries]);
      const proposal = ok(call([...base, tasted(['Sour / sharp']), ANSWER_REPLY, SERIES]));
      expect(proposal.tools[0]?.input).toMatchObject({ variable: 'profile', lever: 'temp', value: 93 });
      // Typed late: the same words as under Other.
      const typed = ok(call([...base, tasted([], 'Thin and watery'), ANSWER_REPLY, SERIES]));
      expect(typed.tools[0]?.input).toMatchObject({ lever: 'yield', value: 34 });
      expect(typed.tools[0]?.input).toEqual(adjustmentFor(['Other'], BLOOMING_LEVERS, 'blooming-espresso', { other: 'Thin and watery' }));
    });

    it('a question is no longer past the taste once the taste came, the coach asked again, or another shot ended', () => {
      const base = [...AFTER_SHOT, asked('Why did the pressure dip at the start?'), assistant(text(open))];
      expect(ok(call([...base, tasted(['Sour / sharp']), ANSWER_REPLY, SERIES, ADJUST_REPLY, user(toolResult('t_adj', typedPast), text('Still sour though'))])).text).toBe(
        nudge,
      );
      expect(ok(call([...base, shot(BLOOMING_LEVERS), SHOT_REPLY, user(toolResult('t_ask', typedPast), text('Hmm'))])).text).toBe(nudge);
    });

    it('keeps the reply when no taste question was open: another question set aside, a change set aside, or nothing', () => {
      // The puck question set aside: not a taste question.
      const puckQuestion = assistant(text('Hm.'), toolUse('t_ask', TOOL.askUser, { question: 'What does the puck look like?' }));
      const pastPuck = ok(call([...UP_TO_SHOT, shot(BLOOMING_LEVERS), puckQuestion, user(toolResult('t_ask', typedPast), text('It was sour'))]));
      expect(pastPuck.text).toBe(nudge);
      expect(pastPuck.tools).toEqual([]);
      // A change set aside, and text with nothing set aside: today's reply.
      const base = [...AFTER_SHOT, answer(['Sour / sharp']), ANSWER_REPLY, SERIES, ADJUST_REPLY];
      expect(ok(call([...base, user(toolResult('t_adj', typedPast), text('Still sour though'))])).text).toBe(nudge);
      expect(ok(call([...base, user(toolResult('t_adj', { applied: false, reason: 'The user declined.' })), assistant(text('OK.')), user(text('It was sour'))])).text).toBe(
        nudge,
      );
    });
  });

  it('rule 4: a finished shot is summed up and the taste asked for', () => {
    const reply = ok(call([...UP_TO_SHOT, shot(BLOOMING_LEVERS)]));
    expect(reply.text).toBe('Got it: 28.4 s, 36.2 g out.');
    expect(reply.tools.map((t) => [t.name, t.input])).toEqual([
      [
        TOOL.askUser,
        {
          question: 'How did it taste?',
          options: ['Sour / sharp', 'Bitter / harsh', 'Balanced, sweet', 'Weak / watery'],
          multiSelect: false,
        },
      ],
    ]);
    expect(reply.stopReason).toBe('tool_use');
  });

  describe('rule 4a: a shot due a fun fact (D201)', () => {
    const fact = (id: string, over: Partial<FunFact> = {}): FunFact => ({
      id,
      topic: 'origin',
      about: `About ${id}`,
      text: `A fact about ${id}.`,
      source: `https://example.org/${id}`,
      ...over,
    });
    const FACTS = [
      fact('ethiopia-forest', { match: { origins: ['ethiopia'] } }),
      fact('crema-co2', { topic: 'science' }),
      // Its notes are not on this bag: it does not fit.
      fact('kenya-blackcurrant', { topic: 'flavour', match: { origins: ['kenya'], notes: ['blackcurrant'] } }),
      fact('square-mile-roaster', { topic: 'roaster', match: { roasters: ['square mile'] } }),
      fact('kenya-auction', { match: { origins: ['kenya'] } }),
      fact('kenya-sl28', { topic: 'variety', match: { origins: ['kenya'], varieties: ['sl28'] } }),
    ];
    const KENYAN = { name: 'Kiambu AA', roaster: 'Square Mile', origin: 'Kenya, Kiambu', roastLevel: 'light', process: 'washed', notes: 'grapefruit, brown sugar', roastDate: null };
    const savedAs = (bag: Record<string, unknown>) =>
      assistant(text('Lovely.'), toolUse('t_save', TOOL.saveBagDetails, bag), toolUse('t_tpl', TOOL.proposeTemplates, { suggestions: [] }));
    const dueShot = (told: string[] = []) =>
      user(
        text(
          '[event:shot_completed]\n' +
            JSON.stringify({
              shotRef: 'latest',
              shotId: 'shot-2',
              version: 1,
              templateId: 'blooming-espresso',
              levers: BLOOMING_LEVERS,
              doseG: 18,
              targetYieldG: 36,
              summary: { shotId: 'shot-2', durationS: 28.4, yieldG: 36.2, doseG: 18 },
              funFact: { told, web: false },
            }),
        ),
      );
    const described = (shotTurn: Message, bag: Record<string, unknown> = KENYAN) => [INTAKE, savedAs(bag), PICKED, LOADED_REPLY, shotTurn];
    const reply = (messages: Message[], facts: readonly FunFact[] = FACTS, voice: 'terse' | 'demo' = 'terse') =>
      ok(respond(request(messages), new Headers(HEADERS), createScenarioMemory({ session: 't' }), { facts, voice }));
    const names = (result: ReturnType<typeof ok>) => result.content.filter((b) => b.type !== 'thinking').map((b) => (b.type === 'tool_use' ? b.name : b.type));

    it("shares the first of CafAI's facts that fits the bag's origin as its own, between its words and the taste question", () => {
      const result = reply(described(dueShot()));
      expect(result.text).toBe('Got it: 28.4 s, 36.2 g out.');
      expect(names(result)).toEqual(['text', TOOL.shareFunFact, TOOL.askUser]);
      expect(result.tools[0]!.input).toEqual({ topic: 'origin', about: 'About kenya-auction', fact: 'A fact about kenya-auction.', source: null });
      expectValidInputs(result.tools);
      expect(result.stopReason).toBe('tool_use');
      // The demo voice words the shot its own way and calls the same tools.
      const demo = reply(described(dueShot()), FACTS, 'demo');
      expect(names(demo)).toEqual(['text', TOOL.shareFunFact, TOOL.askUser]);
      expect(demo.tools[0]!.input).toEqual(result.tools[0]!.input);
    });

    it('skips a fact told already, by its label, and shares the next', () => {
      expect(reply(described(dueShot(['About kenya-auction']))).tools[0]).toMatchObject({ name: TOOL.shareFunFact, input: { about: 'About kenya-sl28', topic: 'variety' } });
      // The coach's own labels are told in lower case.
      expect(reply(described(dueShot(['about kenya-auction']))).tools[0]).toMatchObject({ input: { about: 'About kenya-sl28' } });
    });

    it('shares nothing when no fact fits the origin untold, or none is due: CafAI shows one of its own', () => {
      expect(names(reply(described(dueShot(['About kenya-auction', 'About kenya-sl28']))))).toEqual(['text', TOOL.askUser]);
      // A roaster's fact fits too, but the scripted coach shares by origin only.
      expect(names(reply(described(dueShot(), { ...KENYAN, origin: 'Colombia, Huila' })))).toEqual(['text', TOOL.askUser]);
      expect(names(reply(described(dueShot()), []))).toEqual(['text', TOOL.askUser]);
      expect(names(reply(described(shot(BLOOMING_LEVERS))))).toEqual(['text', TOOL.askUser]);
    });

    it('reads the bag as last saved: a correction, or the bag CafAI saved itself (6.1)', () => {
      const corrected = [
        ...described(user(text('It is from Ethiopia, actually.'))),
        assistant(text('Noted.'), toolUse('t_fix', TOOL.saveBagDetails, { ...KENYAN, origin: 'Ethiopia, Guji' })),
        user(toolResult('t_fix', { saved: true })),
        assistant(text('Saved.')),
        dueShot(),
      ];
      expect(reply(corrected).tools[0]).toMatchObject({ name: TOOL.shareFunFact, input: { about: 'About ethiopia-forest' } });

      const picked = user(
        text("The user picked Kiambu AA by Square Mile from Decaid's bean library: Kenya, Kiambu; washed; light roast."),
        text(`[context]\n${JSON.stringify({ grinder: { name: null, setting: null, settingType: null, step: null, values: null, linked: false }, scaleConnected: true, doseG: 18, bag: KENYAN, roast: null })}`),
      );
      const fromLibrary = [
        picked,
        assistant(text('Lovely.'), toolUse('t_tpl', TOOL.proposeTemplates, { suggestions: [] })),
        user(toolResult('t_tpl', { picked: 'blooming-espresso', version: 1, title: 'Kiambu AA v1', uploaded: true, note: null })),
        LOADED_REPLY,
        dueShot(),
      ];
      expect(reply(fromLibrary).tools[0]).toMatchObject({ name: TOOL.shareFunFact, input: { about: 'About kenya-auction' } });
    });
  });

  it('rule 3: a taste answer leads to the pressure curve', () => {
    const reply = ok(call([...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Sour / sharp'])]));
    expect(reply.text).toBe('Thanks. Let me look at the pressure curve.');
    expect(reply.tools.map((t) => [t.name, t.input])).toEqual([
      [TOOL.getShotSeries, { shot: 'latest', metric: 'pressure', fromS: null, toS: null }],
    ]);
  });

  it('rule 0b: a reply to a turn carrying a TDS reading starts with what it heard, and the rule decides as before (D170)', () => {
    const measured = (tdsPct: number | null, eyPct: number | null) =>
      text(`[event:shot_measured]\n${JSON.stringify({ shotId: 'shot-1', tdsPct, eyPct, doseG: 18, yieldG: 40.4 })}`);
    const tasted = (...readings: Block[]) =>
      ok(call([...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, user(toolResult('t_ask', { selected: ['Sour / sharp'], other: null }), ...readings)]));

    const reply = tasted(measured(9.25, 20.8));
    expect(reply.text).toBe('Noted: TDS 9.25 %, EY 20.8 %. Thanks. Let me look at the pressure curve.');
    expect(reply.tools.map((t) => t.name)).toEqual([TOOL.getShotSeries]);
    expect(tasted(measured(9.25, null)).text).toBe('Noted: TDS 9.25 %, no EY. Thanks. Let me look at the pressure curve.');
    expect(tasted(measured(null, null)).text).toBe('Noted: no TDS reading for that shot. Thanks. Let me look at the pressure curve.');
    expect(tasted(measured(9, 20), measured(9.5, 21.1)).text).toBe('Noted: TDS 9.00 %, EY 20.0 %. Noted: TDS 9.50 %, EY 21.1 %. Thanks. Let me look at the pressure curve.');

    // A reading after a proposal comes with its decision: the confirmation, and the reading first.
    const confirmed = ok(
      call([
        ...UP_TO_SHOT,
        shot(BLOOMING_LEVERS),
        SHOT_REPLY,
        answer(['Sour / sharp']),
        ANSWER_REPLY,
        SERIES,
        ADJUST_REPLY,
        user(toolResult('t_adj', { applied: true, variable: 'profile', version: 2, title: 'Kiambu AA v2', onMachine: true, loadError: null }), measured(9.25, 20.8)),
      ]),
    );
    expect(confirmed.text).toBe('Noted: TDS 9.25 %, EY 20.8 %. Done. v2 is on the machine. Pull another shot and tell me how it tastes.');
    // A reply that has no words of its own gets the line alone, before its tool call.
    const proposal = ok(call([...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Sour / sharp']), ANSWER_REPLY, user(...SERIES.content, measured(9.25, 20.8))]));
    expect(proposal.content.filter((b) => b.type !== 'thinking').map((b) => b.type)).toEqual(['text', 'tool_use']);
    expect(proposal.text).toBe('Noted: TDS 9.25 %, EY 20.8 %.');
  });

  it('rule 2: sour raises the temperature by 1 °C', () => {
    expect(adjustmentFor(['Sour / sharp'])).toMatchObject({ variable: 'profile', lever: 'temp', value: 93, grind: null });
  });

  it('rule 2: sour at the template maximum lengthens the yield instead, when the shot reached its yield', () => {
    const levers = { temp: 94, yield: 50, soak: 3, soakWeight: 4, pourFlow: 1.7, pourPmax: 8.5 };
    const reached = { summary: { yieldG: 50.3, stopReason: 'targetWeight' } };
    expect(adjustmentFor(['Sour / sharp'], levers, 'd-flow', reached)).toMatchObject({ variable: 'profile', lever: 'yield', value: 52 });
  });

  it('rule 2: sour at the template maximum after a shot that stopped short of its yield: one grind step finer', () => {
    const levers = { temp: 94, yield: 50, soak: 3, soakWeight: 4, pourFlow: 1.7, pourPmax: 8.5 };
    expect(adjustmentFor(['Sour / sharp'], levers, 'd-flow', { summary: STOPPED_SHORT })).toMatchObject({
      variable: 'grind',
      grind: { direction: 'finer', amount: 1, setting: '13' },
    });
  });

  it('rule 2: weak and strong after a shot that stopped short of its yield move the grind: finer and coarser', () => {
    // INTAKE's context says the Niche Zero is on 14, a plain number.
    expect(adjustmentFor(['Weak / watery'], AT_50, 'blooming-espresso', { summary: STOPPED_SHORT })).toMatchObject({
      variable: 'grind',
      lever: null,
      value: null,
      grind: { direction: 'finer', amount: 1, setting: '13' },
      summary: 'Grind 1 step finer, to 13',
    });
    expect(adjustmentFor(['Other'], AT_50, 'blooming-espresso', { other: 'Too strong', summary: STOPPED_SHORT })).toMatchObject({
      variable: 'grind',
      lever: null,
      value: null,
      grind: { direction: 'coarser', amount: 1, setting: '15' },
      summary: 'Grind 1 step coarser, to 15',
      tips: ['Keep the same dose.'],
    });
    // No yield reading is no proof the shot reached its stop.
    expect(adjustmentFor(['Weak / watery'], AT_50, 'blooming-espresso', { summary: { yieldG: null } })).toMatchObject({ variable: 'grind' });
  });

  it('rule 2: a shot within 1 g of its yield, or one that stopped on weight, keeps the yield moves', () => {
    for (const summary of [
      { yieldG: 49.6, stopReason: 'targetWeight' },
      { yieldG: 49, stopReason: 'machineEnded' },
      { yieldG: 50.9, stopReason: 'machineEnded' },
      { yieldG: 47.2, stopReason: 'targetWeight' },
    ]) {
      expect(adjustmentFor(['Weak / watery'], AT_50, 'blooming-espresso', { summary }), JSON.stringify(summary)).toMatchObject({
        variable: 'profile',
        lever: 'yield',
        value: 48,
      });
      expect(adjustmentFor(['Other'], AT_50, 'blooming-espresso', { other: 'Too strong', summary }), JSON.stringify(summary)).toMatchObject({
        lever: 'yield',
        value: 52,
      });
    }
    // 1.1 g short, and the machine ended it: the stop was never reached.
    expect(adjustmentFor(['Weak / watery'], AT_50, 'blooming-espresso', { summary: { yieldG: 48.9, stopReason: 'machineEnded' } })).toMatchObject({
      variable: 'grind',
    });
  });

  it('rule 2: bitter, weak, strong, balanced and anything else', () => {
    expect(adjustmentFor(['Bitter / harsh'])).toMatchObject({ variable: 'profile', lever: 'temp', value: 91 });
    expect(adjustmentFor(['Weak / watery'])).toMatchObject({ variable: 'profile', lever: 'yield', value: 34 });
    expect(adjustmentFor(['Other'])).toMatchObject({
      variable: 'grind',
      lever: null,
      value: null,
      grind: { direction: 'finer', amount: 1, setting: '13' },
    });
    expect(adjustmentFor(['Balanced, sweet'])).toMatchObject({ variable: 'none', lever: null, value: null, grind: null });
    const strong = ok(
      call([...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, user(toolResult('t_ask', { selected: ['Other'], other: 'Too strong' })), ANSWER_REPLY, SERIES]),
    );
    expect(strong.tools[0]?.input).toMatchObject({ lever: 'yield', value: 38 });
  });

  it('rule 2: a grind move names the new dial setting when the context had a number', () => {
    // INTAKE's context says the Niche Zero is on 14.
    expect(adjustmentFor(['Other'])).toMatchObject({
      variable: 'grind',
      grind: { direction: 'finer', amount: 1, setting: '13' },
      summary: 'Grind 1 step finer, to 13',
    });
    const noDial = user(
      text('Kiambu AA, light roast, washed.'),
      text('[context]\n{"grinder":{"name":null,"setting":null},"scaleConnected":true}'),
    );
    const reply = ok(
      call([noDial, INTAKE_REPLY, PICKED, LOADED_REPLY, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Other']), ANSWER_REPLY, SERIES]),
    );
    expect(reply.tools[0]?.input).toMatchObject({ grind: { setting: null }, summary: 'Grind 1 step finer' });
  });

  it('rule 2: the dial setting comes from the latest shot event once there is one', () => {
    const shotOn13 = user(
      text(
        '[event:shot_completed]\n' +
          JSON.stringify({
            shotRef: 'latest',
            shotId: 'shot-2',
            version: 1,
            templateId: 'blooming-espresso',
            levers: BLOOMING_LEVERS,
            doseG: 18,
            targetYieldG: 36,
            grinder: { name: 'Niche Zero', setting: '13' },
            summary: { shotId: 'shot-2', durationS: 27, yieldG: 36, doseG: 18 },
          }),
      ),
    );
    const reply = ok(call([...UP_TO_SHOT, shotOn13, SHOT_REPLY, answer(['Other']), ANSWER_REPLY, SERIES]));
    expect(reply.tools[0]?.input).toMatchObject({ grind: { setting: '12' }, summary: 'Grind 1 step finer, to 12' });
  });

  describe("rule 2: a grind move on the grinder's own steps (D62)", () => {
    /** A shot event whose grinder carries Decaid's grinder library fields. */
    const shotWith = (grinder: Record<string, unknown>) =>
      user(
        text(
          '[event:shot_completed]\n' +
            JSON.stringify({
              shotRef: 'latest',
              shotId: 'shot-2',
              version: 1,
              templateId: 'blooming-espresso',
              levers: BLOOMING_LEVERS,
              doseG: 18,
              targetYieldG: 50,
              grinder,
              summary: { shotId: 'shot-2', durationS: 27, yieldG: 50, doseG: 18 },
            }),
        ),
      );
    const grindAfter = (grinder: Record<string, unknown>) => {
      const reply = ok(call([...UP_TO_SHOT, shotWith(grinder), SHOT_REPLY, answer(['Other'], 'Muddy'), ANSWER_REPLY, SERIES]));
      expectValidInputs(reply.tools);
      return reply.tools[0]?.input as { variable: string; grind: { direction: string; amount: number; setting: string | null }; summary: string };
    };
    const numeric = (setting: string | null, step: number | null) => ({ name: 'Niche Zero', setting, settingType: 'numeric', step, values: null });
    const ENCORE_VALUES = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    const preset = (setting: string | null) => ({ name: 'Baratza Encore ESP', setting, settingType: 'preset', step: null, values: ENCORE_VALUES });

    it('takes one numeric step off the dial, printed on its grid', () => {
      expect(grindAfter(numeric('15', 0.5))).toMatchObject({
        variable: 'grind',
        grind: { direction: 'finer', amount: 1, setting: '14.5' },
        summary: 'Grind 1 step finer, to 14.5',
      });
      expect(grindAfter(numeric('15', 1)).grind.setting).toBe('14');
      expect(grindAfter(numeric('15.0', 0.5)).grind.setting).toBe('14.5');
      expect(grindAfter(numeric('14.25', 0.5)).grind.setting).toBe('13.75');
      expect(grindAfter(numeric('2', 0.25)).grind.setting).toBe('1.75');
      expect(grindAfter(numeric('0.5', 0.5)).grind.setting).toBe('0.0');
    });

    it('moves to the previous entry of a preset list', () => {
      expect(grindAfter(preset('5'))).toMatchObject({ grind: { setting: '4' }, summary: 'Grind 1 step finer, to 4' });
      expect(grindAfter(preset('10')).grind.setting).toBe('9');
      // Half-step labels and letters: the list, not arithmetic.
      const halves = { name: 'Eureka', setting: '2', settingType: 'preset', step: null, values: ['1', '1.5', '2', '2.5', '3'] };
      expect(grindAfter(halves).grind.setting).toBe('1.5');
      const letters = { name: 'Ditting', setting: 'C', settingType: 'preset', step: null, values: ['A', 'B', 'C', 'D'] };
      expect(grindAfter(letters).grind.setting).toBe('B');
    });

    it('names no setting when the move would leave the dial or the list', () => {
      expect(grindAfter(numeric('0', 0.5))).toMatchObject({ grind: { setting: null }, summary: 'Grind 1 step finer' });
      expect(grindAfter(preset('1')).grind.setting).toBeNull();
      // A setting the grinder cannot be on: neither a number nor in the list.
      expect(grindAfter(numeric('2 turns', 0.5)).grind.setting).toBeNull();
      expect(grindAfter(preset('5.5')).grind.setting).toBeNull();
    });

    it('falls back to minus 1 when Decaid has no step data', () => {
      expect(grindAfter(numeric('15', null)).grind.setting).toBe('14');
      expect(grindAfter({ name: 'DF64', setting: '15', settingType: null, step: null, values: null }).grind.setting).toBe('14');
      expect(grindAfter({ name: 'DF64', setting: '15' }).grind.setting).toBe('14');
      expect(grindAfter({ name: 'Comandante C40', setting: '24', settingType: null, step: null, values: null, linked: false }).grind.setting).toBe('23');
    });

    it('goes up a step on a grinder the barista said runs finer at higher numbers (D241)', () => {
      // A numbered dial: its step, the other way round.
      expect(grindAfter({ ...numeric('15', 0.5), finer: 'higher' })).toMatchObject({
        grind: { direction: 'finer', amount: 1, setting: '15.5' },
        summary: 'Grind 1 step finer, to 15.5',
      });
      // Without Decaid's step data a plain number goes up by 1.
      expect(grindAfter({ name: 'DF64', setting: '15', finer: 'higher' }).grind.setting).toBe('16');
      // A list comes finest first whichever way its numbers run, so its previous entry is still finer.
      expect(grindAfter({ ...preset('5'), finer: 'higher' }).grind.setting).toBe('4');
      // "lower" is the convention, as before.
      expect(grindAfter({ ...numeric('15', 0.5), finer: 'lower' }).grind.setting).toBe('14.5');
    });

    it('gives directions only for a linked grinder Decaid has no steps for, as Settings tells the user', () => {
      // Decaid no longer lists it (a 404), or lists it without a step: nothing to size a setting with.
      expect(grindAfter({ name: 'Niche Zero', setting: '15', settingType: null, step: null, values: null, linked: true })).toMatchObject({
        variable: 'grind',
        grind: { direction: 'finer', amount: 1, setting: null },
        summary: 'Grind 1 step finer',
      });
      expect(grindAfter({ ...numeric('15', null), linked: true }).grind.setting).toBeNull();
      // Linked with its steps: worked out as before.
      expect(grindAfter({ ...numeric('15', 0.5), linked: true }).grind.setting).toBe('14.5');
      expect(grindAfter({ ...preset('5'), linked: true }).grind.setting).toBe('4');
    });

    it('takes one step coarser the same way when a too-strong shot stopped short of its yield', () => {
      const coarserAfter = (grinder: Record<string, unknown>) => {
        const stoppedShort = user(
          text(
            '[event:shot_completed]\n' +
              JSON.stringify({
                shotRef: 'latest',
                shotId: 'shot-2',
                version: 1,
                templateId: 'blooming-espresso',
                levers: BLOOMING_LEVERS,
                doseG: 18,
                targetYieldG: 36,
                grinder,
                summary: { shotId: 'shot-2', durationS: 27, yieldG: 31.5, doseG: 18, stopReason: 'machineEnded' },
              }),
          ),
        );
        const reply = ok(call([...UP_TO_SHOT, stoppedShort, SHOT_REPLY, answer(['Other'], 'Too strong'), ANSWER_REPLY, SERIES]));
        expectValidInputs(reply.tools);
        return reply.tools[0]?.input as { variable: string; grind: { direction: string; amount: number; setting: string | null }; summary: string };
      };
      expect(coarserAfter(numeric('14.5', 0.5))).toMatchObject({
        variable: 'grind',
        grind: { direction: 'coarser', amount: 1, setting: '15.0' },
        summary: 'Grind 1 step coarser, to 15.0',
      });
      expect(coarserAfter(numeric('15', 1)).grind.setting).toBe('16');
      expect(coarserAfter(preset('5')).grind.setting).toBe('6');
      // Past the end of the list, or linked without steps: directions only.
      expect(coarserAfter(preset('12')).grind.setting).toBeNull();
      expect(coarserAfter({ ...numeric('15', null), linked: true }).grind.setting).toBeNull();
      // Without Decaid's step data a plain number goes up by 1.
      expect(coarserAfter({ name: 'DF64', setting: '15' }).grind.setting).toBe('16');
    });

    it('reads the intake context the same way before any shot', () => {
      const intake = user(
        text('Kiambu AA, light roast, washed.'),
        text(
          '[context]\n{"grinder":{"name":"Niche Zero","setting":"15","settingType":"numeric","step":0.5,"values":null},"scaleConnected":true,"doseG":18}',
        ),
      );
      // A rejected change before any shot event: the replacement grind move reads the intake's grinder.
      const rejected = user({ type: 'tool_result', tool_use_id: 't_adj', content: 'temp: outside the bounds', is_error: true });
      const reply = ok(call([intake, INTAKE_REPLY, PICKED, LOADED_REPLY, user(text('Make it sweeter')), ADJUST_REPLY, rejected]));
      expect(reply.tools[0]?.input).toMatchObject({ variable: 'grind', grind: { setting: '14.5' } });
    });
  });

  it("accepts the dose and the grinder's dial in the payloads, and keeps every reply (D57, D62)", () => {
    const intake = user(
      text('Kiambu AA, light roast, washed, from Kenya.'),
      text(
        '[context]\n{"grinder":{"name":"Niche Zero","setting":"14","settingType":"numeric","step":0.5,"values":null},"scaleConnected":true,"doseG":16}',
      ),
    );
    expect(ok(call([intake])).tools.map((t) => t.name)).toEqual([TOOL.saveBagDetails, TOOL.proposeTemplates]);
    const picked = user(
      toolResult('t_save', { saved: true }),
      toolResult('t_tpl', {
        picked: 'blooming-espresso',
        version: 1,
        title: 'Kiambu AA v1',
        yieldG: 45,
        doseG: 16,
        uploaded: true,
        onMachine: true,
        note: null,
      }),
    );
    expect(ok(call([intake, INTAKE_REPLY, picked])).text).toBe('Loaded Kiambu AA v1. Pull a shot when you are ready; I will read the curves.');
    const offline = user(
      toolResult('t_save', { saved: true }),
      toolResult('t_tpl', { picked: 'blooming-espresso', version: 1, title: 'Kiambu AA v1', yieldG: 50, doseG: null, uploaded: true, onMachine: false, note: null }),
    );
    expect(ok(call([intake, INTAKE_REPLY, offline])).text).toBe('Saved Kiambu AA v1. Decaid loads it when the machine connects; pull a shot after that.');
  });

  it('rule 1: a change CafAI rejected is replaced by another one, not read as declined', () => {
    const base = [...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Sour / sharp']), ANSWER_REPLY, SERIES, ADJUST_REPLY];
    const rejected = user({ type: 'tool_result', tool_use_id: 't_adj', content: 'yield: 137 g is above this template', is_error: true });
    const retry = ok(call([...base, rejected]));
    expect(retry.text).toBe('That one is outside what this profile allows. Here is another change.');
    expect(retry.tools[0]?.input).toMatchObject({ variable: 'grind', grind: { direction: 'finer', setting: '13' } });
    expectValidInputs(retry.tools);

    const grindReply = assistant(toolUse('t_adj2', TOOL.proposeAdjustment, { variable: 'grind' }));
    const rejectedAgain = user({ type: 'tool_result', tool_use_id: 't_adj2', content: 'grind.setting is current', is_error: true });
    const last = ok(call([...base, rejected, grindReply, rejectedAgain]));
    expect(last.tools[0]?.input).toMatchObject({ variable: 'none' });
  });

  it('rule 2: yield moves stay inside the template range', () => {
    const allonge = { temp: 96, yield: 135, flow: 4.5, maxPressure: 8.6 };
    const reached = { summary: { yieldG: 135.4, stopReason: 'targetWeight' } };
    expect(adjustmentFor(['Weak / watery'], allonge, 'allonge', reached)).toMatchObject({ lever: 'yield', value: 133 });
    // Sour at the top of the temperature and the yield: the grind instead.
    expect(adjustmentFor(['Sour / sharp'], allonge, 'allonge', reached)).toMatchObject({ variable: 'grind' });
    // Too strong with the yield at the top of the range: one step coarser, never finer (finer would make it stronger).
    expect(adjustmentFor(['Other'], allonge, 'allonge', { ...reached, other: 'Too strong' })).toMatchObject({
      variable: 'grind',
      grind: { direction: 'coarser', amount: 1, setting: '15' },
      summary: 'Grind 1 step coarser, to 15',
    });
  });

  it('rule 2: too strong never grinds finer, whatever stops the yield move', () => {
    const tooStrong = (levers: Record<string, number>, templateId: string, summary: Record<string, unknown>) =>
      adjustmentFor(['Other'], levers, templateId, { other: 'Too strong', summary });
    const allonge = { temp: 96, yield: 135, flow: 4.5, maxPressure: 8.6 };
    for (const decision of [
      tooStrong(AT_50, 'blooming-espresso', STOPPED_SHORT),
      tooStrong(allonge, 'allonge', { yieldG: 135.2, stopReason: 'targetWeight' }),
      tooStrong(allonge, 'allonge', { yieldG: 120, stopReason: 'machineEnded' }),
      // No yield lever at all.
      tooStrong({ temp: 92, bloom: 30, piExit: 4, flow: 2.2 }, 'blooming-espresso', { yieldG: 40 }),
    ]) {
      expect(decision).toMatchObject({ variable: 'grind', grind: { direction: 'coarser' } });
    }
  });

  it('rule 1: an applied change is confirmed, a declined one keeps the version', () => {
    const base = [...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Sour / sharp']), ANSWER_REPLY, SERIES, ADJUST_REPLY];
    const decide = (payload: unknown) => ok(call([...base, user(toolResult('t_adj', payload))]));
    expect(decide({ applied: true, variable: 'profile', version: 2, title: 'Kiambu AA v2' }).text).toBe(
      'Done. v2 is on the machine. Pull another shot and tell me how it tastes.',
    );
    expect(decide({ applied: true, variable: 'grind', version: null, title: null }).text).toBe(
      'Make that change, then pull another shot.',
    );
    expect(decide({ applied: false, reason: 'The user declined.' }).text).toBe(DECLINED_TEXT);
    const done = decide({ applied: false, error: 'The machine did not take the profile.' });
    expect(done.text).toBe(DECLINED_TEXT);
    expect(done.stopReason).toBe('end_turn');
  });

  it('rule 3d: asked for an earlier version, it proposes that version on a change card (D-QAU-2)', () => {
    for (const words of ['Can we go back to v1, please?', 'Restore version 1.', 'v1 again']) {
      const reply = ok(call([...UP_TO_SHOT, user(text(words))]));
      expect(reply.text, words).toBe('Here is v1 again. Confirm loads its recipe as a new version.');
      expect(reply.tools, words).toMatchObject([
        {
          name: TOOL.proposeAdjustment,
          input: {
            variable: 'version',
            lever: null,
            value: 1,
            grind: null,
            summary: 'Go back to v1',
            rationale: 'You asked for v1 again, so this brings its recipe back as a new version.',
            expectedEffect: 'The machine runs the recipe of v1 again.',
            tips: [],
          },
        },
      ]);
      expectValidInputs(reply.tools);
    }
    expect(wantedVersion('Take me back to the recipe of version 12')).toBe(12);
    expect(wantedVersion('Version 2 tasted better')).toBeNull();
    expect(wantedVersion('Go back to v0')).toBeNull();
  });

  it('rule 3d: a version CafAI refuses is said plainly, with nothing else proposed', () => {
    const asked = assistant(toolUse('t_back', TOOL.proposeAdjustment, { variable: 'version', value: 7 }));
    const refused = user({ type: 'tool_result', tool_use_id: 't_back', content: 'version: this bag has no v7.', is_error: true });
    const reply = ok(call([...UP_TO_SHOT, user(text('Back to v7')), asked, refused]));
    expect(reply.text).toBe('I cannot bring v7 back: it is not an earlier version of this bag. Nothing changed.');
    expect(reply.tools).toEqual([]);
  });

  it('rule 3e: a declined change asked for after all is proposed again, as it was', () => {
    const base = [...UP_TO_SHOT, shot(BLOOMING_LEVERS), SHOT_REPLY, answer(['Sour / sharp']), ANSWER_REPLY, SERIES, ADJUST_REPLY];
    const declined = [...base, user(toolResult('t_adj', { applied: false, reason: 'The user declined.' })), assistant(text(DECLINED_TEXT))];
    const reply = ok(call([...declined, user(text('Actually, go ahead with it after all.'))]));
    expect(reply.text).toBe('Sure, here it is again.');
    expect(reply.tools).toMatchObject([{ name: TOOL.proposeAdjustment, input: { variable: 'profile' } }]);
    // Without a declined change, the same words get the nudge.
    expect(ok(call([...UP_TO_SHOT, user(text('Go ahead with it after all.'))])).tools).toEqual([]);
  });

  it('rule 6: an undo in a chat stored before CafAI dropped Undo goes back a version', () => {
    const reply = ok(call([...UP_TO_SHOT, user(text('[event:undo]\n{"from":2,"to":1,"title":"Kiambu AA v1"}'))]));
    expect(reply.text).toBe('Back on v1. Pull a shot when you are ready.');
    expect(reply.stopReason).toBe('end_turn');
  });

  it('rule 8: anything else gets a nudge', () => {
    const reply = ok(call([...UP_TO_SHOT, user(text('It smells amazing'))]));
    expect(reply.text).toBe('Got it. Pull a shot when you are ready, or tell me more about the coffee.');
    expect(reply.tools).toEqual([]);
  });
});

describe('the scripted coach follows the °F prompt (D177)', () => {
  const FAHRENHEIT_PROMPT = buildSystemPrompt(TEMPLATES, { temperatureUnit: 'fahrenheit' });
  const conversation = (taste: string) => [...UP_TO_SHOT, shot(BLOOMING_LEVERS, 'blooming-espresso', 1), SHOT_REPLY, answer([taste]), ANSWER_REPLY, SERIES];
  const proposal = (result: ScenarioResponse) => ok(result).tools[0]?.input as Record<string, unknown>;

  it('reads the unit from the system prompt', () => {
    expect(promptTemperatureUnit(FAHRENHEIT_PROMPT)).toBe('fahrenheit');
    expect(promptTemperatureUnit([{ type: 'text', text: FAHRENHEIT_PROMPT }])).toBe('fahrenheit');
    expect(promptTemperatureUnit(buildSystemPrompt(TEMPLATES))).toBe('celsius');
    for (const other of [undefined, null, '', 'You are an espresso coach.', 42]) expect(promptTemperatureUnit(other)).toBe('celsius');
  });

  it('writes its change in °F, while the proposal itself stays in °C', () => {
    const sour = proposal(call(conversation('Sour / sharp'), { over: { system: FAHRENHEIT_PROMPT } }));
    expect(sour).toMatchObject({ variable: 'profile', lever: 'temp', value: 93, summary: 'Raise brew temperature by 1.8 °F' });
    const bitter = proposal(call(conversation('Bitter / harsh'), { over: { system: FAHRENHEIT_PROMPT } }));
    expect(bitter).toMatchObject({ lever: 'temp', value: 91, summary: 'Lower brew temperature by 1.8 °F' });
    expect(JSON.stringify([sour, bitter])).not.toContain('°C');
  });

  it('the demo voice too, in its words before the card', () => {
    const headers = new Headers(HEADERS);
    const result = respond(request(conversation('Sour / sharp'), { system: FAHRENHEIT_PROMPT }), headers, createScenarioMemory({ session: 'f' }), {
      voice: 'demo',
    });
    const reply = ok(result);
    expect(reply.text).toContain("I'd raise the **brew temperature** by 1.8 °F");
    expect(reply.tools[0]?.input).toMatchObject({ lever: 'temp', value: 93, summary: 'Brew 1.8 °F hotter' });
    expect(reply.text).not.toContain('°C');
  });

  it('in °C it says what it always said', () => {
    expect(proposal(call(conversation('Sour / sharp'), { over: { system: buildSystemPrompt(TEMPLATES) } }))).toMatchObject({
      summary: 'Raise brew temperature by 1 °C',
    });
  });
});
