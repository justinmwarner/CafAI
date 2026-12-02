import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ZodType } from 'zod';
import { createCoachEngine, type CoachEngine, type EngineDeps, type PageVisibility } from './engine.ts';
import type { OutboxTimers } from './outbox.ts';
import type { ApiPort, ChangePlan, CoachPort, LlmPort, ProposalContext } from './ports.ts';
import { FACT_NOT_DUE } from './protocol.ts';
import { BLANK_BAG, message, NEW_BAG_PROMPT, progressNoticePart } from './uiMessages.ts';
import { EVENT, OTHER_OPTION, TOOL, type OfferGrinder, type ProposeAdjustment } from '../../coach/contract.ts';
import { DOSE_RULES, knownDose, REFERENCE_DOSE_G } from '../../coach/dose.ts';
import { roastLine } from '../../coach/prompt.ts';
import { createShotSource, runQueryTool } from '../../coach/queries.ts';
import { proposalWordingError, validateProposal as validateWithCoach } from '../../coach/validator.ts';
import type { GrinderInfo, ProfileJson, ShotSummary, Template } from '../../coach/types.ts';
import { syntheticShotRecord } from '../../coach/__fixtures__/syntheticShot.ts';
import shot09 from '../../coach/__fixtures__/decaid-mcp/shot-09.json';
import { fixtures } from '../../../mock/fixtures/index.ts';
import type { MachineProfileStatus } from '../../api/machineProfile.ts';
import { driftLog } from '../../api/drift.ts';
import { parseDecaidTimestamp } from '../../api/time.ts';
import { PLUGIN } from '../../api/plugins.ts';
import type { BagPhoto, ExtractedBag } from '../../llm/extractBag.ts';
import {
  GatewayError,
  type Bean,
  type BeanBatch,
  type EnjoymentScale,
  type ShotAnnotations,
  type ShotDecision,
  type ShotRecord,
  type ShotSnapshot,
  type ShotStateEvent,
  type WireProfile,
  type Workflow,
  type WorkflowContext,
} from '../../api/types.ts';
import { LlmError, type ContentBlock, type LlmMessage, type PendingUiCall, type RunRequest, type RunResult, type ToolResultBlock } from '../../llm/types.ts';
import { SEARCH_FIRST_MESSAGE } from '../../llm/runner.ts';
import { WEB_SEARCH_TOOL } from '../../llm/webSearch.ts';
import { createToldList, type ToldList } from '../../coach/facts/told.ts';
import type { FunFact, FunFactsSource } from '../../coach/facts/types.ts';
import type { Bag } from '../../storage/types.ts';
import type { CoachUiPart, ShotVerdict } from '../types.ts';
import { createFakeStorage, createFakeTelemetry, SAMPLE_WORKFLOW, type FakeStorage, type FakeTelemetry } from '../../ui/testing/fakeServices.ts';
import { budgetState, createBudgetNotes } from '../../spend/budget.ts';
import type { CoachSource } from '../../storage/coachSource.ts';
import type { CoachBudget } from '../../storage/types.ts';

// ---------------------------------------------------------------------------
// Fixtures and fakes
// ---------------------------------------------------------------------------

const baseProfile: ProfileJson = {
  version: '2',
  title: 'D-Flow / default',
  notes: '',
  author: 'Decent',
  beverage_type: 'espresso',
  steps: [
    {
      name: 'Pouring',
      pump: 'flow',
      transition: 'fast',
      sensor: 'coffee',
      temperature: 88,
      seconds: 127,
      volume: 0,
      weight: 0,
      flow: 1.7,
      exit: null,
      limiter: { value: 8.5, range: 0.2 },
    },
  ],
  target_volume: 0,
  target_weight: 50,
  target_volume_count_start: 2,
  tank_temperature: 0,
};

function makeTemplate(id: string, name: string, profile: ProfileJson = baseProfile): Template {
  return {
    id,
    name,
    style: name,
    shape: `${name} shape`,
    description: 'desc',
    roastFit: ['medium'],
    decaidDefaultId: `profile:${id}`,
    source: { repo: 'decentespresso/decaid', file: `${id}.json`, commit: 'a45961b' },
    profile,
    levers: [],
    constraints: [],
  };
}

// D-Flow starts at the author's 1:2.8 (D57); the fake Londonium has no ratio, so v1 keeps its stop at 18 g.
const TEMPLATES = [
  { ...makeTemplate('d-flow', 'D-Flow'), startRatio: 2.8 },
  makeTemplate('londonium', 'Londonium', { ...baseProfile, target_weight: 42 }),
];

/** v1's ratio as the coach works it out: the author's, else the template's own stop at the 18 g reference dose. */
const startRatio = (template: Template) => template.startRatio ?? (template.profile.target_weight ?? 36) / REFERENCE_DOSE_G;

const NICHE: GrinderInfo = { model: 'Niche Zero', settingType: 'numeric', smallStep: 0.5, bigStep: 2, values: null };
const ENCORE: GrinderInfo = {
  model: 'Baratza Encore ESP',
  settingType: 'preset',
  smallStep: null,
  bigStep: null,
  values: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
};

/** What the engine handed the coach with the last proposal it had checked. */
let lastProposalContext: ProposalContext | null = null;

/** The samples of a shot that poured: every record holds them unless a test says otherwise (the summary is the stub's). */
const POURED: ShotSnapshot[] = syntheticShotRecord({ endS: 12 }).measurements;
/** A real DE1's run stopped with the pour's first frame: four frames of preheat, one of preinfusion (D204). */
const FIRST_FRAME_ONLY: ShotSnapshot[] = (shot09 as unknown as ShotRecord).measurements;
/** A run Decaid kept with preheat alone. */
const PREHEAT_ONLY: ShotSnapshot[] = POURED.filter((sample) => sample.machine.state.substate === 'preparingForShot');
/** POURED's preheat and its first `seconds` of pour, as Decaid keeps a run stopped then. */
function pouredFor(seconds: number): ShotSnapshot[] {
  const start = POURED.findIndex((sample) => sample.machine.state.substate !== 'preparingForShot');
  const began = parseDecaidTimestamp(POURED[start]!.machine.timestamp);
  return POURED.filter((sample, i) => i < start || parseDecaidTimestamp(sample.machine.timestamp) - began <= seconds * 1000);
}
/** A stop a moment late: 1.5 s of pour, under the 2 s a shot needs (D204). */
const UNDER_TWO_SECONDS = pouredFor(1.5);
/** A shot stopped early, but past 2 s of pour: still a shot (D204). */
const PAST_TWO_SECONDS = pouredFor(2.6);

const summary: ShotSummary = {
  shotId: 'shot-1',
  timestamp: '2026-10-03T08:00:00.000000',
  profileTitle: 'Kiambu AA v1',
  durationS: 30,
  doseG: 18,
  yieldG: 50.2,
  ratio: 2.79,
  targetYieldG: 50,
  timeToFirstDropS: 8,
  preinfusionEndS: 10,
  peakPressureBar: 8.4,
  peakPressureAtS: 14,
  meanPourFlowMlS: 1.7,
  meanPourWeightFlowGs: 1.6,
  meanTempC: 88,
  tempDeviationC: 0.3,
  resistanceTrend: 'flat',
  channelingFlags: [],
  stopReason: 'targetWeight',
  phases: [],
  series: { tS: [0], pressure: [0], flow: [0], weight: [0], weightFlow: [0], temperature: [88], targetPressure: [null], targetFlow: [null] },
};

function plan(input: ProposeAdjustment, profile: ProfileJson): ChangePlan {
  if (input.variable === 'profile') {
    const from = profile.steps[0]!.temperature;
    return {
      variable: 'profile',
      leverId: 'temp',
      label: 'Brew temperature',
      unit: '°C',
      from,
      to: input.value,
      newProfile: { ...profile, steps: profile.steps.map((s) => ({ ...s, temperature: input.value! })) },
      contextPatch: {},
      diffLines: [`Brew temperature: ${from} °C -> ${input.value} °C`],
      manualSteps: [],
      summary: input.summary,
      createsVersion: true,
    };
  }
  return {
    variable: input.variable,
    leverId: null,
    label: null,
    unit: null,
    from: null,
    to: null,
    newProfile: null,
    contextPatch: {},
    diffLines: [],
    manualSteps: input.variable === 'grind' ? ['Grind 1 step finer'] : [],
    summary: input.summary,
    createsVersion: false,
  };
}

const coach: CoachPort = {
  templates: TEMPLATES,
  getTemplate: (id) => TEMPLATES.find((t) => t.id === id),
  // The fun facts mode it was asked for (D198), so a test can tell the prompts apart.
  systemPrompt: (funFacts) => `SYSTEM ${funFacts}`,
  toolDescription: (name) => `desc ${name}`,
  readLeverValues: (_t, p) => ({ temp: p.steps[0]!.temperature }),
  validateProposal(input, context) {
    lastProposalContext = context;
    // Grind moves need no lever: the coach's own validator works them out on Decaid's grinder (D62).
    if (input.variable === 'grind') return validateWithCoach(input, context);
    // So does a version brought back (D-QAU-2): this one-step profile is no template's shape, so its card lists the profile's differences.
    if (input.variable === 'version') return validateWithCoach(input, context);
    if (input.variable === 'profile') {
      if (input.lever !== 'temp' || input.value === null) return { ok: false, errors: ['Only temp exists here.'] };
      if (Math.abs(input.value - context.profile.steps[0]!.temperature) > 2) {
        return { ok: false, errors: ['temp: at most 2.0 °C per step.'] };
      }
    }
    return { ok: true, plan: plan(input, context.profile) };
  },
  // The coach's own check (D127): a fresh expectedEffect that names a taste goes back to the model.
  proposalWordingError,
  summarizeShot: () => summary,
  versionTitle: (name, n) => `${name} v${n}`,
  buildVersionProfile: (_t, base, title) => ({ ...base, title }),
  buildStartingProfile: (template, doseG) => ({
    ...template.profile,
    target_weight: Math.round(startRatio(template) * (knownDose(doseG) ?? REFERENCE_DOSE_G)),
  }),
  knownDose,
  referenceDoseG: REFERENCE_DOSE_G,
  doseRange: { min: DOSE_RULES.min, max: DOSE_RULES.max },
  profileId: (p) => `id:${JSON.stringify((p as ProfileJson).steps)}:${(p as ProfileJson).target_weight}`,
  withOther: (options) => [...options.filter((o) => o.toLowerCase() !== 'other'), OTHER_OPTION],
  roastLine,
  async runQuery(name, input, context) {
    if (name === TOOL.getBagHistory) return { content: JSON.stringify({ versions: context.versions.length }), isError: false };
    // DYE2's setups are the coach's own query over what the engine read (6.5).
    if (name === TOOL.getRecentSetups) return runQueryTool(name, input, { ...context, source: createShotSource([]) });
    const ref = (input as { shot?: string }).shot ?? 'latest';
    const shot = await context.source.resolve(ref);
    if (!shot) return { content: 'No such shot.', isError: true };
    return { content: JSON.stringify({ shotId: shot.record.id, values: [1, 2] }), isError: false };
  },
};

interface ApiCall {
  method: string;
  args: unknown[];
}

/** How POST /machine/profile answers: a status, an error, or 'hold' until the test answers through `machine.held`. */
type BarrierAnswer = MachineProfileStatus | Error | 'hold';

const machine = {
  loaded: SAMPLE_WORKFLOW.profile as ProfileJson,
  /** The workflow context as Decaid keeps it: merged field by field, extras key by key. */
  context: { ...SAMPLE_WORKFLOW.context } as WorkflowContext,
  failActivations: 0,
  failUpdates: 0,
  missingShots: new Set<string>(),
  /** Shots Decaid saves late: how many more GETs answer 404. */
  shotMisses: new Map<string, number>(),
  /** The samples a shot's record holds, when not a pour's (D204). */
  samples: new Map<string, ShotSnapshot[]>(),
  /** The profile as the last workflow PUT answered it (a copy, as over the wire). */
  returned: null as WireProfile | null,
  barrier: 'loaded' as BarrierAnswer,
  held: null as { resolve(answer: MachineProfileStatus): void; reject(error: Error): void } | null,
  /** Shot annotations as Decaid keeps them: deep-merged, notes replaced. */
  annotations: new Map<string, ShotAnnotations>(),
  failShotUpdates: 0,
  /** How many more GET /workflow calls fail. */
  failWorkflowReads: 0,
  /** GET /workflow calls wait until the test calls `releaseWorkflowReads()`, as a slow Decaid's do. */
  holdWorkflowReads: false,
  heldWorkflowReads: [] as Array<() => void>,
  /** Decaid's grinder library, by id (D62). */
  grinders: new Map<string, GrinderInfo>(),
  /** How many more grinder reads fail. */
  failGrinderReads: 0,
  /** Grinder reads wait until the test calls `releaseGrinderReads()`. */
  holdGrinderReads: false,
  heldGrinderReads: [] as Array<() => void>,
  /** Every grinder read so far, so a test can wait until the engine has its answer. */
  grinderReads: [] as Array<Promise<unknown>>,
  /** The grinders an add finds by model (D125); their dials are in `grinders`. */
  library: [] as Array<{ id: string; model: string; burrs: string | null }>,
  /** How many more grinder adds fail as if Decaid were away. */
  failGrinderAdds: 0,
  /** An older Decaid without the grinder library: its routes answer a plain 404. */
  noGrinderLibrary: false,
  /** POST /profiles answers 400 for any parent (a Decaid without the template's bundled default). */
  parentMissing: false,
  /** POST /profiles answers with a record Decaid already had (the same content). */
  dedupe: false,
  /** The next POST /profiles fails with this error. */
  createError: null as Error | null,
  /**
   * Whether this Decaid has the bean library (D102). Off by default, as on a
   * Decaid without the routes, so other tests never see CafAI add a bag to it.
   */
  beanLibrary: false,
  /** Decaid's bean library: beans and their batches. */
  beans: [] as Bean[],
  batches: [] as BeanBatch[],
  /** How many more bean library calls fail as if Decaid were away. */
  failBeanCalls: 0,
  /** Bean library calls wait until the test calls `releaseBeanCalls()`. */
  holdBeanCalls: false,
  heldBeanCalls: [] as Array<() => void>,
  /** The next PUT /workflow is refused with this error. */
  workflowRefusal: null as GatewayError | null,
  /** What Decaid's rating scale probe answers (D101): 10, 100, null when it could not be asked, or something that tells neither. */
  enjoymentScale: 10 as EnjoymentScale | null | 'unreadable',
  /** The next PUT /shots/{id} is refused with this error. */
  shotRefusal: null as GatewayError | null,
  /** Shot records come back without the profile in their workflow (5.10). */
  recordsWithoutProfile: false,
  /** GET /shots/{id} answers something CafAI cannot read. */
  unreadableRecords: false,
  /**
   * Decaid's key-value store as the plugins left it (D103), by
   * "namespace/key"; a function answers each read anew (and may throw, as
   * when Decaid is away).
   */
  store: new Map<string, unknown>(),
  /** A loaded plugin's endpoint replies, by "pluginId/endpoint"; an Error fails the call. */
  pluginEndpoints: new Map<string, unknown>(),
};

/** The coach's model reading a photo of a bag (6.8): what it was asked, and what it answers. */
const reader = {
  asked: [] as Array<{ model: string; photo: BagPhoto }>,
  answer: null as ExtractedBag | Error | null,
};

/** How the real client fails when Decaid does not answer. */
const unreachable = (path: string) => new GatewayError(0, path, 'Decaid is not reachable.', 'network');

function releaseGrinderReads(): void {
  machine.holdGrinderReads = false;
  for (const release of machine.heldGrinderReads.splice(0)) release();
}

function releaseWorkflowReads(): void {
  machine.holdWorkflowReads = false;
  for (const release of machine.heldWorkflowReads.splice(0)) release();
}

function releaseBeanCalls(): void {
  machine.holdBeanCalls = false;
  for (const release of machine.heldBeanCalls.splice(0)) release();
}

function mergeContext(base: WorkflowContext, patch: WorkflowContext): WorkflowContext {
  return { ...base, ...patch, extras: { ...base.extras, ...patch.extras } };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Decaid's PUT /shots/{id}: maps merge recursively, everything else is replaced. */
function deepMerge(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const result = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const current = result[key];
    result[key] = isPlainObject(current) && isPlainObject(value) ? deepMerge(current, value) : value;
  }
  return result;
}

function makeApi(calls: ApiCall[]): ApiPort {
  let ids = 0;
  // Like the machine: a shot runs whatever profile was activated last.
  machine.loaded = SAMPLE_WORKFLOW.profile as ProfileJson;
  machine.context = { ...SAMPLE_WORKFLOW.context } as WorkflowContext;
  machine.failActivations = 0;
  machine.failUpdates = 0;
  machine.missingShots.clear();
  machine.shotMisses.clear();
  machine.samples.clear();
  machine.returned = null;
  machine.barrier = 'loaded';
  machine.held = null;
  machine.annotations.clear();
  machine.failShotUpdates = 0;
  machine.failWorkflowReads = 0;
  machine.holdWorkflowReads = false;
  machine.heldWorkflowReads = [];
  machine.grinders.clear();
  machine.failGrinderReads = 0;
  machine.holdGrinderReads = false;
  machine.heldGrinderReads = [];
  machine.grinderReads = [];
  machine.library = [];
  machine.failGrinderAdds = 0;
  machine.noGrinderLibrary = false;
  machine.parentMissing = false;
  machine.dedupe = false;
  machine.createError = null;
  machine.beanLibrary = false;
  machine.beans = [];
  machine.batches = [];
  machine.failBeanCalls = 0;
  machine.holdBeanCalls = false;
  machine.heldBeanCalls = [];
  machine.workflowRefusal = null;
  machine.enjoymentScale = 10;
  machine.shotRefusal = null;
  machine.recordsWithoutProfile = false;
  machine.unreadableRecords = false;
  machine.store = new Map();
  machine.pluginEndpoints = new Map();
  const shotRecord = (id: string) => {
    const workflow: Record<string, unknown> = { ...SAMPLE_WORKFLOW, profile: machine.loaded, context: machine.context };
    if (machine.recordsWithoutProfile) delete workflow.profile;
    const annotations = machine.annotations.get(id);
    const measurements = machine.samples.get(id) ?? POURED;
    return { id, timestamp: '', createdAt: '', updatedAt: '', workflow, measurements, ...(annotations ? { annotations } : {}) } as unknown as ShotRecord;
  };
  /** A bean library call: 404 without the library, fails while Decaid is away, else answers. */
  const beanCall = async <T>(method: string, args: unknown[], answer: () => T): Promise<T> => {
    calls.push({ method, args });
    if (machine.holdBeanCalls) await new Promise<void>((resolve) => machine.heldBeanCalls.push(resolve));
    if (!machine.beanLibrary) throw new GatewayError(404, '/api/v1/beans', 'Route not found', 'http');
    if (machine.failBeanCalls > 0) {
      machine.failBeanCalls -= 1;
      throw unreachable('/api/v1/beans');
    }
    return answer();
  };
  return {
    getWorkflow: async () => {
      calls.push({ method: 'getWorkflow', args: [] });
      if (machine.holdWorkflowReads) await new Promise<void>((resolve) => machine.heldWorkflowReads.push(resolve));
      if (machine.failWorkflowReads > 0) {
        machine.failWorkflowReads -= 1;
        throw unreachable('/api/v1/workflow');
      }
      return { ...SAMPLE_WORKFLOW, profile: machine.loaded, context: machine.context } as Workflow;
    },
    listBeans: () => beanCall('listBeans', [], () => machine.beans.filter((bean) => bean.archived !== true)),
    // Archived batches too: CafAI must leave them out itself.
    listBatches: (beanId) => beanCall('listBatches', [beanId], () => machine.batches.filter((batch) => batch.beanId === beanId)),
    listAllBatches: (options) =>
      beanCall('listAllBatches', [options], () => machine.batches.filter((batch) => options?.includeArchived === true || batch.archived !== true)),
    readStore: async (namespace, key) => {
      calls.push({ method: 'readStore', args: [namespace, key] });
      const value = machine.store.get(`${namespace}/${key}`);
      return typeof value === 'function' ? (value as () => unknown)() : (value ?? null);
    },
    getPluginEndpoint: async (pluginId, endpoint) => {
      calls.push({ method: 'getPluginEndpoint', args: [pluginId, endpoint] });
      const reply = machine.pluginEndpoints.get(`${pluginId}/${endpoint}`);
      if (reply instanceof Error) throw reply;
      return reply ?? null;
    },
    createBean: (request) =>
      beanCall('createBean', [request], () => {
        const bean: Bean = { id: `bean-${machine.beans.length + 1}`, archived: false, ...request };
        machine.beans.push(bean);
        return bean;
      }),
    createBatch: (beanId, request) =>
      beanCall('createBatch', [beanId, request], () => {
        const batch: BeanBatch = { id: `batch-${machine.batches.length + 1}`, beanId, frozen: false, archived: false, ...request };
        machine.batches.push(batch);
        return batch;
      }),
    probeEnjoymentScale: async () => {
      calls.push({ method: 'probeEnjoymentScale', args: [] });
      if (machine.enjoymentScale === 'unreadable') {
        throw new GatewayError(200, '/api/v1/shots/cafai-probe', "Decaid sent a reply CafAI doesn't recognise.", 'unexpected_reply');
      }
      return machine.enjoymentScale;
    },
    // As addOrFindGrinder does: the grinder with the same model, case aside, else a new one.
    addGrinder: async (request) => {
      calls.push({ method: 'addGrinder', args: [request] });
      if (machine.noGrinderLibrary) throw new GatewayError(404, '/api/v1/grinders', 'Route not found', 'http');
      if (machine.failGrinderAdds > 0) {
        machine.failGrinderAdds -= 1;
        throw unreachable('/api/v1/grinders');
      }
      const known = machine.library.find((entry) => entry.model.toLowerCase() === request.model.toLowerCase());
      if (known) return { ...known, info: machine.grinders.get(known.id)!, added: false };
      const added = { id: `g-added-${machine.library.length + 1}`, model: request.model, burrs: request.burrs ?? null };
      const preset = request.settingType === 'preset';
      const info: GrinderInfo = {
        model: request.model,
        settingType: preset ? 'preset' : 'numeric',
        smallStep: preset ? null : (request.settingSmallStep ?? null),
        bigStep: preset ? null : (request.settingBigStep ?? null),
        values: preset ? (request.settingValues ?? null) : null,
      };
      machine.library.push(added);
      machine.grinders.set(added.id, info);
      return { ...added, info, added: true };
    },
    getGrinder: (id) => {
      calls.push({ method: 'getGrinder', args: [id] });
      const read = (async () => {
        if (machine.holdGrinderReads) await new Promise<void>((resolve) => machine.heldGrinderReads.push(resolve));
        if (machine.failGrinderReads > 0) {
          machine.failGrinderReads -= 1;
          throw new GatewayError(0, `/api/v1/grinders/${id}`, 'Could not reach Decaid.', 'network');
        }
        return machine.grinders.get(id) ?? null;
      })();
      machine.grinderReads.push(read);
      return read;
    },
    updateWorkflow: async (patch) => {
      if (machine.failUpdates > 0) {
        machine.failUpdates -= 1;
        throw unreachable('/api/v1/workflow');
      }
      if (machine.workflowRefusal) {
        const refusal = machine.workflowRefusal;
        machine.workflowRefusal = null;
        calls.push({ method: 'updateWorkflow (refused)', args: [patch] });
        throw refusal;
      }
      calls.push({ method: 'updateWorkflow', args: [patch] });
      return SAMPLE_WORKFLOW;
    },
    activateProfile: async (profile: ProfileJson, context: WorkflowContext) => {
      if (machine.failActivations > 0) {
        machine.failActivations -= 1;
        throw new Error('Decaid said no.');
      }
      calls.push({ method: 'activateProfile', args: [profile, context] });
      machine.loaded = profile;
      machine.context = mergeContext(machine.context, context);
      machine.returned = { ...profile };
      return { ...SAMPLE_WORKFLOW, profile: machine.returned } as Workflow;
    },
    loadProfileOnMachine: async (profile) => {
      calls.push({ method: 'loadProfileOnMachine', args: [profile] });
      const answer = machine.barrier;
      if (answer === 'hold') {
        return new Promise<MachineProfileStatus>((resolve, reject) => {
          machine.held = { resolve, reject };
        });
      }
      if (answer instanceof Error) throw answer;
      return answer;
    },
    updateShot: async (id, patch) => {
      if (machine.failShotUpdates > 0) {
        machine.failShotUpdates -= 1;
        throw unreachable(`/api/v1/shots/${id}`);
      }
      if (machine.shotRefusal) {
        const refusal = machine.shotRefusal;
        machine.shotRefusal = null;
        calls.push({ method: 'updateShot (refused)', args: [id, patch] });
        throw refusal;
      }
      calls.push({ method: 'updateShot', args: [id, patch] });
      const merged = deepMerge((machine.annotations.get(id) ?? {}) as Record<string, unknown>, (patch.annotations ?? {}) as Record<string, unknown>);
      machine.annotations.set(id, merged as ShotAnnotations);
      return shotRecord(id);
    },
    createProfileVersion: async (request) => {
      calls.push({ method: 'createProfileVersion', args: [request] });
      if (machine.createError) {
        const error = machine.createError;
        machine.createError = null;
        throw error;
      }
      if (request.parentId !== undefined && machine.parentMissing) {
        throw new GatewayError(400, '/api/v1/profiles', `Invalid argument(s): Parent profile not found: ${request.parentId}`);
      }
      ids += 1;
      return {
        record: {
          id: `profile:${ids}`,
          profile: request.profile,
          metadataHash: '',
          compoundHash: '',
          parentId: request.parentId ?? null,
          visibility: 'visible',
          isDefault: false,
          createdAt: '',
          updatedAt: '',
          metadata: null,
        },
        deduped: machine.dedupe,
      };
    },
    getShot: async (id) => {
      calls.push({ method: 'getShot', args: [id] });
      if (machine.unreadableRecords) {
        throw new GatewayError(200, `/api/v1/shots/${id}`, "Decaid sent a reply CafAI doesn't recognise.", 'unexpected_reply');
      }
      if (machine.missingShots.has(id)) throw new GatewayError(404, `/api/v1/shots/${id}`, 'Shot not found', 'http');
      const misses = machine.shotMisses.get(id) ?? 0;
      if (misses > 0) {
        machine.shotMisses.set(id, misses - 1);
        throw new GatewayError(404, `/api/v1/shots/${id}`, 'Shot not found', 'http');
      }
      return shotRecord(id);
    },
    getLatestShot: async () => null,
  };
}

/** Timers the test fires by hand (the outbox's 30 s retry). */
function manualTimers() {
  const scheduled = new Map<number, () => void>();
  const delays = new Map<number, number>();
  let next = 0;
  const timers: OutboxTimers = {
    setTimeout(callback, ms) {
      next += 1;
      scheduled.set(next, callback);
      delays.set(next, ms);
      return next;
    },
    clearTimeout(handle) {
      scheduled.delete(handle as number);
      delays.delete(handle as number);
    },
  };
  return {
    timers,
    delays: () => [...delays.values()],
    fire() {
      const due = [...scheduled.values()];
      scheduled.clear();
      delays.clear();
      for (const callback of due) callback();
    },
  };
}

/** Whether the page is in view, as the test sets it; hide() and show() tell the engine, like visibilitychange. */
function fakeVisibility() {
  let visible = true;
  const listeners = new Set<() => void>();
  const set = (next: boolean) => {
    visible = next;
    for (const listener of [...listeners]) listener();
  };
  const visibility: PageVisibility = {
    visible: () => visible,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  return { visibility, hide: () => set(false), show: () => set(true), listeners: () => listeners.size };
}

/** One scripted assistant turn per model call. */
type Script = () => ContentBlock[];

/**
 * A faithful miniature of runConversation: streams the scripted text,
 * appends the turn, runs auto tools and loops, stops on valid UI calls.
 * `runs` gets every run's request: its prompt, tools and server tools.
 */
function makeLlm(scripts: Script[], requests: LlmMessage[][], runs: RunRequest[] = []): LlmPort {
  return {
    provider: {
      id: 'fake',
      stream: () => {
        throw new Error('unused');
      },
    },
    toolDefinition: (name, description) => ({ name, description, inputSchema: {} }),
    validator: (schema: ZodType) => (input) => {
      const parsed = schema.safeParse(input);
      return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: parsed.error.message };
    },
    async readBag(request) {
      reader.asked.push(request);
      if (reader.answer instanceof Error) throw reader.answer;
      if (!reader.answer) throw new Error('No photo answer scripted');
      return reader.answer;
    },
    async run(request): Promise<RunResult> {
      runs.push(request);
      let messages = request.messages;
      for (;;) {
        requests.push(messages);
        const script = scripts.shift();
        if (!script) throw new Error('No scripted turn left');
        const content = script();
        request.onTurnStart?.();
        for (const block of content) if (block.type === 'text') request.onTextDelta?.(block.text);
        await request.onAppend({ role: 'assistant', content });
        messages = [...messages, { role: 'assistant', content }];
        const pendingUiCalls: PendingUiCall[] = [];
        const results: ToolResultBlock[] = [];
        for (const block of content) {
          if (block.type !== 'tool_use') continue;
          const tool = request.tools.find((t) => t.definition.name === block.name);
          // As the runner answers a tool the run does not offer.
          if (!tool) {
            results.push({ type: 'tool_result', tool_use_id: block.id, content: `Unknown tool "${block.name}".`, is_error: true });
            continue;
          }
          const validation = tool.validate(block.input);
          if (!validation.ok) {
            results.push({ type: 'tool_result', tool_use_id: block.id, content: validation.error, is_error: true });
          } else if (tool.kind === 'auto') {
            const outcome = await tool.execute!(validation.value, { id: block.id });
            results.push({ type: 'tool_result', tool_use_id: block.id, content: outcome.content, ...(outcome.isError ? { is_error: true } : {}) });
          } else {
            pendingUiCalls.push({ id: block.id, name: block.name, input: validation.value });
          }
        }
        if (pendingUiCalls.length > 0) {
          return { pendingUiCalls, heldResults: results, stopReason: 'tool_use', finalText: '' };
        }
        if (results.length === 0) return { pendingUiCalls, heldResults: [], stopReason: 'end_turn', finalText: '' };
        const user: LlmMessage = { role: 'user', content: results };
        await request.onAppend(user);
        messages = [...messages, user];
      }
    },
  };
}

const text = (t: string): ContentBlock => ({ type: 'text', text: t });
const toolUse = (id: string, name: string, input: unknown): ContentBlock => ({ type: 'tool_use', id, name, input });

const saveBag = toolUse('t-save', TOOL.saveBagDetails, {
  name: 'Kiambu AA',
  roaster: 'Square Mile',
  origin: 'Kenya',
  roastLevel: 'light',
  process: 'washed',
  notes: null,
});
const proposeTemplates = toolUse('t-tpl', TOOL.proposeTemplates, {
  suggestions: [
    { templateId: 'd-flow', confidence: 'high', reason: 'Fits a light washed Kenyan.' },
    { templateId: 'londonium', confidence: 'low', reason: 'If you like it heavier.' },
  ],
});
const askTaste = toolUse('t-ask', TOOL.askUser, {
  question: 'How did it taste?',
  options: ['Sour', 'Bitter', 'other'],
  multiSelect: false,
});
const proposeTemp = toolUse('t-adj', TOOL.proposeAdjustment, {
  variable: 'profile',
  lever: 'temp',
  value: 89,
  grind: null,
  summary: 'Raise brew temperature by 1 °C',
  rationale: 'Sour with a fast first drop.',
  expectedEffect: 'More extraction at the same flow.',
  tips: ['Keep the dose the same.'],
});

function lastUserTurn(requests: LlmMessage[][]): ContentBlock[] {
  const messages = requests[requests.length - 1]!;
  const last = messages[messages.length - 1]!;
  expect(last.role).toBe('user');
  return last.content;
}

function parsed(block: ContentBlock | undefined): unknown {
  if (!block || block.type !== 'tool_result') throw new Error('not a tool_result');
  return JSON.parse(block.content);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

/** The CafAI version id the fake machine's workflow context is tagged with. */
function taggedId(): unknown {
  return (machine.context.extras?.cafai as { versionId?: unknown } | undefined)?.versionId;
}

describe('coach engine', () => {
  let storage: FakeStorage;
  let telemetry: FakeTelemetry;
  let apiCalls: ApiCall[];
  let requests: LlmMessage[][];
  /** Every model run the engine asked for, with its prompt and tools. */
  let runs: RunRequest[];
  let scripts: Script[];
  let engine: CoachEngine;
  let timers: ReturnType<typeof manualTimers>;
  /** The machine check's 30 s beat, fired by hand. */
  let checks: ReturnType<typeof manualTimers>;
  let view: ReturnType<typeof fakeVisibility>;
  /** The engine's clock: tests move it on to space events apart. */
  let nowMs: number;
  /** Decaid's plugins that are running (D103). None by default. */
  let loadedPlugins: Set<string>;

  function build(extra: Partial<EngineDeps> = {}): CoachEngine {
    let counter = 0;
    return createCoachEngine({
      storage,
      telemetry,
      api: makeApi(apiCalls),
      coach,
      llm: makeLlm(scripts, requests, runs),
      clock: { now: () => new Date(nowMs), sleep: async () => {} },
      newId: (prefix) => `${prefix}-${++counter}-${Math.random().toString(16).slice(2, 6)}`,
      timers: timers.timers,
      checkTimers: checks.timers,
      visibility: view.visibility,
      plugins: { isLoaded: (id) => loadedPlugins.has(id) },
      ...extra,
    });
  }

  beforeEach(async () => {
    storage = createFakeStorage();
    storage.apiKey = 'sk-ant-test';
    telemetry = createFakeTelemetry();
    apiCalls = [];
    requests = [];
    runs = [];
    scripts = [];
    timers = manualTimers();
    checks = manualTimers();
    view = fakeVisibility();
    nowMs = Date.parse('2026-10-03T08:00:00Z');
    loadedPlugins = new Set();
    reader.asked = [];
    reader.answer = null;
    engine = build();
    await engine.start();
  });

  afterEach(() => {
    engine.dispose();
  });

  const allParts = (): CoachUiPart[] => engine.getState().messages.flatMap((m) => m.parts);
  const notices = () => allParts().filter((p): p is Extract<CoachUiPart, { kind: 'notice' }> => p.kind === 'notice');
  const progressNotices = () => notices().filter((p) => p.progress !== undefined);
  const callsOf = (method: string) => apiCalls.filter((c) => c.method === method);
  /** Let everything already queued in the engine run: a tap on a card that does not exist queues behind it and does nothing. */
  const drain = () => engine.declineChange('no-such-card');
  /** A new bag, with its bean card's read of Decaid's library done (in the background, landing in turn). */
  const openBag = async () => {
    await engine.newBag();
    await vi.waitFor(() => expect(allParts().some((p) => p.kind === 'beanPicker' && p.loading === true)).toBe(false));
    await drain();
  };

  async function throughTemplatePick() {
    await engine.newBag();
    expect(engine.getState().phase).toBe('intake');
    scripts.push(() => [text('Lovely. Here is where I would start.'), saveBag, proposeTemplates]);
    await engine.sendText('Kiambu AA, light, washed');
    expect(engine.getState().phase).toBe('choosing_template');
    scripts.push(() => [text('Loaded. Pull a shot.')]);
    await engine.pickTemplate('t-tpl', 'd-flow');
  }

  /** Start another bag through intake and a template pick. */
  async function anotherBag(name: string, templateId: 'd-flow' | 'londonium') {
    await engine.newBag();
    scripts.push(() => [
      toolUse('t-save-2', TOOL.saveBagDetails, { name, roaster: null, origin: null, roastLevel: 'medium', process: null, notes: null }),
      toolUse('t-tpl-2', TOOL.proposeTemplates, {
        suggestions: [
          { templateId, confidence: 'high', reason: 'Fits.' },
          { templateId: templateId === 'd-flow' ? 'londonium' : 'd-flow', confidence: 'low', reason: 'Maybe.' },
        ],
      }),
    ]);
    await engine.sendText(`${name}, medium`);
    scripts.push(() => [text('Loaded.')]);
    await engine.pickTemplate('t-tpl-2', templateId);
    return engine.getState().activeBag!.id;
  }

  /** Pull a shot and report whether it was logged against the active version. */
  async function shotIsCredited(shotId: string): Promise<boolean> {
    const before = engine.getState().messages.length;
    scripts.push(() => [text('Got it.'), askTaste]);
    telemetry.emitShot({ type: 'started', shotId });
    telemetry.emitShot({ type: 'finished', shotId, stopReason: 'targetWeight' });
    // Either a shot card (after its iteration was stored) or a warning arrives.
    await vi.waitFor(() => expect(engine.getState().messages.length).toBeGreaterThan(before));
    const credited = (await storage.iterations.listAll()).some((i) => i.shotId === shotId);
    if (credited) await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    else scripts.pop(); // the coach was not asked
    return credited;
  }

  async function throughShot() {
    await throughTemplatePick();
    scripts.push(() => [text('Got it.'), askTaste]);
    telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
    await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
  }

  /** Another shot in the open bag, credited, with the coach asking how it tasted. */
  async function pullAnother(shotId: string) {
    scripts.push(() => [text('Again?'), askTaste]);
    telemetry.emitShot({ type: 'finished', shotId, stopReason: 'targetWeight' });
    await vi.waitFor(() => expect(cardOf(shotId)).toBeDefined());
    await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
  }

  type ShotPart = Extract<CoachUiPart, { kind: 'shot' }>;
  const cardOf = (shotId: string) => allParts().find((p): p is ShotPart => p.kind === 'shot' && p.shotId === shotId);

  /**
   * The open bag's chat as an older CafAI stored it (each shot card changed
   * by `change`), read again: another bag and back, since a new engine would
   * also start a new fake Decaid.
   */
  async function asStoredBefore(change: (part: ShotPart) => ShotPart) {
    const bag = engine.getState().activeBag!;
    const stored = (await storage.conversations.get(bag.conversationId))!;
    const uiMessages = stored.uiMessages.map((m) => ({ ...m, parts: m.parts.map((p) => (p.kind === 'shot' ? change(p) : p)) }));
    await storage.conversations.put({ ...stored, uiMessages });
    await engine.newBag();
    await engine.selectBag(bag.id);
  }

  /** A card from before D126: no baseline, and the stars it was given, if any. */
  const before = (stars?: number) => ({ baseline: _baseline, rating: _rating, ...part }: ShotPart): ShotPart =>
    stars === undefined ? part : { ...part, stars };

  async function throughProposal() {
    await throughShot();
    scripts.push(() => [toolUse('t-series', TOOL.getShotSeries, { shot: 'latest', metric: 'pressure', fromS: null, toS: null })]);
    scripts.push(() => [proposeTemp]);
    await engine.answerOptions('t-ask', ['Sour'], null);
    expect(engine.getState().phase).toBe('awaiting_confirmation');
  }

  describe('usage events (D213)', () => {
    let events: string[];
    const count = (name: string) => events.filter((event) => event === name).length;

    beforeEach(async () => {
      engine.dispose();
      events = [];
      engine = build({ usage: { track: (event) => void events.push(event) } });
      await engine.start();
    });

    it('counts the first words, the bag, the load and the shot', async () => {
      await throughShot();
      expect(count('coach_message')).toBe(1);
      expect(count('bag_started')).toBe(1);
      expect(count('profile_loaded')).toBe(1);
      expect(count('shot_read')).toBe(1);
      expect(events.indexOf('bag_started')).toBeLessThan(events.indexOf('profile_loaded'));
      expect(events.indexOf('profile_loaded')).toBeLessThan(events.indexOf('shot_read'));
    });

    it('counts a tapped taste as a taste and a message, then a confirmed change and its load, then a version brought back', async () => {
      await throughProposal();
      expect(count('taste_given')).toBe(1);
      expect(count('coach_message')).toBe(2);
      scripts.push(() => [text('Done. v2 is on the machine.')]);
      await engine.confirmChange('t-adj');
      expect(count('change_confirmed')).toBe(1);
      expect(count('recipe_kept')).toBe(0);
      expect(count('profile_loaded')).toBe(2);
      scripts.push(() => [
        toolUse('t-back', TOOL.proposeAdjustment, {
          variable: 'version',
          lever: null,
          value: 1,
          grind: null,
          summary: 'Go back to v1',
          rationale: 'You asked for v1 again.',
          expectedEffect: 'The machine runs the recipe of v1 again.',
          tips: [],
        }),
      ]);
      await engine.sendText('Back to v1, please.');
      scripts.push(() => [text('Done. v3 is on the machine.')]);
      await engine.confirmChange('t-back');
      expect(count('version_restored')).toBe(1);
      expect(count('change_confirmed')).toBe(1);
      expect(count('profile_loaded')).toBe(3);
    });

    it('counts a coach turn that ends in an error', async () => {
      await engine.newBag();
      scripts.push(() => {
        throw new Error('overloaded');
      });
      await engine.sendText('Kiambu AA');
      expect(count('coach_message')).toBe(1);
      expect(count('coach_error')).toBe(1);
    });

    it('counts a bag once, however often the coach corrects its details', async () => {
      await throughTemplatePick();
      scripts.push(() => [
        toolUse('t-save-again', TOOL.saveBagDetails, {
          name: 'Kiambu AA',
          roaster: 'Square Mile',
          origin: 'Kenya',
          roastLevel: 'light',
          process: 'washed',
          notes: null,
        }),
      ]);
      scripts.push(() => [text('Fixed.')]);
      await engine.sendText('The roaster is Square Mile');
      expect(count('bag_started')).toBe(1);
      expect(count('coach_message')).toBe(2);
    });
  });

  describe('a long wait for the reply (D281, D282)', () => {
    let events: string[];
    /** Every run's signal, in order. */
    let signals: AbortSignal[];

    /** A point the fake reply waits at until the test opens it. */
    function gate() {
      let open = () => {};
      const passed = new Promise<void>((resolve) => {
        open = resolve;
      });
      return { passed, open: () => open() };
    }

    /** The engine with `first` as its first model run; later runs play the scripts as ever. */
    async function rebuildWith(first: (request: RunRequest) => Promise<RunResult>) {
      engine.dispose();
      events = [];
      signals = [];
      const scripted = makeLlm(scripts, requests, runs);
      let ran = false;
      const llm: LlmPort = {
        ...scripted,
        run(request) {
          signals.push(request.signal!);
          if (ran) return scripted.run(request);
          ran = true;
          return first(request);
        },
      };
      engine = build({ llm, usage: { track: (event) => void events.push(event) } });
      await engine.start();
      await engine.newBag();
    }

    /** As the provider fails once its signal aborts: an aborted LlmError. */
    const stopsOnAbort = (request: RunRequest) =>
      new Promise<RunResult>((_resolve, reject) => {
        request.signal!.addEventListener('abort', () => reject(new LlmError('aborted', 'The request was stopped.')), { once: true });
      });

    const ENDED: RunResult = { pendingUiCalls: [], heldResults: [], stopReason: 'end_turn', finalText: 'Lovely.' };

    it('keeps what the reply waits on as the provider says it, until its turn begins, and none once the reply ends', async () => {
      const waited = gate();
      const begun = gate();
      const writing = gate();
      const streaming = gate();
      await rebuildWith(async (request) => {
        request.onWaiting?.('Waiting for Claude on your computer.');
        request.onWaiting?.('Claude Code is starting on your computer.');
        await waited.passed;
        request.onWaiting?.('Your computer is waiting for Claude to answer.');
        await begun.passed;
        // The turn began: Claude thinks before it writes, which "Thinking…" says; what it waited on is over.
        request.onTurnStart?.();
        await writing.passed;
        request.onTextDelta?.('Lovely.');
        await streaming.passed;
        await request.onAppend({ role: 'assistant', content: [text('Lovely.')] });
        return ENDED;
      });
      expect(engine.getState().waitNote).toBeNull();
      const sending = engine.sendText('Kiambu AA, light, washed');
      await vi.waitFor(() => expect(engine.getState().waitNote).toBe('Claude Code is starting on your computer.'));
      expect(engine.getState().busy).toBe(true);
      waited.open();
      await vi.waitFor(() => expect(engine.getState().waitNote).toBe('Your computer is waiting for Claude to answer.'));
      begun.open();
      await vi.waitFor(() => expect(engine.getState().waitNote).toBeNull());
      expect(engine.getState().busy).toBe(true);
      writing.open();
      await vi.waitFor(() => expect(engine.getState().messages.at(-1)?.parts).toEqual([{ kind: 'text', text: 'Lovely.', streaming: true }]));
      expect(engine.getState().waitNote).toBeNull();
      streaming.open();
      await sending;
      expect(engine.getState()).toMatchObject({ busy: false, waitNote: null, error: null });
    });

    it('lets the note go when the reply fails too', async () => {
      await rebuildWith(async (request) => {
        request.onWaiting?.('Could not reach your computer. Trying again.');
        throw new LlmError('network', 'Could not reach CafAI Bridge at 192.168.1.20:8877.', 0, true);
      });
      await engine.sendText('Kiambu AA, light, washed');
      expect(engine.getState()).toMatchObject({ busy: false, waitNote: null, error: 'Could not reach CafAI Bridge at 192.168.1.20:8877.' });
      expect(events.filter((event) => event === 'coach_error')).toHaveLength(1);
    });

    it("stops waiting on Stop: the reply's request is aborted, the message stays, the banner offers Retry, and no coach error is counted", async () => {
      await rebuildWith((request) => {
        request.onWaiting?.('Claude is busy right now. Trying again (3 of 10).');
        return stopsOnAbort(request);
      });
      const sending = engine.sendText('Kiambu AA, light, washed');
      await vi.waitFor(() => expect(engine.getState().waitNote).toBe('Claude is busy right now. Trying again (3 of 10).'));
      expect(signals).toHaveLength(1);
      expect(signals[0]!.aborted).toBe(false);

      engine.stopReply();
      expect(signals[0]!.aborted).toBe(true);
      await sending;
      const stopped = engine.getState();
      expect(stopped).toMatchObject({ busy: false, waitNote: null, error: 'You stopped waiting for the coach. Tap Retry to ask again.' });
      expect(stopped.messages.filter((m) => m.role === 'user').flatMap((m) => m.parts)).toEqual([{ kind: 'text', text: 'Kiambu AA, light, washed' }]);
      expect(events).toContain('coach_message');
      expect(events).not.toContain('coach_error');

      // Retry asks again, with a request of its own.
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.retry();
      expect(signals).toHaveLength(2);
      expect(signals[1]).not.toBe(signals[0]);
      expect(signals[1]!.aborted).toBe(false);
      expect(engine.getState()).toMatchObject({ error: null, phase: 'choosing_template' });
      expect(events).not.toContain('coach_error');
    });

    it('does nothing on Stop while no reply is being asked for, or once it came', async () => {
      await rebuildWith(async (request) => {
        request.onTextDelta?.('Lovely.');
        await request.onAppend({ role: 'assistant', content: [text('Lovely.')] });
        return ENDED;
      });
      engine.stopReply();
      expect(engine.getState().error).toBeNull();
      await engine.sendText('Kiambu AA, light, washed');
      engine.stopReply();
      expect(signals[0]!.aborted).toBe(false);
      expect(engine.getState()).toMatchObject({ busy: false, error: null });
      expect(events).not.toContain('coach_error');
    });
  });

  it('starts a bag with the bean card, then the placeholder question, and sends the intake turn with context', async () => {
    await engine.newBag();
    const [card, question] = engine.getState().messages;
    expect(card).toMatchObject({ role: 'assistant', parts: [{ kind: 'beanPicker', choice: null }] });
    expect(question).toMatchObject({ role: 'assistant', parts: [{ kind: 'text', text: NEW_BAG_PROMPT }] });

    scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
    await engine.sendText('Kiambu AA, light, washed');
    const intake = requests[0]![0]!.content;
    expect(intake[0]).toEqual({ type: 'text', text: 'Kiambu AA, light, washed' });
    expect(intake[1]).toMatchObject({ type: 'text' });
    expect((intake[1] as { text: string }).text).toMatch(/^\[context\]\n\{"grinder"/);
    // Described in the chat: nothing came from Decaid's library or a photo, and no roast date is known yet;
    // today's date, on this device's calendar, for a roast date said in words.
    const local = new Date(nowMs);
    const today = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
    expect(JSON.parse((intake[1] as { text: string }).text.split('\n')[1]!)).toMatchObject({ bag: null, roast: null, today });

    const state = engine.getState();
    expect(state.activeBag?.name).toBe('Kiambu AA');
    const cards = state.messages.flatMap((m) => m.parts).find((p) => p.kind === 'templates');
    expect(cards).toMatchObject({ kind: 'templates', requestId: 't-tpl' });
    if (cards?.kind === 'templates') expect(cards.items.map((i) => i.templateId)).toEqual(['d-flow', 'londonium']);
  });

  it('creates, uploads and activates "<Bean> v1" on a template tap', async () => {
    await throughTemplatePick();
    const create = apiCalls.find((c) => c.method === 'createProfileVersion')!;
    expect((create.args[0] as { profile: ProfileJson }).profile.title).toBe('Kiambu AA v1');
    const activation = apiCalls.find((c) => c.method === 'activateProfile')!;
    expect(activation.args[1]).toMatchObject({ targetYield: 50, coffeeName: 'Kiambu AA', coffeeRoaster: 'Square Mile' });

    const state = engine.getState();
    expect(state.activeVersion).toMatchObject({ version: 1, title: 'Kiambu AA v1', status: 'active', templateId: 'd-flow' });
    expect(state.phase).toBe('awaiting_shot');
    // Held save_bag_details result first, then the pick, in tool_use order.
    const turn = lastUserTurn(requests);
    expect(parsed(turn[0])).toEqual({ saved: true });
    expect(parsed(turn[1])).toMatchObject({ picked: 'd-flow', version: 1, title: 'Kiambu AA v1', uploaded: true });
  });

  it('turns a finished shot into an iteration, a shot card and an event turn', async () => {
    await throughShot();
    expect(apiCalls.some((c) => c.method === 'getShot' && c.args[0] === 'shot-1')).toBe(true);
    const iterations = await storage.iterations.listAll();
    expect(iterations).toHaveLength(1);
    expect(iterations[0]).toMatchObject({ shotId: 'shot-1', profileVersion: 1, outcome: 'pending' });

    const turn = lastUserTurn(requests);
    const event = turn.find((b) => b.type === 'text') as { text: string };
    expect(event.text.startsWith('[event:shot_completed]\n')).toBe(true);
    const payload = JSON.parse(event.text.split('\n')[1]!);
    expect(payload).toMatchObject({ shotId: 'shot-1', version: 1, templateId: 'd-flow', levers: { temp: 88 } });
    expect(payload.summary.series).toBeUndefined();

    const parts = engine.getState().messages.flatMap((m) => m.parts);
    expect(parts.some((p) => p.kind === 'shot')).toBe(true);
    const options = parts.find((p) => p.kind === 'options');
    expect(options?.kind === 'options' && options.options).toEqual(['Sour', 'Bitter', OTHER_OPTION]);
  });

  it('records feedback, runs query tools and shows one bounded change as a diff', async () => {
    await throughProposal();
    const iteration = (await storage.iterations.listAll())[0]!;
    expect(iteration.feedback).toEqual({ question: 'How did it taste?', selected: ['Sour'], otherText: null });
    expect(iteration.proposal).toMatchObject({ variable: 'profile', lever: 'temp', value: 89 });

    const diff = engine.getState().messages.flatMap((m) => m.parts).find((p) => p.kind === 'diff');
    expect(diff).toMatchObject({
      kind: 'diff',
      requestId: 't-adj',
      status: 'pending',
      versionLabel: 'Kiambu AA v2',
      lines: ['Brew temperature: 88 °C -> 89 °C'],
    });
    // The ask_user answer went back as a tool_result; the query result looped inside the run.
    const answerTurn = requests[requests.length - 2]!;
    const answer = answerTurn[answerTurn.length - 1]!.content[0];
    expect(parsed(answer)).toEqual({ selected: ['Sour'], other: null });
  });

  it('records a version in Decaid’s library only after the machine took it', async () => {
    await throughProposal();
    const creates = () => apiCalls.filter((c) => c.method === 'createProfileVersion').length;
    const before = creates();
    machine.failActivations = 1;
    await engine.confirmChange('t-adj');
    expect(engine.getState().error).toMatch(/The change was not loaded/);
    expect(creates()).toBe(before);

    scripts.push(() => [text('Done.')]);
    await engine.retry();
    expect(creates()).toBe(before + 1);
    expect(engine.getState().activeVersion?.title).toBe('Kiambu AA v2');
  });

  it('applies a confirmed change as v2', async () => {
    await throughProposal();
    scripts.push(() => [text('Done. v2 is on the machine.')]);
    await engine.confirmChange('t-adj');

    const create = apiCalls.filter((c) => c.method === 'createProfileVersion')[1]!;
    const request = create.args[0] as { profile: ProfileJson; parentId?: string };
    expect(request.profile.title).toBe('Kiambu AA v2');
    expect(request.profile.steps[0]!.temperature).toBe(89);
    expect(request.parentId).toBe('profile:1');

    const state = engine.getState();
    expect(state.activeVersion).toMatchObject({ version: 2, status: 'active', change: { lever: 'temp', from: 88, to: 89 } });
    expect(state.versions.map((v) => `${v.version}:${v.status}`)).toEqual(['1:superseded', '2:active']);
    expect((await storage.iterations.listAll())[0]!.outcome).toBe('applied');
    expect(parsed(lastUserTurn(requests)[0])).toEqual({
      applied: true,
      variable: 'profile',
      version: 2,
      title: 'Kiambu AA v2',
      onMachine: true,
      loadError: null,
    });
  });

  it('declines a change and tells the model', async () => {
    await throughProposal();
    scripts.push(() => [text('OK.')]);
    await engine.declineChange('t-adj');
    expect(parsed(lastUserTurn(requests)[0])).toEqual({ applied: false, reason: 'The user declined.' });
    expect((await storage.iterations.listAll())[0]!.outcome).toBe('declined');
    expect(engine.getState().activeVersion?.version).toBe(1);
  });

  it('rejects an out-of-bounds proposal back to the model instead of showing it', async () => {
    await throughShot();
    scripts.push(() => [
      toolUse('t-bad', TOOL.proposeAdjustment, { ...(proposeTemp as { input: object }).input, value: 95 }),
    ]);
    // The runner answers the invalid call with is_error and the model retries in the same run.
    scripts.push(() => [text('Sorry, that was too big a jump. Pull one more shot first.')]);
    await engine.answerOptions('t-ask', ['Sour'], null);
    expect(engine.getState().phase).toBe('awaiting_shot');
    expect(engine.getState().messages.flatMap((m) => m.parts).some((p) => p.kind === 'diff')).toBe(false);
    const turn = lastUserTurn(requests);
    expect(turn[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't-bad', is_error: true });
    expect((turn[0] as { content: string }).content).toContain('at most 2.0');
    expect((await storage.iterations.listAll())[0]!.proposal).toBeNull();
  });

  it('answers pending UI calls as unanswered when the user types instead', async () => {
    await throughProposal();
    scripts.push(() => [text('Sure.')]);
    await engine.sendText('What does that change do, exactly?');
    const turn = lastUserTurn(requests);
    expect(parsed(turn[0])).toEqual({ answered: false, note: 'The user typed a message instead.' });
    expect(turn[1]).toEqual({ type: 'text', text: 'What does that change do, exactly?' });
  });

  it('answers the taste question with what was typed, as under Other, when it reads as the taste (D79, D275)', async () => {
    await throughShot();
    scripts.push(() => [text('Sure.')]);
    await engine.sendText('It was fine, actually');
    const turn = lastUserTurn(requests);
    expect(turn).toHaveLength(1);
    expect(parsed(turn[0])).toEqual({ selected: [], other: 'It was fine, actually' });
  });

  it('asks for an API key instead of calling the model, then recovers via refresh and retry', async () => {
    storage.apiKey = null;
    await engine.newBag();
    await engine.sendText('Kiambu AA, light');
    expect(requests).toHaveLength(0);
    expect(engine.getState().error).toMatch(/API key/);
    expect(engine.getState().hasApiKey).toBe(false);

    // Adding the key answers the message that was waiting for it.
    storage.apiKey = 'sk-ant-test';
    scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
    await engine.refresh();
    expect(engine.getState().hasApiKey).toBe(true);
    expect(engine.getState().error).toBeNull();
    expect(requests).toHaveLength(1);
    expect(engine.getState().phase).toBe('choosing_template');
  });

  it('recovers pending choices after a reload', async () => {
    await throughShot();
    engine.dispose();
    engine = build();
    await engine.start();
    expect(engine.getState().phase).toBe('awaiting_feedback');
    expect(engine.getState().activeVersion?.version).toBe(1);

    scripts.push(() => [text('Thanks.')]);
    await engine.answerOptions('t-ask', ['Bitter'], null);
    expect(parsed(lastUserTurn(requests)[0])).toEqual({ selected: ['Bitter'], other: null });
  });

  describe('expectedEffect is mechanics, never a taste (D127)', () => {
    const proposal = (id: string, expectedEffect: string) =>
      toolUse(id, TOOL.proposeAdjustment, { ...(proposeTemp as { input: Record<string, unknown> }).input, expectedEffect });

    it('sends a fresh change that promises a taste back to the coach, and shows the one it writes instead', async () => {
      await throughShot();
      scripts.push(() => [proposal('t-adj', 'Sweeter, less sharp.')]);
      scripts.push(() => [proposal('t-adj-2', 'More extraction at the same flow.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);

      // The first went back as an error naming the word, inside the same run; the second is the card.
      expect(lastUserTurn(requests)[0]).toMatchObject({
        type: 'tool_result',
        tool_use_id: 't-adj',
        is_error: true,
        content: expect.stringContaining('expectedEffect names a taste ("Sweeter")'),
      });
      const diffs = allParts().filter((p) => p.kind === 'diff');
      expect(diffs).toEqual([expect.objectContaining({ requestId: 't-adj-2', status: 'pending', expectedEffect: 'More extraction at the same flow.' })]);
      expect(engine.getState().phase).toBe('awaiting_confirmation');
    });

    it('names a wrong number and a taste in one correction, so one retry fixes both', async () => {
      await throughShot();
      const both = toolUse('t-adj', TOOL.proposeAdjustment, {
        ...(proposeTemp as { input: Record<string, unknown> }).input,
        value: 93,
        expectedEffect: 'A rounder cup.',
      });
      scripts.push(() => [both]);
      scripts.push(() => [proposal('t-adj-2', 'More extraction at the same flow.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      const correction = lastUserTurn(requests)[0] as Extract<ContentBlock, { type: 'tool_result' }>;
      expect(correction).toMatchObject({ tool_use_id: 't-adj', is_error: true });
      expect(correction.content).toContain('temp: at most 2.0 °C per step.');
      expect(correction.content).toContain('expectedEffect names a taste ("rounder")');
      expect(allParts().filter((p) => p.kind === 'diff')).toEqual([expect.objectContaining({ requestId: 't-adj-2' })]);
    });

    it('sends back a fresh template reason that promises a taste, and shows the cards it writes instead', async () => {
      await engine.newBag();
      const tasty = toolUse('t-tpl', TOOL.proposeTemplates, {
        suggestions: [
          { templateId: 'd-flow', confidence: 'high', reason: 'Fits a light washed Kenyan.' },
          { templateId: 'londonium', confidence: 'low', reason: 'Big body and a syrupy texture.' },
        ],
      });
      scripts.push(() => [saveBag, tasty]);
      scripts.push(() => [toolUse('t-tpl-2', TOOL.proposeTemplates, (proposeTemplates as { input: unknown }).input)]);
      await engine.sendText('Kiambu AA, light, washed');

      const correction = lastUserTurn(requests).find((b) => b.type === 'tool_result' && b.tool_use_id === 't-tpl');
      expect(correction).toMatchObject({ is_error: true, content: expect.stringContaining('The reason for londonium names a taste ("body").') });
      expect((correction as { content: string }).content).toMatch(/Call propose_templates again with reasons that say only what each profile does/);
      const cards = allParts().filter((p) => p.kind === 'templates');
      expect(cards).toEqual([expect.objectContaining({ requestId: 't-tpl-2' })]);
      expect(engine.getState().phase).toBe('choosing_template');
    });

    it('keeps a stored change usable after a reload, whatever its wording: its card already shows it', async () => {
      await throughProposal();
      // The transcript of an older build, whose change promised a taste.
      const stored = (await storage.conversations.get(engine.getState().activeBag!.conversationId))!;
      const apiMessages = stored.apiMessages.map((m) => ({
        ...m,
        content: m.content.map((b) =>
          b.type === 'tool_use' && b.id === 't-adj' ? { ...b, input: { ...(b.input as object), expectedEffect: 'Sweeter, less sharp.' } } : b,
        ),
      }));
      await storage.conversations.put({ ...stored, apiMessages });
      engine.dispose();
      engine = build();
      await engine.start();
      expect(engine.getState().phase).toBe('awaiting_confirmation');

      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      expect(engine.getState().activeVersion?.title).toBe('Kiambu AA v2');
    });
  });

  it('reloads bags on refresh, e.g. after an import', async () => {
    await throughTemplatePick();
    const imported = { ...engine.getState().activeBag!, id: 'bag-imported', name: 'Imported bag', conversationId: 'conv-imported' };
    await storage.bags.put(imported);
    await engine.refresh();
    expect(engine.getState().bags.map((b) => b.id)).toContain('bag-imported');
    expect(engine.getState().activeBag?.name).toBe('Kiambu AA');
  });


  it('does not credit a shot that ran another profile, and offers to load the right one', async () => {
    await throughTemplatePick();
    machine.loaded = { ...baseProfile, title: 'Somebody else', target_weight: 99 };
    telemetry.emitShot({ type: 'finished', shotId: 'shot-x', stopReason: 'targetWeight' });
    await vi.waitFor(() => expect(engine.getState().error).toMatch(/not running Kiambu AA v1/));
    expect(await storage.iterations.listAll()).toHaveLength(0);
    const notice = engine.getState().messages.flatMap((m) => m.parts).find((p) => p.kind === 'notice' && p.tone === 'warning');
    expect(notice).toMatchObject({ text: expect.stringContaining('Somebody else') });
    await engine.retry();
    expect(machine.loaded.title).toBe('Kiambu AA v1');
    expect(engine.getState().error).toBeNull();
  });

  it('lets the user dismiss the load-problem banner', async () => {
    await throughTemplatePick();
    engine.dispose();
    engine = build();
    machine.loaded = { ...baseProfile, title: 'Picked in another skin', target_weight: 99 };
    await engine.start();
    await vi.waitFor(() => expect(engine.getState().error).toMatch(/Picked in another skin/));
    engine.dismissError();
    expect(engine.getState().error).toBeNull();
    scripts.push(() => [text('Noted.')]);
    await engine.sendText('Hello');
    expect(engine.getState().error).toBeNull();
  });

  it('says at start-up when the machine runs another profile, and loads the version only on Retry', async () => {
    await throughTemplatePick();
    engine.dispose();
    engine = build(); // a page load; the fake machine keeps running what it is told below
    machine.loaded = { ...baseProfile, title: 'Picked in another skin', target_weight: 99 };
    await engine.start();
    await vi.waitFor(() =>
      expect(engine.getState().error).toBe('The machine is running "Picked in another skin", not Kiambu AA v1. Tap Retry to load it.'),
    );
    expect(machine.loaded.title).toBe('Picked in another skin');
    await engine.retry();
    expect(machine.loaded.title).toBe('Kiambu AA v1');
    expect(engine.getState().error).toBeNull();
  });

  it('starts quietly when the machine already runs the active version', async () => {
    await throughTemplatePick();
    const v1 = machine.loaded;
    engine.dispose();
    engine = build();
    machine.loaded = v1;
    await engine.start();
    await engine.retry(); // runs after the queued start-up check
    expect(engine.getState().error).toBeNull();
    expect(engine.getState().activeVersion?.title).toBe('Kiambu AA v1');
  });

  it('remembers the new grinder setting after a confirmed grind change, here and in Decaid', async () => {
    await throughShot();
    scripts.push(() => [
      toolUse('t-grind', TOOL.proposeAdjustment, {
        variable: 'grind',
        lever: null,
        value: null,
        grind: { direction: 'finer', amount: 1, setting: '13' },
        summary: 'Grind 1 step finer, to 13',
        rationale: 'It ran fast.',
        expectedEffect: 'A slower shot that extracts a little more.',
        tips: [],
      }),
    ]);
    await engine.answerOptions('t-ask', ['Sour'], null);
    expect(engine.getState().phase).toBe('awaiting_confirmation');
    scripts.push(() => [text('Turn the dial, then pull another shot.')]);
    await engine.confirmChange('t-grind');
    expect((await storage.settings.get()).grinderSetting).toBe('13');
    const patches = apiCalls.filter((c) => c.method === 'updateWorkflow').map((c) => c.args[0]);
    // The whole grinder as last saved: one write per key, the latest wins (D64).
    expect(patches.at(-1)).toEqual({ context: { grinderId: null, grinderModel: null, grinderSetting: '13', grinderBurrs: null } });
    expect(engine.getState().activeVersion?.version).toBe(1);
  });

  it('confirms a grind move even when Decaid cannot take the new setting', async () => {
    await throughShot();
    scripts.push(() => [
      toolUse('t-grind', TOOL.proposeAdjustment, {
        variable: 'grind',
        lever: null,
        value: null,
        grind: { direction: 'coarser', amount: 1, setting: '15' },
        summary: 'Grind 1 step coarser, to 15',
        rationale: 'It ran slow.',
        expectedEffect: 'A faster shot that extracts a little less.',
        tips: [],
      }),
    ]);
    await engine.answerOptions('t-ask', ['Bitter'], null);
    machine.failUpdates = 1;
    scripts.push(() => [text('Turn the dial, then pull another shot.')]);
    await engine.confirmChange('t-grind');
    expect(engine.getState().error).toBeNull();
    expect((await storage.settings.get()).grinderSetting).toBe('15');
    expect((await storage.iterations.listAll())[0]!.outcome).toBe('applied');
  });

  it('says when the machine dropped mid-shot, and Retry picks the shot up once Decaid has it', async () => {
    await throughTemplatePick();
    machine.missingShots.add('shot-lost');
    telemetry.setState({ machineConnected: false });
    // Cut off mid-pour: Decaid made no stop decision for it (D205).
    telemetry.emitShot({ type: 'finished', shotId: 'shot-lost', stopReason: null });
    await vi.waitFor(() => expect(engine.getState().error).toBe('Decaid has not saved that shot yet.'));
    const notices = engine.getState().messages.flatMap((m) => m.parts).filter((p) => p.kind === 'notice');
    expect(notices.at(-1)).toMatchObject({ tone: 'warning', text: expect.stringContaining('disconnected during that shot') });
    // A doubling back-off: six requests, not a steady stream of 404s.
    expect(apiCalls.filter((c) => c.method === 'getShot')).toHaveLength(6);
    expect(await storage.iterations.listAll()).toHaveLength(0);

    machine.missingShots.delete('shot-lost');
    telemetry.setState({ machineConnected: true });
    scripts.push(() => [text('Got it.'), askTaste]);
    await engine.retry();
    await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    expect(engine.getState().error).toBeNull();
    expect((await storage.iterations.listAll()).map((i) => i.shotId)).toEqual(['shot-lost']);
  });

  it('tells the coach a version is saved but not on the machine while it is offline', async () => {
    telemetry.setState({ machineConnected: false });
    await throughTemplatePick();
    const result = requests
      .flat()
      .flatMap((m) => m.content)
      .find((b) => b.type === 'tool_result' && b.tool_use_id === 't-tpl');
    expect(parsed(result!)).toMatchObject({ uploaded: true, onMachine: false, loadError: null });
    const notices = engine.getState().messages.flatMap((m) => m.parts).filter((p) => p.kind === 'notice');
    expect(notices.at(-1)).toMatchObject({ text: 'Saved Kiambu AA v1. Decaid loads it when the machine connects.' });
    // No machine to wait for: Decaid's barrier is not asked.
    expect(callsOf('loadProfileOnMachine')).toHaveLength(0);
  });

  it('believes the machine when Decaid reports it refused the profile', async () => {
    const refusal = (timestamp: string) => ({
      kind: 'profileUploadFailed',
      severity: 'error',
      timestamp,
      deviceId: 'de1',
      deviceName: 'DE1',
      message: 'Could not upload the profile to the machine.',
      suggestion: null,
      details: null,
    });
    await throughTemplatePick();
    telemetry.setState({ connectionError: refusal('2026-10-03T08:01:00.000000') });
    await vi.waitFor(() => expect(engine.getState().error).toBe('The machine did not take Kiambu AA v1. Tap Retry to load it again.'));
    const notices = engine.getState().messages.flatMap((m) => m.parts).filter((p) => p.kind === 'notice');
    expect(notices.at(-1)).toMatchObject({ tone: 'warning', text: expect.stringContaining('did not take Kiambu AA v1') });

    expect(await shotIsCredited('shot-refused')).toBe(false);
    await engine.retry(); // loads the version again
    expect(engine.getState().error).toBeNull();
    expect(await shotIsCredited('shot-loaded')).toBe(true);
  });

  it('ignores a refusal Decaid reported before CafAI started', async () => {
    await throughTemplatePick();
    engine.dispose();
    const v1 = machine.loaded;
    const context = machine.context;
    engine = build();
    machine.loaded = v1;
    machine.context = context;
    telemetry.setState({
      connectionError: {
        kind: 'profileUploadFailed',
        severity: 'error',
        timestamp: '2026-10-03T07:00:00.000000',
        deviceId: 'de1',
        deviceName: 'DE1',
        message: 'Could not upload the profile to the machine.',
        suggestion: null,
        details: null,
      },
    });
    await engine.start();
    await engine.retry(); // after the queued start-up check
    expect(engine.getState().error).toBeNull();
  });

  it('keeps the lost-shot Retry on the banner after the user talks to the coach', async () => {
    await throughTemplatePick();
    machine.missingShots.add('shot-lost');
    telemetry.emitShot({ type: 'finished', shotId: 'shot-lost', stopReason: 'targetWeight' });
    await vi.waitFor(() => expect(engine.getState().error).toBe('Decaid has not saved that shot yet.'));

    scripts.push(() => [text('Machines drop sometimes.')]);
    await engine.sendText('What happened?');
    expect(engine.getState().error).toBe('Decaid has not saved that shot yet.');

    machine.missingShots.delete('shot-lost');
    scripts.push(() => [text('Got it.'), askTaste]);
    await engine.retry();
    await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    expect(engine.getState().error).toBeNull();
    expect((await storage.iterations.listAll()).map((i) => i.shotId)).toEqual(['shot-lost']);
  });

  it('clears the missing-shot banner when the next shot arrives', async () => {
    await throughTemplatePick();
    machine.missingShots.add('shot-lost');
    telemetry.setState({ machineConnected: true });
    telemetry.emitShot({ type: 'finished', shotId: 'shot-lost', stopReason: 'targetWeight' });
    await vi.waitFor(() => expect(engine.getState().error).toBe('Decaid has not saved that shot yet.'));
    const notices = engine.getState().messages.flatMap((m) => m.parts).filter((p) => p.kind === 'notice');
    expect(notices.at(-1)).toMatchObject({ text: expect.stringContaining('has not saved it') });

    scripts.push(() => [text('Got it.'), askTaste]);
    telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
    await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    expect(engine.getState().error).toBeNull();
    expect((await storage.iterations.listAll()).map((i) => i.shotId)).toEqual(['shot-2']);
  });

  it('loads the active version of a bag when the user switches back to it', async () => {
    await throughTemplatePick();
    const kiambu = engine.getState().activeBag!.id;
    await engine.newBag();
    scripts.push(() => [
      toolUse('t-save-b', TOOL.saveBagDetails, { name: 'Sumatra', roaster: null, origin: null, roastLevel: 'dark', process: null, notes: null }),
      toolUse('t-tpl-b', TOOL.proposeTemplates, {
        suggestions: [
          { templateId: 'londonium', confidence: 'high', reason: 'Dark.' },
          { templateId: 'd-flow', confidence: 'low', reason: 'Maybe.' },
        ],
      }),
    ]);
    await engine.sendText('Sumatra, dark');
    scripts.push(() => [text('Loaded.')]);
    await engine.pickTemplate('t-tpl-b', 'londonium');
    expect(machine.loaded.title).toBe('Sumatra v1');

    await engine.selectBag(kiambu);
    expect(machine.loaded.title).toBe('Kiambu AA v1');
    const notices = engine.getState().messages.flatMap((m) => m.parts).filter((p) => p.kind === 'notice');
    expect(notices.at(-1)).toMatchObject({ text: 'Loaded Kiambu AA v1 on the machine.' });
  });

  it('tells the coach the grinder as last saved with every shot, and pushes a saved grinder to Decaid', async () => {
    await throughTemplatePick();
    const updatesBefore = apiCalls.filter((c) => c.method === 'updateWorkflow').length;
    await engine.refresh(); // nothing changed: no write
    expect(apiCalls.filter((c) => c.method === 'updateWorkflow')).toHaveLength(updatesBefore);

    await storage.settings.update({ grinderName: 'Niche Zero', grinderSetting: '13' });
    await engine.refresh();
    const patches = apiCalls.filter((c) => c.method === 'updateWorkflow').map((c) => c.args[0]);
    expect(patches.at(-1)).toEqual({ context: { grinderId: null, grinderModel: 'Niche Zero', grinderSetting: '13', grinderBurrs: null } });

    scripts.push(() => [text('Got it.'), askTaste]);
    telemetry.emitShot({ type: 'finished', shotId: 'shot-g', stopReason: 'targetWeight' });
    await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    const shotEvent = requests
      .flat()
      .flatMap((m) => m.content)
      .find((b) => b.type === 'text' && b.text.startsWith('[event:shot_completed]'));
    const payload = JSON.parse((shotEvent as { text: string }).text.split('\n')[1]!);
    // Typed in Settings, not linked to Decaid's grinder library: no steps to tell.
    expect(payload.grinder).toEqual({ name: 'Niche Zero', setting: '13', finer: 'lower', settingType: null, step: null, values: null, linked: false });
  });

  it('keeps the bag on screen while a shot is pulled', async () => {
    await throughTemplatePick();
    const kiambu = engine.getState().activeBag!.id;
    const sumatra = await anotherBag('Sumatra', 'londonium');
    telemetry.setState({
      shotState: {
        event: 'state',
        timestamp: '2026-10-03T08:00:00.000000',
        shotId: 'shot-live',
        state: 'pouring',
        machineState: null,
        machineSubstate: null,
        profileFrame: null,
        scaleConnected: true,
        scaleLost: false,
        machineHasAutonomousSAW: false,
        decision: null,
      },
    });
    await engine.selectBag(kiambu);
    expect(engine.getState().activeBag!.id).toBe(sumatra);
    expect(engine.getState().error).toBe('Finish the shot first, then switch bags.');
    await engine.newBag();
    expect(engine.getState().activeBag!.id).toBe(sumatra);
  });

  it('tags every activation with the CafAI version it loads', async () => {
    await throughTemplatePick();
    const version = engine.getState().activeVersion!;
    const context = apiCalls.filter((c) => c.method === 'activateProfile').at(-1)!.args[1] as WorkflowContext;
    expect(context.extras).toEqual({ cafai: { versionId: version.id, bagId: engine.getState().activeBag!.id } });
  });

  it('does not credit a shot to a same-named bag whose load failed', async () => {
    await throughTemplatePick(); // "Kiambu AA" v1 from d-flow
    const first = engine.getState().activeBag!.id;
    const second = await anotherBag('Kiambu AA', 'londonium');
    await engine.selectBag(first);
    machine.failActivations = 1;
    await engine.selectBag(second); // the machine keeps the first bag's "Kiambu AA v1"
    expect(machine.loaded.target_weight).toBe(50);
    expect(await shotIsCredited('shot-same-name')).toBe(false);
    const notices = engine.getState().messages.flatMap((m) => m.parts).filter((p) => p.kind === 'notice');
    expect(notices.at(-1)).toMatchObject({ tone: 'warning', text: expect.stringContaining('not part of this dial-in') });
  });

  it('does not credit a shot to a bag with the same brewing content whose load failed', async () => {
    await throughTemplatePick(); // Kiambu AA v1 from d-flow
    const kiambu = engine.getState().activeBag!.id;
    const yirga = await anotherBag('Yirgacheffe Konga', 'd-flow');
    await engine.selectBag(kiambu);
    machine.failActivations = 1;
    await engine.selectBag(yirga);
    expect(machine.loaded.title).toBe('Kiambu AA v1');
    expect(await shotIsCredited('shot-same-content')).toBe(false);
  });

  it('loads the selected bag even when another bag has the same name and the same content', async () => {
    await throughTemplatePick();
    const first = engine.getState().activeBag!.id;
    const second = await anotherBag('Kiambu AA', 'd-flow');
    const secondVersion = engine.getState().activeVersion!.id;
    await engine.selectBag(first);
    await engine.selectBag(second);
    expect(taggedId()).toBe(secondVersion);
    expect(await shotIsCredited('shot-twin')).toBe(true);
  });

  it('credits a shot of identical content loaded by another skin, but not a different profile', async () => {
    await throughTemplatePick();
    // Another skin loads the stock template: same brewing content, CafAI's tag stays.
    machine.loaded = { ...baseProfile, title: 'D-Flow / default' };
    expect(await shotIsCredited('shot-stock')).toBe(true);
    machine.loaded = { ...baseProfile, title: 'Something else', target_weight: 77 };
    expect(await shotIsCredited('shot-other')).toBe(false);
  });

  it('reloads a bag whose v1 has the same brewing content as the other bag, so its title and coffee win', async () => {
    await throughTemplatePick(); // Kiambu AA v1 from d-flow
    const kiambu = engine.getState().activeBag!.id;
    await engine.newBag();
    scripts.push(() => [
      toolUse('t-save-b', TOOL.saveBagDetails, { name: 'Sumatra', roaster: null, origin: null, roastLevel: 'medium', process: null, notes: null }),
      toolUse('t-tpl-b', TOOL.proposeTemplates, {
        suggestions: [
          { templateId: 'd-flow', confidence: 'high', reason: 'A long soak at a gentle pressure.' },
          { templateId: 'londonium', confidence: 'low', reason: 'A lever-style pressure decline.' },
        ],
      }),
    ]);
    await engine.sendText('Sumatra, medium');
    scripts.push(() => [text('Loaded.')]);
    await engine.pickTemplate('t-tpl-b', 'd-flow');
    expect(machine.loaded.title).toBe('Sumatra v1');

    const before = apiCalls.filter((c) => c.method === 'activateProfile').length;
    await engine.selectBag(kiambu);
    const activations = apiCalls.filter((c) => c.method === 'activateProfile');
    expect(activations).toHaveLength(before + 1);
    expect(machine.loaded.title).toBe('Kiambu AA v1');
    expect(activations.at(-1)!.args[1]).toMatchObject({ coffeeName: 'Kiambu AA' });
  });

  it('marks the taste chips answered and keeps the typed answer as feedback when the user types the taste', async () => {
    await throughShot();
    scripts.push(() => [text('Noted.')]);
    await engine.sendText('Quite sour and thin');
    const options = engine.getState().messages.flatMap((m) => m.parts).find((p) => p.kind === 'options');
    expect(options).toMatchObject({ answer: { selected: [], otherText: 'Quite sour and thin' } });
    expect(options).not.toHaveProperty('expired');
    expect((await storage.iterations.listAll())[0]!.feedback).toEqual({
      question: 'How did it taste?',
      selected: [],
      otherText: 'Quite sour and thin',
    });
  });

  it('takes a pasted API key out before anything sees it', async () => {
    await engine.newBag();
    scripts.push(() => [
      text('Lovely.'),
      toolUse('t-save', TOOL.saveBagDetails, {
        name: 'sk-ant-api03-pasted-key-1234567890',
        roaster: null,
        origin: null,
        roastLevel: null,
        process: null,
        notes: 'from sk-ant-api03-pasted-key-1234567890',
      }),
      proposeTemplates,
    ]);
    await engine.sendText('sk-ant-api03-pasted-key-1234567890');
    const sent = JSON.stringify(requests.at(-1));
    expect(sent).not.toContain('sk-ant-');
    expect(sent).toContain('[API key removed]');
    const shown = JSON.stringify(engine.getState().messages);
    expect(shown).not.toContain('sk-ant-');
    expect(shown).toContain('That looked like an API key');
    // Even if a model put one into the bag details, it never becomes the bag name.
    expect(engine.getState().activeBag).toMatchObject({ name: 'key removed', notes: 'from key removed' });
  });

  it('asks for starting profiles, not the bag details again, once the suggestions were set aside', async () => {
    await engine.newBag();
    scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
    await engine.sendText('Kiambu AA, light, washed');
    scripts.push(() => [text('Blooming is the sweetest of them.')]);
    await engine.sendText('Which is sweetest?');
    expect(engine.getState().activeVersion).toBeNull();
    expect(engine.getState().phase).toBe('idle');
  });

  it('closes template cards and change cards that were answered by typing', async () => {
    await throughProposal();
    scripts.push(() => [text('Sure, ask away.')]);
    await engine.sendText('Why temperature and not grind?');
    const diff = engine.getState().messages.flatMap((m) => m.parts).find((p) => p.kind === 'diff');
    expect(diff).toMatchObject({ status: 'expired', setAsideReason: 'typed' });
    const templates = engine.getState().messages.flatMap((m) => m.parts).find((p) => p.kind === 'templates');
    expect(templates).toMatchObject({ pickedTemplateId: 'd-flow' });
  });

  it('keeps a change open when loading it fails, so Confirm can be tapped again', async () => {
    await throughProposal();
    machine.failActivations = 1;
    await engine.confirmChange('t-adj');
    let diff = engine.getState().messages.flatMap((m) => m.parts).find((p) => p.kind === 'diff');
    expect(diff).toMatchObject({ status: 'pending', error: 'Decaid said no.' });
    expect(engine.getState().error).toMatch(/not loaded/);
    expect(engine.getState().activeVersion?.version).toBe(1);

    scripts.push(() => [text('Done.')]);
    await engine.retry();
    diff = engine.getState().messages.flatMap((m) => m.parts).find((p) => p.kind === 'diff');
    expect(diff).toMatchObject({ status: 'applied' });
    expect(engine.getState().activeVersion?.version).toBe(2);
  });

  it('reuses an untouched new bag instead of creating another', async () => {
    await engine.newBag();
    await engine.newBag();
    expect(engine.getState().bags).toHaveLength(1);
  });

  it('marks an unanswered iteration superseded when the next shot arrives', async () => {
    await throughShot();
    scripts.push(() => [text('Again?'), askTaste]);
    telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
    await vi.waitFor(async () => expect(await storage.iterations.listAll()).toHaveLength(2));
    const [first, second] = await storage.iterations.listAll();
    expect(first!.outcome).toBe('superseded');
    expect(second!.outcome).toBe('pending');
  });

  it("clears details of the previous coffee from the workflow context, another skin's grinder burrs too (5.2)", async () => {
    await throughTemplatePick();
    const context = apiCalls.find((c) => c.method === 'activateProfile')!.args[1] as Record<string, unknown>;
    expect(context).toMatchObject({
      beanBatchId: null,
      grinderId: null,
      grinderModel: null,
      grinderSetting: null,
      grinderBurrs: null,
      coffeeName: 'Kiambu AA',
      coffeeRoaster: 'Square Mile',
    });
  });

  it('never sends the API key anywhere the UI can see', async () => {
    await throughProposal();
    const visible = JSON.stringify(engine.getState());
    expect(visible).not.toContain('sk-ant-test');
    const stored = JSON.stringify(await storage.porter.exportAll());
    expect(stored).not.toContain('sk-ant-test');
  });

  // -------------------------------------------------------------------------
  // D55: a version is on the machine only once Decaid confirms the upload
  // -------------------------------------------------------------------------

  async function throughTemplateCards() {
    await engine.newBag();
    scripts.push(() => [text('Lovely. Here is where I would start.'), saveBag, proposeTemplates]);
    await engine.sendText('Kiambu AA, light, washed');
    expect(engine.getState().phase).toBe('choosing_template');
  }

  function machineReconnects() {
    telemetry.setState({ machineConnected: false });
    telemetry.setState({ machineConnected: true });
  }

  /** The devices socket closed and opened again: Decaid is reachable again. */
  function decaidBack() {
    telemetry.setState({ sockets: { ...telemetry.getState().sockets, devices: 'closed' } });
    telemetry.setState({ sockets: { ...telemetry.getState().sockets, devices: 'open' } });
  }

  const busyError = () =>
    new GatewayError(503, '/api/v1/machine/profile', 'The machine is busy with other changes. Wait a moment, then try again.');

  describe('waiting for the machine to hold a version (D55)', () => {
    it('shows a loading notice while Decaid uploads the version, then says it is loaded', async () => {
      await throughTemplateCards();
      machine.barrier = 'hold';
      scripts.push(() => [text('Loaded. Pull a shot.')]);
      const picking = engine.pickTemplate('t-tpl', 'd-flow');
      await vi.waitFor(() => expect(machine.held).not.toBeNull());

      expect(progressNotices()).toEqual([
        { kind: 'notice', tone: 'info', text: 'Loading Kiambu AA v1 on the machine…', progress: { value: null, label: null } },
      ]);
      expect(engine.getState().busy).toBe(true);
      expect(engine.getState().activeVersion?.title).toBe('Kiambu AA v1');
      // The barrier posts the profile exactly as Decaid answered the workflow PUT.
      expect(callsOf('loadProfileOnMachine')[0]!.args[0]).toBe(machine.returned);

      machine.held!.resolve('loaded');
      await picking;
      expect(progressNotices()).toEqual([]);
      expect(notices().at(-1)).toEqual({ kind: 'notice', tone: 'success', text: 'Loaded Kiambu AA v1 on the machine.' });
      expect(parsed(lastUserTurn(requests)[1])).toMatchObject({ picked: 'd-flow', uploaded: true, onMachine: true });
      expect(engine.getState().busy).toBe(false);
    });

    it('never stores a progress notice, and drops one a stored conversation has', async () => {
      const stored: string[] = [];
      const put = storage.conversations.put;
      storage.conversations.put = async (conversation) => {
        stored.push(JSON.stringify(conversation.uiMessages));
        await put(conversation);
      };
      machine.shotMisses.set('shot-1', 2);
      await throughShot(); // a barrier and a shot search, both with progress
      expect(stored.length).toBeGreaterThan(0);
      expect(stored.some((json) => json.includes('"progress"'))).toBe(false);

      // One that got stored anyway (an older build, a crash) is gone after a reload.
      const conversation = (await storage.conversations.get(engine.getState().activeBag!.conversationId))!;
      const stale = message('msg-stale', 'system', [progressNoticePart('Loading Kiambu AA v1 on the machine…', { value: null, label: null })], '2026-10-03T08:00:00.000Z');
      await put({ ...conversation, uiMessages: [...conversation.uiMessages, stale] });
      engine.dispose();
      engine = build();
      await engine.start();
      expect(engine.getState().messages.length).toBeGreaterThan(0);
      expect(progressNotices()).toEqual([]);
    });

    it('says Decaid loads a version on connect, and confirms it once the machine holds it', async () => {
      machine.barrier = 'offline';
      await throughTemplatePick();
      expect(notices().at(-1)).toMatchObject({ tone: 'info', text: 'Saved Kiambu AA v1. Decaid loads it when the machine connects.' });
      expect(parsed(lastUserTurn(requests)[1])).toMatchObject({ uploaded: true, onMachine: false });
      expect(engine.getState().error).toBeNull();

      machine.barrier = 'loaded';
      machineReconnects();
      await vi.waitFor(() => expect(notices().at(-1)).toMatchObject({ tone: 'success', text: 'Loaded Kiambu AA v1 on the machine.' }));
      expect(callsOf('loadProfileOnMachine')).toHaveLength(2);
      expect(callsOf('loadProfileOnMachine')[1]!.args[0]).toEqual(machine.loaded);
      // Once it is on the machine, a later connect asks nothing.
      machineReconnects();
      await drain();
      expect(callsOf('loadProfileOnMachine')).toHaveLength(2);
      expect(engine.getState().busy).toBe(false);
    });

    it('never posts a version on connect that the workflow no longer carries (D42)', async () => {
      machine.barrier = 'offline';
      await throughTemplatePick();
      machine.loaded = { ...baseProfile, title: 'Picked in another skin', target_weight: 99 };
      machineReconnects();
      await vi.waitFor(() =>
        expect(engine.getState().error).toBe('The machine is running "Picked in another skin", not Kiambu AA v1. Tap Retry to load it.'),
      );
      expect(callsOf('loadProfileOnMachine')).toHaveLength(1);
    });

    it('keeps a version whose load failed active, with a warning and Retry, and credits no shot until it loads', async () => {
      machine.barrier = new GatewayError(504, '/api/v1/machine/profile', 'The machine did not answer over Bluetooth in time. Check that it is awake, then try again.');
      await throughTemplatePick();
      expect(engine.getState().activeVersion).toMatchObject({ title: 'Kiambu AA v1', status: 'active' });
      expect(notices().at(-1)).toEqual({
        kind: 'notice',
        tone: 'warning',
        text: 'Kiambu AA v1 is saved, but the machine has not confirmed it. The machine did not answer over Bluetooth in time. Check that it is awake, then try again.',
      });
      expect(engine.getState().error).toBe('The machine has not confirmed Kiambu AA v1. Tap Retry to load it again.');
      // Connected, so not "Decaid loads it when the machine connects": the coach hears why instead.
      expect(parsed(lastUserTurn(requests)[1])).toMatchObject({
        uploaded: true,
        onMachine: null,
        loadError: 'The machine did not answer over Bluetooth in time. Check that it is awake, then try again.',
        note: null,
      });

      expect(await shotIsCredited('shot-early')).toBe(false);
      expect(notices().at(-1)).toMatchObject({
        tone: 'warning',
        text: 'That shot started before the machine finished loading Kiambu AA v1, so it is not part of this dial-in.',
      });

      machine.barrier = 'loaded';
      await engine.retry();
      expect(engine.getState().error).toBeNull();
      expect(notices().at(-1)).toMatchObject({ tone: 'success', text: 'Loaded Kiambu AA v1 on the machine.' });
      expect(await shotIsCredited('shot-late')).toBe(true);
    });

    it('confirms a version whose load failed when the machine reconnects', async () => {
      machine.barrier = busyError();
      await throughTemplatePick();
      expect(engine.getState().error).toBe('The machine has not confirmed Kiambu AA v1. Tap Retry to load it again.');
      machine.barrier = 'loaded';
      machineReconnects();
      await vi.waitFor(() => expect(notices().at(-1)).toMatchObject({ tone: 'success', text: 'Loaded Kiambu AA v1 on the machine.' }));
      expect(engine.getState().error).toBeNull();
    });

    it('puts a newer load problem on the banner in place of the older one', async () => {
      machine.barrier = busyError();
      await throughTemplatePick();
      expect(engine.getState().error).toBe('The machine has not confirmed Kiambu AA v1. Tap Retry to load it again.');
      machine.loaded = { ...baseProfile, title: 'Picked in another skin', target_weight: 99 };
      machineReconnects();
      await vi.waitFor(() =>
        expect(engine.getState().error).toBe('The machine is running "Picked in another skin", not Kiambu AA v1. Tap Retry to load it.'),
      );
    });

    it('applies a confirmed change whose load failed, but tells the coach it is not on the machine', async () => {
      await throughProposal();
      machine.barrier = busyError();
      scripts.push(() => [text('Saved v2.')]);
      await engine.confirmChange('t-adj');
      expect(parsed(lastUserTurn(requests)[0])).toEqual({
        applied: true,
        variable: 'profile',
        version: 2,
        title: 'Kiambu AA v2',
        onMachine: null,
        loadError: 'The machine is busy with other changes. Wait a moment, then try again.',
      });
      expect(engine.getState().activeVersion?.version).toBe(2);
      expect(allParts().find((p) => p.kind === 'diff')).toMatchObject({ status: 'applied' });
      expect(notices().at(-1)).toMatchObject({ tone: 'warning', text: expect.stringContaining('Kiambu AA v2 is saved, but the machine has not confirmed it.') });
      expect(engine.getState().error).toBe('The machine has not confirmed Kiambu AA v2. Tap Retry to load it again.');
    });

    it('keeps the old wording on an older Decaid without the route, and stops asking it', async () => {
      machine.barrier = 'unsupported';
      await throughProposal();
      const loadNotice = notices().find((p) => p.text.includes('Kiambu AA v1') && !p.text.includes(' stops at '));
      expect(loadNotice).toMatchObject({ tone: 'success', text: 'Loaded Kiambu AA v1 on the machine.' });
      expect(callsOf('loadProfileOnMachine')).toHaveLength(1);

      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      expect(callsOf('loadProfileOnMachine')).toHaveLength(1);
      expect(parsed(lastUserTurn(requests)[0])).toMatchObject({ applied: true, version: 2, onMachine: true });
      expect(notices().at(-1)).toMatchObject({ tone: 'success', text: 'Loaded Kiambu AA v2 on the machine.' });
    });

    it('waits for the machine on a bag switch too', async () => {
      await throughProposal();
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      expect(callsOf('loadProfileOnMachine')).toHaveLength(2);

      const kiambu = engine.getState().activeBag!.id;
      await anotherBag('Sumatra', 'londonium');
      await engine.selectBag(kiambu);
      expect(callsOf('loadProfileOnMachine')).toHaveLength(4);
      expect(notices().at(-1)).toMatchObject({ text: 'Loaded Kiambu AA v2 on the machine.' });
      expect(engine.getState().busy).toBe(false);
    });

    it('does not credit a shot that started while the version was loading', async () => {
      await throughTemplateCards();
      machine.barrier = 'hold';
      scripts.push(() => [text('Loaded.')]);
      const picking = engine.pickTemplate('t-tpl', 'd-flow');
      await vi.waitFor(() => expect(machine.held).not.toBeNull());
      telemetry.emitShot({ type: 'started', shotId: 'shot-early' });
      nowMs += 4000; // the upload went on for seconds after the shot started
      machine.held!.resolve('loaded');
      await picking;

      const before = engine.getState().messages.length;
      telemetry.emitShot({ type: 'finished', shotId: 'shot-early', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().messages.length).toBeGreaterThan(before));
      expect(notices().at(-1)).toMatchObject({
        tone: 'warning',
        text: 'That shot started before the machine finished loading Kiambu AA v1, so it is not part of this dial-in.',
      });
      expect(await storage.iterations.listAll()).toHaveLength(0);
      expect(engine.getState().busy).toBe(false);

      nowMs += 60_000;
      expect(await shotIsCredited('shot-after')).toBe(true);
    });

    it("credits a shot that started inside Decaid's guard after the upload", async () => {
      await throughTemplateCards();
      machine.barrier = 'hold';
      scripts.push(() => [text('Loaded.')]);
      const picking = engine.pickTemplate('t-tpl', 'd-flow');
      await vi.waitFor(() => expect(machine.held).not.toBeNull());
      // CafAI's own espresso start waits behind the upload in Decaid's write
      // queue, so it can be seen a moment before the barrier's answer.
      telemetry.emitShot({ type: 'started', shotId: 'shot-queued' });
      nowMs += 200;
      machine.held!.resolve('loaded');
      await picking;
      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-queued', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
      expect((await storage.iterations.listAll()).map((i) => i.shotId)).toEqual(['shot-queued']);
    });
  });

  // -------------------------------------------------------------------------
  // D64: Decaid writes that failed are sent again
  // -------------------------------------------------------------------------

  describe('retrying Decaid writes (D64)', () => {
    const grinderWrites = () => callsOf('updateWorkflow').map((c) => c.args[0]);
    const unreachable = (setting: string) => `Decaid can't be reached right now. CafAI will send grinder setting ${setting} as soon as it can.`;

    async function throughGrindProposal(setting: string) {
      await throughShot();
      scripts.push(() => [
        toolUse('t-grind', TOOL.proposeAdjustment, {
          variable: 'grind',
          lever: null,
          value: null,
          grind: { direction: 'finer', amount: 1, setting },
          summary: `Grind 1 step finer, to ${setting}`,
          rationale: 'It ran fast.',
          expectedEffect: 'A slower shot that extracts a little more.',
          tips: [],
        }),
      ]);
      await engine.answerOptions('t-ask', ['Muddy'], null);
      expect(engine.getState().phase).toBe('awaiting_confirmation');
    }

    it('sends a confirmed grind setting once Decaid is back, and says so once', async () => {
      await throughGrindProposal('15');
      machine.failUpdates = 1;
      scripts.push(() => [text('Turn the dial, then pull another shot.')]);
      await engine.confirmChange('t-grind');
      expect(engine.getState().error).toBeNull();
      expect(notices().filter((p) => p.text.startsWith("Decaid can't be reached"))).toEqual([
        { kind: 'notice', tone: 'warning', text: unreachable('15') },
      ]);
      expect(grinderWrites()).toEqual([]);

      decaidBack();
      await vi.waitFor(() => expect(grinderWrites()).toEqual([{ context: { grinderId: null, grinderModel: null, grinderSetting: '15', grinderBurrs: null } }]));
      expect(notices().filter((p) => p.text.startsWith("Decaid can't be reached"))).toHaveLength(1);
      expect(timers.delays()).toEqual([]);
    });

    it('sends a grinder saved in Settings while Decaid was away when the machine connects', async () => {
      await throughTemplatePick();
      await storage.settings.update({ grinderName: 'Niche Zero', grinderSetting: '14' });
      machine.failUpdates = 1;
      await engine.refresh();
      expect(notices().at(-1)).toMatchObject({ tone: 'warning', text: unreachable('14') });
      machineReconnects();
      await vi.waitFor(() => expect(grinderWrites().at(-1)).toEqual({ context: { grinderId: null, grinderModel: 'Niche Zero', grinderSetting: '14', grinderBurrs: null } }));
    });

    it('sends only the latest grinder', async () => {
      await throughTemplatePick();
      machine.failUpdates = 2;
      await storage.settings.update({ grinderSetting: '14' });
      await engine.refresh();
      await storage.settings.update({ grinderSetting: '13' });
      await engine.refresh();
      decaidBack();
      await vi.waitFor(() => expect(grinderWrites()).toHaveLength(1));
      await drain();
      expect(grinderWrites()).toEqual([{ context: { grinderId: null, grinderModel: null, grinderSetting: '13', grinderBurrs: null } }]);
    });

    it('tries again every 30 s while a write waits, and stops when it is through', async () => {
      await throughTemplatePick();
      await storage.settings.update({ grinderSetting: '14' });
      machine.failUpdates = 2;
      await engine.refresh();
      expect(timers.delays()).toEqual([30_000]);

      timers.fire();
      await vi.waitFor(() => expect(machine.failUpdates).toBe(0));
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      expect(grinderWrites()).toEqual([]);

      timers.fire();
      await vi.waitFor(() => expect(grinderWrites()).toEqual([{ context: { grinderId: null, grinderModel: null, grinderSetting: '14', grinderBurrs: null } }]));
      expect(timers.delays()).toEqual([]);
    });

    it('sends a waiting write before a finished shot is handled', async () => {
      await throughTemplatePick();
      await storage.settings.update({ grinderSetting: '14' });
      machine.failUpdates = 1;
      await engine.refresh();
      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(grinderWrites()).toEqual([{ context: { grinderId: null, grinderModel: null, grinderSetting: '14', grinderBurrs: null } }]));
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    });

    it('lets a profile load carry a grinder write that waits', async () => {
      await throughProposal();
      await storage.settings.update({ grinderSetting: '14' });
      machine.failUpdates = 1;
      await engine.refresh();
      expect(timers.delays()).toEqual([30_000]);
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      expect(callsOf('activateProfile').at(-1)!.args[1]).toMatchObject({ grinderModel: null, grinderSetting: '14' });
      expect(timers.delays()).toEqual([]);
      decaidBack();
      await drain();
      expect(grinderWrites()).toEqual([]);
    });

    it('stops trying when disposed', async () => {
      await throughTemplatePick();
      await storage.settings.update({ grinderSetting: '14' });
      machine.failUpdates = 1;
      await engine.refresh();
      expect(timers.delays()).toEqual([30_000]);
      engine.dispose();
      expect(timers.delays()).toEqual([]);
      decaidBack();
      expect(grinderWrites()).toEqual([]);
    });
  });

  // -------------------------------------------------------------------------
  // D61: taste feedback (and the rating, D126) in Decaid's shot record
  // -------------------------------------------------------------------------

  describe("writing to Decaid's shot record (D61)", () => {
    async function answerTaste(selected: string[], other: string | null = null) {
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', selected, other);
    }

    it('writes the taste as a short notes line and extras.cafai', async () => {
      await throughShot();
      await answerTaste(['Sour']);
      await vi.waitFor(() => expect(callsOf('updateShot')).toHaveLength(1));
      const [shotId, patch] = callsOf('updateShot')[0]!.args;
      const v1 = engine.getState().versions[0]!;
      expect(shotId).toBe('shot-1');
      expect(patch).toEqual({
        annotations: {
          espressoNotes: 'Taste: Sour. Kiambu AA v1 (CafAI)',
          extras: {
            cafai: {
              bagId: engine.getState().activeBag!.id,
              versionId: v1.id,
              version: 1,
              selected: ['Sour'],
              text: null,
              notes: 'Taste: Sour. Kiambu AA v1 (CafAI)',
            },
          },
        },
      });
      // The coach hears nothing about it.
      expect(JSON.stringify(requests)).not.toContain('espressoNotes');
    });

    it('never clobbers notes a person wrote in Decaid', async () => {
      await throughShot();
      machine.annotations.set('shot-1', { espressoNotes: 'Lovely crema', extras: { visualizerId: 'v-1' } });
      await answerTaste(['Bitter']);
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')?.espressoNotes).toBe('Lovely crema\nTaste: Bitter. Kiambu AA v1 (CafAI)'));
      expect(machine.annotations.get('shot-1')?.extras).toMatchObject({ visualizerId: 'v-1', cafai: { selected: ['Bitter'] } });
    });

    it('replaces notes that are exactly what CafAI wrote last time', async () => {
      await throughShot();
      const own = 'Taste: Sour. Kiambu AA v1 (CafAI)';
      machine.annotations.set('shot-1', { espressoNotes: own, extras: { cafai: { notes: own } } });
      await answerTaste(['Bitter']);
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')?.espressoNotes).toBe('Taste: Bitter. Kiambu AA v1 (CafAI)'));
    });

    it('writes feedback typed while the taste question is open', async () => {
      await throughShot();
      scripts.push(() => [text('Noted.')]);
      await engine.sendText('Quite sour and thin');
      await vi.waitFor(() =>
        expect(machine.annotations.get('shot-1')).toMatchObject({
          espressoNotes: 'Taste: Quite sour and thin. Kiambu AA v1 (CafAI)',
          extras: { cafai: { selected: [], text: 'Quite sour and thin' } },
        }),
      );
    });

    it('keeps a key typed into Other away from Decaid and the coach', async () => {
      await throughShot();
      await answerTaste(['Other'], 'sour, sk-ant-api03-pasted-key-1234567890');
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')).toBeDefined());
      expect(JSON.stringify(machine.annotations.get('shot-1'))).not.toContain('sk-ant-');
      expect(machine.annotations.get('shot-1')?.espressoNotes).toBe('Taste: sour, [API key removed]. Kiambu AA v1 (CafAI)');
      expect(JSON.stringify(requests)).not.toContain('sk-ant-api03');
    });

    it('sends a shot write Decaid could not take again, with everything said so far', async () => {
      await throughShot();
      machine.failShotUpdates = 2;
      await answerTaste(['Sour']);
      await vi.waitFor(() => expect(machine.failShotUpdates).toBe(1));
      await engine.rateShot('shot-1', 'better');
      await vi.waitFor(() => expect(machine.failShotUpdates).toBe(0));
      expect(machine.annotations.get('shot-1')).toBeUndefined();

      decaidBack();
      await vi.waitFor(() =>
        expect(machine.annotations.get('shot-1')).toMatchObject({
          espressoNotes: 'Taste: Sour. Kiambu AA v1 (CafAI)',
          enjoyment: 5,
          extras: { cafai: { selected: ['Sour'], verdict: 'better' } },
        }),
      );
      expect(callsOf('updateShot')).toHaveLength(1);
    });
  });

  // -------------------------------------------------------------------------
  // D126: the shot compared with the one before it, in words
  // -------------------------------------------------------------------------

  describe('the verdict on a shot (D126)', () => {
    it('rates a shot against what its card names: the words stay on the card, enjoyment starts at the middle, and a re-tap changes it', async () => {
      await throughShot();
      const turns = requests.length;
      // The very first shot: there is only the coffee the barista usually enjoys to compare it with.
      expect(cardOf('shot-1')).toMatchObject({ baseline: { kind: 'usual' } });
      await engine.rateShot('shot-1', 'better');
      expect(cardOf('shot-1')).toMatchObject({ baseline: { kind: 'usual' }, rating: { verdict: 'better', score: 5 } });
      await vi.waitFor(() =>
        expect(machine.annotations.get('shot-1')).toMatchObject({
          enjoyment: 5,
          extras: { cafai: { verdict: 'better', comparedWith: { kind: 'usual' } } },
        }),
      );

      await engine.rateShot('shot-1', 'muchWorse');
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')).toMatchObject({ enjoyment: 5, extras: { cafai: { verdict: 'muchWorse' } } }));
      // A rating asks nothing of the coach: it hears the verdict with the next turn.
      expect(requests).toHaveLength(turns);

      engine.dispose();
      engine = build();
      await engine.start();
      expect(cardOf('shot-1')).toMatchObject({ baseline: { kind: 'usual' }, rating: { verdict: 'muchWorse', score: 5 } });
    });

    it('keeps a running score in the bag: the shot compared with plus a step per word, a changed answer moving only its own', async () => {
      await throughShot();
      await engine.rateShot('shot-1', 'better');
      await pullAnother('shot-2');
      expect(cardOf('shot-2')!.baseline).toEqual({ kind: 'previous', shotId: 'shot-1' });
      await engine.rateShot('shot-2', 'muchBetter');
      await vi.waitFor(() =>
        expect(machine.annotations.get('shot-2')).toMatchObject({
          enjoyment: 7,
          extras: { cafai: { verdict: 'muchBetter', comparedWith: { kind: 'previous', shotId: 'shot-1' } } },
        }),
      );
      await engine.rateShot('shot-2', 'worse');
      await vi.waitFor(() => expect(machine.annotations.get('shot-2')).toMatchObject({ enjoyment: 4 }));

      // A shot nobody rated carries the score before it.
      await pullAnother('shot-3');
      await pullAnother('shot-4');
      await engine.rateShot('shot-4', 'muchBetter');
      await vi.waitFor(() => expect(machine.annotations.get('shot-4')).toMatchObject({ enjoyment: 6 }));
      expect(machine.annotations.get('shot-1')).toMatchObject({ enjoyment: 5 });
      expect(machine.annotations.has('shot-3')).toBe(false);
    });

    it("compares a bag's first shot with the last shot of another coffee, and starts its score at the middle", async () => {
      await throughShot();
      await engine.rateShot('shot-1', 'muchBetter');
      nowMs += 60_000;
      await anotherBag('Red Brick', 'londonium');
      await pullAnother('shot-2');
      expect(cardOf('shot-2')!.baseline).toEqual({ kind: 'otherCoffee', shotId: 'shot-1', coffee: 'Kiambu AA' });
      nowMs += 60_000;
      await pullAnother('shot-3');
      expect(cardOf('shot-3')!.baseline).toEqual({ kind: 'previous', shotId: 'shot-2' });

      await engine.rateShot('shot-2', 'muchWorse');
      await vi.waitFor(() =>
        expect(machine.annotations.get('shot-2')).toMatchObject({
          enjoyment: 5,
          extras: { cafai: { verdict: 'muchWorse', comparedWith: { kind: 'otherCoffee', shotId: 'shot-1', coffee: 'Kiambu AA' } } },
        }),
      );
      await engine.rateShot('shot-3', 'better');
      await vi.waitFor(() => expect(machine.annotations.get('shot-3')).toMatchObject({ enjoyment: 6 }));
    });

    it('leaves stars given before shots were compared as they were, and counts them as twice their number for the next shot', async () => {
      await throughShot();
      await asStoredBefore(before(4));
      expect(cardOf('shot-1')).toMatchObject({ stars: 4 });
      expect(cardOf('shot-1')).not.toHaveProperty('baseline');
      await engine.rateShot('shot-1', 'better');
      await drain();
      expect(cardOf('shot-1')).not.toHaveProperty('rating');
      expect(callsOf('updateShot')).toEqual([]);

      await pullAnother('shot-2');
      await engine.rateShot('shot-2', 'better');
      await vi.waitFor(() => expect(machine.annotations.get('shot-2')).toMatchObject({ enjoyment: 9 }));
      expect(machine.annotations.has('shot-1')).toBe(false);
    });

    it('gives the cards of a chat from before shots were compared what they compare with when it opens', async () => {
      await throughShot();
      await pullAnother('shot-2');
      await asStoredBefore(before());
      expect(cardOf('shot-1')!.baseline).toEqual({ kind: 'usual' });
      expect(cardOf('shot-2')!.baseline).toEqual({ kind: 'previous', shotId: 'shot-1' });
    });

    it('tells the coach the verdict with its next turn, once, and again when it changes', async () => {
      await throughShot();
      await engine.rateShot('shot-1', 'better');
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      const answer = lastUserTurn(requests);
      expect(answer).toHaveLength(2);
      expect(answer[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't-ask' });
      expect(answer[1]).toEqual(text('[event:shot_rated]\n{"shotId":"shot-1","verdict":"better","comparedWith":{"kind":"usual"}}'));

      scripts.push(() => [text('Sure.')]);
      await engine.sendText('Anything else?');
      expect(lastUserTurn(requests)).toEqual([text('Anything else?')]);

      await engine.rateShot('shot-1', 'muchWorse');
      scripts.push(() => [text('Noted.')]);
      await engine.sendText('Hmm.');
      expect(lastUserTurn(requests)).toEqual([
        text('[event:shot_rated]\n{"shotId":"shot-1","verdict":"much worse","comparedWith":{"kind":"usual"}}'),
        text('Hmm.'),
      ]);
    });

    it('still tells a verdict given just before a reload', async () => {
      await throughShot();
      await engine.rateShot('shot-1', 'worse');
      engine.dispose();
      engine = build();
      await engine.start();
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      expect(lastUserTurn(requests).filter((block) => block.type === 'text')).toEqual([
        text('[event:shot_rated]\n{"shotId":"shot-1","verdict":"worse","comparedWith":{"kind":"usual"}}'),
      ]);
    });

    it("tells a verdict given before the next shot ahead of that shot's event", async () => {
      await throughShot();
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await engine.rateShot('shot-1', 'same');
      await pullAnother('shot-2');
      expect(lastUserTurn(requests)[0]).toEqual(
        text('[event:shot_rated]\n{"shotId":"shot-1","verdict":"about the same","comparedWith":{"kind":"usual"}}'),
      );
      expect(lastUserTurn(requests).map((block) => (block.type === 'text' ? block.text.split('\n')[0] : block.type))).toEqual([
        '[event:shot_rated]',
        '[event:shot_completed]',
      ]);
    });

    it('ignores a verdict that is not one of the five words, or a shot not in the chat', async () => {
      await throughShot();
      await engine.rateShot('shot-1', 'great' as ShotVerdict);
      await engine.rateShot('shot-elsewhere', 'better');
      await drain();
      expect(callsOf('updateShot')).toEqual([]);
      expect(cardOf('shot-1')).not.toHaveProperty('rating');
    });
  });

  // -------------------------------------------------------------------------
  // D162-D170: the barista's refractometer reading, and the EY CafAI works out
  // -------------------------------------------------------------------------

  describe('a TDS reading on a shot (D162-D170)', () => {
    /** The shot's iteration as CafAI stored it. */
    const iterationOf = async (shotId: string) => (await storage.iterations.listAll()).find((i) => i.shotId === shotId);
    /** The reading event as the coach hears it, for the fake coach's summary: 18 g in, 50.2 g out. */
    const measured = (tdsPct: number | null, eyPct: number | null) =>
      text(`[event:shot_measured]\n${JSON.stringify({ shotId: 'shot-1', tdsPct, eyPct, doseG: 18, yieldG: 50.2 })}`);

    it("keeps it on the card and the shot's iteration with the EY from the card's dose and yield, and writes both to Decaid's record", async () => {
      await throughShot();
      const turns = requests.length;
      await engine.setShotTds('shot-1', 8.5);
      // 8.5 % x 50.2 g / 18 g = 23.7 %: the card's own numbers, so EY = TDS x ratio.
      expect(cardOf('shot-1')!.summary).toMatchObject({ doseG: 18, yieldG: 50.2, tdsPct: 8.5, eyPct: 23.7 });
      expect((await iterationOf('shot-1'))!.summary).toMatchObject({ tdsPct: 8.5, eyPct: 23.7 });
      await vi.waitFor(() => expect(callsOf('updateShot')).toHaveLength(1));
      // drinkTds and drinkEy alone: no notes and no extras for a reading.
      expect(callsOf('updateShot')[0]!.args).toEqual(['shot-1', { annotations: { drinkTds: 8.5, drinkEy: 23.7 } }]);
      // A reading asks nothing of the coach: it hears it with the next turn.
      expect(requests).toHaveLength(turns);

      // On the card in the transcript, so it comes back after a reload.
      engine.dispose();
      engine = build();
      await engine.start();
      expect(cardOf('shot-1')!.summary).toMatchObject({ tdsPct: 8.5, eyPct: 23.7 });
    });

    it('changes a reading, and removes it: the card, the iteration and Decaid follow, both numbers cleared', async () => {
      await throughShot();
      await engine.setShotTds('shot-1', 8.5);
      await engine.setShotTds('shot-1', 9.1);
      expect(cardOf('shot-1')!.summary).toMatchObject({ tdsPct: 9.1, eyPct: 25.4 });
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')).toMatchObject({ drinkTds: 9.1, drinkEy: 25.4 }));
      expect((await iterationOf('shot-1'))!.summary).toMatchObject({ tdsPct: 9.1, eyPct: 25.4 });

      await engine.setShotTds('shot-1', null);
      expect(cardOf('shot-1')!.summary).not.toHaveProperty('tdsPct');
      expect(cardOf('shot-1')!.summary).not.toHaveProperty('eyPct');
      expect((await iterationOf('shot-1'))!.summary).not.toHaveProperty('tdsPct');
      // Decaid's null clears each field (its deep merge, then toJson leaves them out).
      await vi.waitFor(() => expect(callsOf('updateShot').at(-1)!.args).toEqual(['shot-1', { annotations: { drinkTds: null, drinkEy: null } }]));
    });

    it('tells the coach with its next turn, once, again when it changes, and that it was removed', async () => {
      await throughShot();
      await engine.setShotTds('shot-1', 8.5);
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      const answer = lastUserTurn(requests);
      expect(answer).toHaveLength(2);
      expect(answer[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't-ask' });
      expect(answer[1]).toEqual(measured(8.5, 23.7));

      scripts.push(() => [text('Sure.')]);
      await engine.sendText('Anything else?');
      expect(lastUserTurn(requests)).toEqual([text('Anything else?')]);

      await engine.setShotTds('shot-1', 9.1);
      scripts.push(() => [text('Noted.')]);
      await engine.sendText('Hmm.');
      expect(lastUserTurn(requests)).toEqual([measured(9.1, 25.4), text('Hmm.')]);

      await engine.setShotTds('shot-1', null);
      scripts.push(() => [text('Noted.')]);
      await engine.sendText('Never mind.');
      expect(lastUserTurn(requests)).toEqual([measured(null, null), text('Never mind.')]);
      scripts.push(() => [text('Sure.')]);
      await engine.sendText('Next?');
      expect(lastUserTurn(requests)).toEqual([text('Next?')]);
    });

    it('a reading typed after the coach proposed a change reaches it with Confirm, the proposal kept', async () => {
      await throughProposal();
      await engine.setShotTds('shot-1', 9.25);
      // The change card waits as it was: a reading sets nothing aside and asks nothing.
      expect(allParts().find((p) => p.kind === 'diff')).toMatchObject({ status: 'pending' });
      expect(engine.getState().phase).toBe('awaiting_confirmation');
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      const turn = lastUserTurn(requests);
      expect(parsed(turn[0])).toMatchObject({ applied: true, version: 2 });
      expect(turn[1]).toEqual(measured(9.25, 25.8));
    });

    it('rides after the verdict, ahead of the next shot’s event', async () => {
      await throughShot();
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await engine.rateShot('shot-1', 'same');
      await engine.setShotTds('shot-1', 8.5);
      await pullAnother('shot-2');
      expect(lastUserTurn(requests).map((block) => (block.type === 'text' ? block.text.split('\n')[0] : block.type))).toEqual([
        '[event:shot_rated]',
        '[event:shot_measured]',
        '[event:shot_completed]',
      ]);
    });

    it('still tells a reading given just before a reload', async () => {
      await throughShot();
      await engine.setShotTds('shot-1', 8.5);
      engine.dispose();
      engine = build();
      await engine.start();
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      expect(lastUserTurn(requests).filter((block) => block.type === 'text')).toEqual([measured(8.5, 23.7)]);
    });

    it("tells a reading the shot's record came with in the shot's own event alone, never again as a reading", async () => {
      // Its record came with a TDS (another app, or an import): the card shows it, and the event's summary carries it.
      vi.spyOn(coach, 'summarizeShot').mockReturnValue({ ...summary, tdsPct: 9.25, eyPct: 25.8 });
      await throughShot();
      expect(cardOf('shot-1')!.summary).toMatchObject({ tdsPct: 9.25, eyPct: 25.8 });
      const turn = lastUserTurn(requests);
      expect(turn.map((block) => (block.type === 'text' ? block.text.split('\n')[0] : block.type))).toEqual(['[event:shot_completed]']);
      expect(JSON.parse((turn[0] as { text: string }).text.split('\n')[1]!).summary).toMatchObject({ tdsPct: 9.25, eyPct: 25.8 });
      // Heard once: the next turn does not tell it either.
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      expect(lastUserTurn(requests).filter((block) => block.type === 'text')).toEqual([]);
    });

    it('says nothing of a reading removed before the coach heard it', async () => {
      await throughShot();
      await engine.setShotTds('shot-1', 9);
      await engine.setShotTds('shot-1', null);
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      expect(lastUserTurn(requests).filter((block) => block.type === 'text')).toEqual([]);
      // Decaid still hears the removal: the first write may have gone already.
      await vi.waitFor(() =>
        expect(callsOf('updateShot').map((call) => call.args[1])).toContainEqual({ annotations: { drinkTds: null, drinkEy: null } }),
      );
      expect(machine.annotations.get('shot-1')).toMatchObject({ drinkTds: null, drinkEy: null });
    });

    it('keeps a TDS without an EY when the card has no yield, and clears the EY another app left in Decaid from another TDS', async () => {
      await throughShot();
      // Another app's reading on the record: its EY was worked out from a TDS that is not this one.
      machine.annotations.set('shot-1', { drinkTds: 8.1, drinkEy: 22.6 } as ShotAnnotations);
      await asStoredBefore((part) => ({ ...part, summary: { ...part.summary, yieldG: null, ratio: null } }));
      await engine.setShotTds('shot-1', 8.5);
      expect(cardOf('shot-1')!.summary).toMatchObject({ tdsPct: 8.5, eyPct: null });
      await vi.waitFor(() => expect(callsOf('updateShot')).toHaveLength(1));
      expect(callsOf('updateShot')[0]!.args).toEqual(['shot-1', { annotations: { drinkTds: 8.5, drinkEy: null } }]);
      // Decaid's deep merge writes the null, so its record, and Visualizer's, has the TDS alone, as the card does.
      expect(machine.annotations.get('shot-1')).toMatchObject({ drinkTds: 8.5, drinkEy: null });
    });

    it('ignores a TDS out of range, a shot no card shows, and the reading the card already has', async () => {
      await throughShot();
      await engine.setShotTds('shot-1', 0);
      await engine.setShotTds('shot-1', 25.5);
      await engine.setShotTds('shot-1', Number.NaN);
      await engine.setShotTds('shot-elsewhere', 9);
      await engine.setShotTds('shot-1', null);
      await drain();
      expect(callsOf('updateShot')).toEqual([]);
      expect(cardOf('shot-1')!.summary).not.toHaveProperty('tdsPct');

      await engine.setShotTds('shot-1', 8.504);
      await vi.waitFor(() => expect(callsOf('updateShot')).toHaveLength(1));
      // Kept to 0.01 %: typed again, the same reading sends nothing.
      expect(cardOf('shot-1')!.summary.tdsPct).toBe(8.5);
      await engine.setShotTds('shot-1', 8.5);
      await drain();
      expect(callsOf('updateShot')).toHaveLength(1);
    });

    it('sends a reading Decaid could not take again, with the taste said so far, once Decaid is back', async () => {
      await throughShot();
      machine.failShotUpdates = 2;
      await engine.setShotTds('shot-1', 8.5);
      await vi.waitFor(() => expect(machine.failShotUpdates).toBe(1));
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await vi.waitFor(() => expect(machine.failShotUpdates).toBe(0));
      expect(machine.annotations.get('shot-1')).toBeUndefined();

      decaidBack();
      await vi.waitFor(() =>
        expect(machine.annotations.get('shot-1')).toMatchObject({
          drinkTds: 8.5,
          drinkEy: 23.7,
          espressoNotes: 'Taste: Sour. Kiambu AA v1 (CafAI)',
        }),
      );
      expect(callsOf('updateShot')).toHaveLength(1);
    });

    it('says once in the chat when Decaid refuses a reading, naming it', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      await throughShot();
      machine.shotRefusal = new GatewayError(400, '/api/v1/shots/shot-1', 'Invalid request', 'http', { error: 'Invalid request' });
      await engine.setShotTds('shot-1', 8.5);
      await vi.waitFor(() => expect(notices().filter((p) => p.text.startsWith('Decaid would not save'))).toHaveLength(1));
      expect(notices().find((p) => p.text.startsWith('Decaid would not save'))!.text).toBe('Decaid would not save the TDS for this shot: Invalid request.');
      // The card keeps the reading: it is the barista's, and the coach still hears it.
      expect(cardOf('shot-1')!.summary).toMatchObject({ tdsPct: 8.5 });
    });
  });

  // -------------------------------------------------------------------------
  // D65: progress while CafAI looks for a shot
  // -------------------------------------------------------------------------

  describe('looking for a lost shot (D65)', () => {
    /** Every distinct search notice the chat showed, with whether the engine was busy then. */
    function watchSearch() {
      const seen: Array<{ label: string | null; value: number | null; busy: boolean }> = [];
      engine.subscribe(() => {
        const search = progressNotices().find((p) => p.text === 'Looking for that shot in Decaid…');
        if (!search?.progress) return;
        const entry = { ...search.progress, busy: engine.getState().busy };
        const last = seen[seen.length - 1];
        if (!last || last.label !== entry.label) seen.push(entry);
      });
      return seen;
    }

    it('shows the search after a miss, updates it on each try, and removes it when the shot is in', async () => {
      await throughTemplatePick();
      const seen = watchSearch();
      machine.shotMisses.set('shot-slow', 3);
      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-slow', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));

      expect(seen.map((s) => s.label)).toEqual(['Try 2 of 6', 'Try 3 of 6', 'Try 4 of 6']);
      expect(seen.map((s) => s.value)).toEqual([1 / 6, 2 / 6, 3 / 6]);
      expect(seen.every((s) => s.busy)).toBe(true);
      expect(progressNotices()).toEqual([]);
      expect(allParts().some((p) => p.kind === 'shot')).toBe(true);
      // Updated in place: one notice at a time, never a trail of them.
      expect(engine.getState().messages.filter((m) => m.parts.some((p) => p.kind === 'notice' && p.progress))).toHaveLength(0);
    });

    it('shows nothing when Decaid has the shot at once', async () => {
      await throughTemplatePick();
      const seen = watchSearch();
      await shotIsCredited('shot-quick');
      expect(seen).toEqual([]);
    });

    it('gives way to the warning when the shot never arrives, and shows again on Retry', async () => {
      await throughTemplatePick();
      const seen = watchSearch();
      machine.missingShots.add('shot-lost');
      telemetry.emitShot({ type: 'finished', shotId: 'shot-lost', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().error).toBe('Decaid has not saved that shot yet.'));
      expect(seen.map((s) => s.label)).toEqual(['Try 2 of 6', 'Try 3 of 6', 'Try 4 of 6', 'Try 5 of 6', 'Try 6 of 6']);
      expect(progressNotices()).toEqual([]);
      expect(notices().at(-1)).toMatchObject({ tone: 'warning', text: expect.stringContaining('Decaid has not saved it') });
      expect(engine.getState().busy).toBe(false);

      seen.length = 0;
      await engine.retry();
      expect(seen.map((s) => s.label)).toEqual(['Try 2 of 6', 'Try 3 of 6', 'Try 4 of 6', 'Try 5 of 6', 'Try 6 of 6']);
      expect(progressNotices()).toEqual([]);
      expect(engine.getState().error).toBe('Decaid has not saved that shot yet.');
    });

    // D193: Decaid gives a cleaning or calibration profile's run a shot id and saves no record of it.
    /** Decent's Forward Flush x5 (or another profile of `beverageType`) as Decaid's workflow holds it, loaded in streamline. */
    const cleaningProfile = (beverageType = 'cleaning'): ProfileJson => ({
      ...baseProfile,
      title: 'Cleaning/Forward Flush x5',
      beverage_type: beverageType as ProfileJson['beverage_type'],
    });
    /** A run as Decaid reports it: its start and its end, with the id it gave the run. */
    const run = (shotId: string) => {
      telemetry.emitShot({ type: 'started', shotId });
      telemetry.emitShot({ type: 'finished', shotId, stopReason: null });
    };

    it("says nothing of a cleaning or calibration profile's run: no search, no warning, no banner, no card", async () => {
      await throughTemplatePick();
      const seen = watchSearch();
      const busy: boolean[] = [];
      engine.subscribe(() => busy.push(engine.getState().busy));
      const turns = requests.length;
      const chat = engine.getState().messages;
      // Loaded behind CafAI's back, as the weekly clean says (D70); the case Decaid reads aside.
      for (const [shotId, type] of [['flush-1', 'cleaning'], ['flush-2', 'Cleaning'], ['calibration-1', 'calibrate']] as const) {
        machine.loaded = cleaningProfile(type);
        machine.missingShots.add(shotId);
        run(shotId);
        await drain();
      }
      expect(callsOf('getShot')).toEqual([]);
      expect(seen).toEqual([]);
      expect(engine.getState().messages).toEqual(chat);
      expect(engine.getState().error).toBeNull();
      expect(busy).not.toContain(true);
      expect(await storage.iterations.listAll()).toEqual([]);
      expect(requests).toHaveLength(turns);

      // A shot of the bag's version after it is a shot again.
      machine.loaded = callsOf('activateProfile').at(-1)!.args[0] as ProfileJson;
      expect(await shotIsCredited('shot-1')).toBe(true);
    });

    it('says nothing of it before a starting profile is picked either, nor of a shot then (D276)', async () => {
      await openBag();
      const chat = engine.getState().messages;
      machine.loaded = cleaningProfile();
      run('flush-1');
      await drain();
      machine.loaded = baseProfile;
      run('shot-1');
      await drain();
      expect(engine.getState().messages).toEqual(chat);
      expect(callsOf('getShot')).toEqual([]);
    });

    it('asks which profile ran as the run ends, not once a reply the engine is busy with is done', async () => {
      await throughTemplateCards();
      const v1 = () => callsOf('activateProfile').at(-1)!.args[0] as ProfileJson;
      scripts.push(() => {
        // The weekly clean ends while the coach replies, and the bag's version is back before the engine's turn comes.
        machine.loaded = cleaningProfile();
        machine.missingShots.add('flush-1');
        run('flush-1');
        machine.loaded = v1();
        return [text('Loaded. Pull a shot.')];
      });
      await engine.pickTemplate('t-tpl', 'd-flow');
      await drain();
      expect(callsOf('getShot')).toEqual([]);
      expect(engine.getState().error).toBeNull();
      expect(notices().filter((p) => p.tone === 'warning')).toEqual([]);
    });

    it("keeps a lost shot's Retry on the banner through a cleaning run, and Retry still looks for that shot", async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-lost');
      run('shot-lost');
      await vi.waitFor(() => expect(engine.getState().error).toBe('Decaid has not saved that shot yet.'));
      const looks = () => callsOf('getShot').filter((call) => call.args[0] === 'shot-lost').length;
      const before = looks();

      machine.loaded = cleaningProfile();
      machine.missingShots.add('flush-1');
      run('flush-1');
      await drain();
      expect(engine.getState().error).toBe('Decaid has not saved that shot yet.');
      expect(callsOf('getShot').filter((call) => call.args[0] === 'flush-1')).toEqual([]);

      // Whatever the machine holds now, Retry is for the shot that ran the bag's version.
      await engine.retry();
      expect(looks()).toBe(before + 6);
      expect(engine.getState().error).toBe('Decaid has not saved that shot yet.');
    });

    it('looks for the run as a shot when Decaid does not say which profile it was, so no shot is lost to a failed read', async () => {
      await throughTemplatePick();
      machine.failWorkflowReads = 1;
      scripts.push(() => [text('Got it.'), askTaste]);
      run('shot-1');
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
      expect(machine.failWorkflowReads).toBe(0);
      expect(cardOf('shot-1')).toBeDefined();
    });
  });

  // -------------------------------------------------------------------------
  // D204: a run that never poured is no shot. D205: a shot's notices keep how it ended.
  // -------------------------------------------------------------------------

  /** A shotState frame as Decaid sends it for the run `shotId`; null names none, as the idle frame after a run. */
  const shotFrame = (shotId: string | null, state: string, decision: ShotDecision | null = null): ShotStateEvent => ({
    ...fixtures.shotStateWs(),
    event: decision === null ? 'state' : decision.kind === 'terminal' ? 'terminal' : 'decision',
    shotId,
    state,
    decision,
  });
  const decision = (kind: string, reason: string): ShotDecision => ({ kind, reason, details: null, data: null });
  /** A run that ran and ended, with no shotState decision about it. */
  const ranAndEnded = (shotId: string, stopReason: string | null = 'targetWeight') => {
    telemetry.emitShot({ type: 'started', shotId });
    telemetry.emitShot({ type: 'finished', shotId, stopReason });
  };
  const NEVER_POURED = 'That shot stopped before it poured: nothing to taste.';
  const CUT_OFF =
    'The machine disconnected during that shot, and Decaid has no record of it. When the machine is back, tap Retry to look again, or pull another shot.';
  const NOT_SAVED = 'The shot finished, but Decaid has not saved it. Tap Retry to look again, or pull another shot.';
  const UNREACHABLE =
    "Decaid can't be reached right now, so CafAI could not look for that shot. When it is back, tap Retry to look again, or pull another shot.";
  const SHOT_NOT_SAVED = 'Decaid has not saved that shot yet.';

  describe('a run that never poured (D204)', () => {
    /**
     * Espresso, then Stop in preheat, as Decaid 0.8.8 reports it: preheating,
     * its abort ("Shot aborted during preheat, before the pour began"), the
     * idle frame, and so the run's end. Decaid keeps no record of the run.
     */
    const stoppedInPreheat = (shotId: string) => {
      machine.missingShots.add(shotId);
      telemetry.setState({ shotState: shotFrame(shotId, 'preheating') });
      telemetry.emitShot({ type: 'started', shotId });
      telemetry.setState({ shotState: shotFrame(shotId, 'preheating', decision('abort', 'apiStop')) });
      telemetry.setState({ shotState: shotFrame(null, 'idle') });
      telemetry.emitShot({ type: 'finished', shotId, stopReason: null });
    };
    /** The open bag's iterations, as their shot and outcome. */
    const iterationsNow = async () => (await storage.iterations.listAll()).map((i) => [i.shotId, i.outcome]);

    it('a run Decaid aborted in preheat: no search, no card, no taste question, one quiet line', async () => {
      await throughShot();
      const turns = requests.length;
      const before = await iterationsNow();
      stoppedInPreheat('stopped-1');
      await drain();

      expect(callsOf('getShot').filter((call) => call.args[0] === 'stopped-1'), 'Decaid keeps no record of it: nothing to look for').toEqual([]);
      expect(progressNotices()).toEqual([]);
      expect(notices().at(-1)).toMatchObject({ tone: 'info', text: NEVER_POURED });
      expect(cardOf('stopped-1')).toBeUndefined();
      expect(engine.getState().error).toBeNull();
      // The coach hears nothing, and the shot before keeps its open taste question and its pending iteration.
      expect(requests).toHaveLength(turns);
      expect(engine.getState().phase).toBe('awaiting_feedback');
      expect(await iterationsNow()).toEqual(before);
    });

    it.each([
      ["the pour's first frame alone, as a real DE1 left it (decaid-mcp's shot-09)", FIRST_FRAME_ONLY],
      ['preheat alone', PREHEAT_ONLY],
      ['1.5 s of pour, stopped a moment late', UNDER_TWO_SECONDS],
    ])('a record that holds %s is no shot: no card, no taste question, one quiet line', async (_what, samples) => {
      await throughShot();
      const turns = requests.length;
      const before = await iterationsNow();
      machine.samples.set('stopped-1', samples);
      ranAndEnded('stopped-1', 'apiStop');
      await drain();

      expect(callsOf('getShot').some((call) => call.args[0] === 'stopped-1'), 'Decaid kept a record: CafAI read it').toBe(true);
      expect(notices().at(-1)).toMatchObject({ tone: 'info', text: NEVER_POURED });
      expect(cardOf('stopped-1')).toBeUndefined();
      expect(requests).toHaveLength(turns);
      expect(engine.getState().phase).toBe('awaiting_feedback');
      expect(await iterationsNow()).toEqual(before);
    });

    it('a shot stopped early but past 2 s of pour is a shot: a card and a taste question', async () => {
      await throughTemplatePick();
      machine.samples.set('shot-short', PAST_TWO_SECONDS);
      expect(await shotIsCredited('shot-short')).toBe(true);
      expect(cardOf('shot-short')).toBeDefined();
      expect(notices().some((p) => p.text === NEVER_POURED)).toBe(false);
    });

    it.each([
      ['no samples', []],
      ['samples whose time CafAI cannot read', POURED.map((sample) => ({ ...sample, machine: { ...sample.machine, timestamp: 'later' } }))],
    ])('a record with %s is credited as before, never taken for a run that did not pour, and Settings > About hears of it', async (_what, samples) => {
      await throughTemplatePick();
      driftLog.clear();
      machine.samples.set('shot-odd', samples);
      expect(await shotIsCredited('shot-odd')).toBe(true);
      expect(cardOf('shot-odd')).toBeDefined();
      expect(notices().some((p) => p.text === NEVER_POURED)).toBe(false);
      expect(driftLog.list().map(({ source, problem }) => [source, problem])).toContainEqual([
        'GET /api/v1/shots/{id}',
        'measurements: no sample with a machine.timestamp CafAI can read',
      ]);
    });

    it('the next shot is compared with the shot before the stopped runs, on its card and in Decaid', async () => {
      await throughShot();
      stoppedInPreheat('stopped-1');
      machine.samples.set('stopped-2', FIRST_FRAME_ONLY);
      ranAndEnded('stopped-2', 'apiStop');
      await drain();
      expect(notices().filter((p) => p.text === NEVER_POURED)).toHaveLength(2);

      await pullAnother('shot-2');
      expect(cardOf('shot-2')?.baseline).toEqual({ kind: 'previous', shotId: 'shot-1' });
      await engine.rateShot('shot-2', 'better');
      await vi.waitFor(() => expect(machine.annotations.get('shot-2')?.extras?.cafai).toMatchObject({ comparedWith: { kind: 'previous', shotId: 'shot-1' } }));
      // Only the shots that poured are iterations: shot-1, set aside by shot-2, and shot-2.
      expect((await storage.iterations.listAll()).map((i) => i.shotId)).toEqual(['shot-1', 'shot-2']);
    });

    it("a bag's first shot after a stopped run is still compared with the other coffee's last shot", async () => {
      await throughShot();
      await anotherBag('Sumatra', 'd-flow');
      machine.samples.set('stopped-1', FIRST_FRAME_ONLY);
      ranAndEnded('stopped-1', 'apiStop');
      await drain();
      await pullAnother('sumatra-1');
      expect(cardOf('sumatra-1')?.baseline).toMatchObject({ kind: 'otherCoffee', shotId: 'shot-1' });
    });

    it("keeps a lost shot's Retry on the banner through runs that never poured, and Retry still looks for that shot", async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-lost');
      ranAndEnded('shot-lost');
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      const looks = () => callsOf('getShot').filter((call) => call.args[0] === 'shot-lost').length;
      const before = looks();

      stoppedInPreheat('stopped-1');
      await drain();
      expect(engine.getState().error).toBe(SHOT_NOT_SAVED);
      machine.samples.set('stopped-2', FIRST_FRAME_ONLY);
      ranAndEnded('stopped-2', 'apiStop');
      await drain();
      expect(engine.getState().error).toBe(SHOT_NOT_SAVED);

      await engine.retry();
      expect(looks()).toBe(before + 6);
      expect(engine.getState().error).toBe(SHOT_NOT_SAVED);
    });

    it('a lost shot that Retry finds with no pour in its record ends the hunt: the quiet line, and the banner goes', async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-late');
      ranAndEnded('shot-late', 'apiStop');
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));

      machine.missingShots.delete('shot-late');
      machine.samples.set('shot-late', FIRST_FRAME_ONLY);
      await engine.retry();
      expect(engine.getState().error).toBeNull();
      expect(notices().at(-1)).toMatchObject({ tone: 'info', text: NEVER_POURED });
      expect(cardOf('shot-late')).toBeUndefined();
    });

    it("says nothing of a cleaning profile's run stopped in preheat: no shot at all comes first (D193)", async () => {
      await throughTemplatePick();
      machine.loaded = { ...baseProfile, title: 'Cleaning/Forward Flush x5', beverage_type: 'cleaning' as ProfileJson['beverage_type'] };
      const chat = engine.getState().messages;
      stoppedInPreheat('flush-1');
      await drain();
      expect(engine.getState().messages).toEqual(chat);
    });

    it('says nothing, not even the quiet line, for a run stopped in preheat while the bag is being set up (D276)', async () => {
      await openBag();
      const chat = engine.getState().messages;
      stoppedInPreheat('stopped-1');
      await drain();
      expect(engine.getState().messages).toEqual(chat);
    });

    it('says nothing of a run Decaid kept while the bag is being set up, and reads no record (D276)', async () => {
      await openBag();
      const chat = engine.getState().messages;
      machine.samples.set('stopped-1', FIRST_FRAME_ONLY);
      ranAndEnded('stopped-1', 'apiStop');
      await drain();
      expect(engine.getState().messages).toEqual(chat);
      expect(engine.getState().error).toBeNull();
      expect(callsOf('getShot')).toEqual([]);
    });

    it('says nothing of a run that started before the bag had a starting profile, though one was picked while it ran (D276)', async () => {
      await throughTemplateCards();
      telemetry.emitShot({ type: 'started', shotId: 'shot-1' });
      scripts.push(() => [text('Loaded. Pull a shot.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      expect(engine.getState().activeVersion).not.toBeNull();
      const chat = engine.getState().messages;

      telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
      await drain();
      expect(engine.getState().messages).toEqual(chat);
      expect(engine.getState().error).toBeNull();
      expect(callsOf('getShot')).toEqual([]);
      expect(await storage.iterations.listAll()).toEqual([]);
      // The next shot is the bag's.
      expect(await shotIsCredited('shot-2')).toBe(true);
    });

    it('tells the screen when it lets a run pass, and only then (D276)', async () => {
      await openBag();
      expect(engine.getState().quietRuns).toBe(0);
      ranAndEnded('stopped-1', 'apiStop');
      await drain();
      expect(engine.getState().quietRuns).toBe(1);

      await throughTemplatePick();
      expect(await shotIsCredited('shot-1')).toBe(true);
      expect(engine.getState().quietRuns).toBe(1);
    });

    it('lets a run pass without waiting on Decaid, so what comes after it does not wait either (D276)', async () => {
      await openBag();
      machine.holdWorkflowReads = true;
      ranAndEnded('stopped-1', 'apiStop');
      let drained = false;
      void drain().then(() => {
        drained = true;
      });
      await vi.waitFor(() => expect(drained).toBe(true));
      expect(engine.getState().quietRuns).toBe(1);
      releaseWorkflowReads();
    });

    it('an abort Decaid sent for another run leaves this one a shot', async () => {
      await throughTemplatePick();
      telemetry.setState({ shotState: shotFrame('old-run', 'preheating', decision('abort', 'apiStop')) });
      telemetry.setState({ shotState: shotFrame(null, 'idle') });
      expect(await shotIsCredited('shot-1')).toBe(true);
      expect(notices().some((p) => p.text === NEVER_POURED)).toBe(false);
    });
  });

  describe("a lost shot's notices keep how it ended, Retry's too (D205)", () => {
    /** Every warning the chat holds about a lost shot. */
    const lostShotWarnings = () => notices().filter((p) => [CUT_OFF, NOT_SAVED, UNREACHABLE].includes(p.text)).map((p) => p.text);

    it('a shot cut off as the machine dropped says so on Retry, with the machine back', async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-cut');
      telemetry.setState({ machineConnected: false });
      ranAndEnded('shot-cut', null);
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      expect(lostShotWarnings()).toEqual([CUT_OFF]);

      telemetry.setState({ machineConnected: true });
      await drain();
      await engine.retry();
      expect(lostShotWarnings()).toEqual([CUT_OFF, CUT_OFF]);
      await engine.retry();
      expect(lostShotWarnings()).toEqual([CUT_OFF, CUT_OFF, CUT_OFF]);
    });

    it("Decaid's teardown for a disconnect says cut off, though the machine was back before the search ended", async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-cut');
      telemetry.setState({ shotState: shotFrame('shot-cut', 'pouring') });
      telemetry.emitShot({ type: 'started', shotId: 'shot-cut' });
      telemetry.setState({ shotState: shotFrame('shot-cut', 'pouring', decision('terminal', 'disconnected')) });
      telemetry.setState({ shotState: shotFrame(null, 'idle') });
      telemetry.emitShot({ type: 'finished', shotId: 'shot-cut', stopReason: null });
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      expect(lostShotWarnings()).toEqual([CUT_OFF]);
      await engine.retry();
      expect(lostShotWarnings()).toEqual([CUT_OFF, CUT_OFF]);
    });

    it('a shot that finished says so on Retry, though the machine dropped since', async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-lost');
      ranAndEnded('shot-lost');
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      expect(lostShotWarnings()).toEqual([NOT_SAVED]);

      telemetry.setState({ machineConnected: false });
      await engine.retry();
      expect(lostShotWarnings()).toEqual([NOT_SAVED, NOT_SAVED]);
    });

    it("another run's teardown says nothing of this shot", async () => {
      await throughTemplatePick();
      telemetry.setState({ shotState: shotFrame('old-run', 'pouring', decision('terminal', 'disconnected')) });
      telemetry.setState({ shotState: shotFrame(null, 'idle') });
      machine.missingShots.add('shot-lost');
      ranAndEnded('shot-lost');
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      expect(lostShotWarnings()).toEqual([NOT_SAVED]);
    });

    it('a shot Decaid stopped is never cut off, though the machine is switched off during the search', async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-lost');
      ranAndEnded('shot-lost', 'targetWeight');
      // Switched off as the search starts: the machine is away at the first warning.
      telemetry.setState({ machineConnected: false });
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      expect(lostShotWarnings()).toEqual([NOT_SAVED]);
      await engine.retry();
      expect(lostShotWarnings()).toEqual([NOT_SAVED, NOT_SAVED]);
    });

    it('while Decaid is out of reach the warning says only that, and the next one, with Decaid back, settles how the shot ended', async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-gone');
      // Decaid went away with the machine connected: that is only its last word (D206).
      telemetry.setState({ unreachable: true, machineConnected: true });
      ranAndEnded('shot-gone', null);
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      expect(lostShotWarnings()).toEqual([UNREACHABLE]);

      // Back, and the machine is not: cut off, and so from then on.
      telemetry.setState({ unreachable: false, machineConnected: false });
      await engine.retry();
      expect(lostShotWarnings()).toEqual([UNREACHABLE, CUT_OFF]);
      telemetry.setState({ machineConnected: true });
      await drain();
      await engine.retry();
      expect(lostShotWarnings()).toEqual([UNREACHABLE, CUT_OFF, CUT_OFF]);
    });

    it('a shot Decaid stopped, lost while Decaid is out of reach, is said to have finished once Decaid answers', async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-lost');
      telemetry.setState({ unreachable: true, machineConnected: false });
      ranAndEnded('shot-lost', 'targetWeight');
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      expect(lostShotWarnings()).toEqual([UNREACHABLE]);
      // Decaid is back; the machine is still away, which says nothing of a shot Decaid stopped.
      telemetry.setState({ unreachable: false });
      await engine.retry();
      expect(lostShotWarnings()).toEqual([UNREACHABLE, NOT_SAVED]);
    });

    it("Decaid's teardown for a disconnect says cut off even while Decaid is out of reach: it is Decaid's own word", async () => {
      await throughTemplatePick();
      machine.missingShots.add('shot-cut');
      telemetry.setState({ shotState: shotFrame('shot-cut', 'pouring') });
      telemetry.emitShot({ type: 'started', shotId: 'shot-cut' });
      telemetry.setState({ shotState: shotFrame('shot-cut', 'pouring', decision('terminal', 'disconnected')) });
      telemetry.setState({ shotState: shotFrame(null, 'idle'), unreachable: true });
      telemetry.emitShot({ type: 'finished', shotId: 'shot-cut', stopReason: null });
      await vi.waitFor(() => expect(engine.getState().error).toBe(SHOT_NOT_SAVED));
      expect(lostShotWarnings()).toEqual([CUT_OFF]);
    });
  });

  // -------------------------------------------------------------------------
  // D57, D59: v1 starts from the dose, under the template's library entry
  // -------------------------------------------------------------------------

  describe('v1 from the dose (D57, D59)', () => {
    /** Decaid's dose, as the user or another skin set it (null: none). */
    function setDecaidDose(doseG: number | null) {
      const { targetDoseWeight: _previous, ...rest } = machine.context;
      machine.context = doseG === null ? rest : { ...rest, targetDoseWeight: doseG };
    }

    /** Open a bag with Decaid's 18 g dose, then change the dose in Decaid before the pick. */
    async function pickWithDose(doseG: number | null) {
      await throughTemplateCards();
      setDecaidDose(doseG);
      scripts.push(() => [text('Loaded. Pull a shot.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
    }

    const v1Activation = () => callsOf('activateProfile')[0]!.args as [ProfileJson, WorkflowContext];
    const pickedPayload = () => parsed(lastUserTurn(requests)[1]);
    const yieldNotices = () => notices().filter((p) => p.text.includes(' stops at '));

    it('starts v1 at the author ratio times a dose changed in Decaid after the bag opened (16 g)', async () => {
      await pickWithDose(16);
      const [profile, context] = v1Activation();
      expect(profile.target_weight).toBe(45);
      expect(context.targetYield).toBe(45);
      expect(engine.getState().activeVersion?.profile.target_weight).toBe(45);
      expect(yieldNotices()).toEqual([{ kind: 'notice', tone: 'info', text: 'Kiambu AA v1 stops at 45 g: 2.8 x the 16.0 g dose in Decaid.' }]);
      expect(pickedPayload()).toEqual({
        picked: 'd-flow',
        version: 1,
        title: 'Kiambu AA v1',
        yieldG: 45,
        doseG: 16,
        uploaded: true,
        onMachine: true,
        loadError: null,
        note: null,
      });
    });

    it('starts v1 at 50 g for an 18 g dose', async () => {
      await pickWithDose(18);
      const [profile, context] = v1Activation();
      expect(profile.target_weight).toBe(50);
      expect(context).toMatchObject({ targetYield: 50, targetDoseWeight: 18 });
      expect(yieldNotices().map((p) => p.text)).toEqual(['Kiambu AA v1 stops at 50 g: 2.8 x the 18.0 g dose in Decaid.']);
      expect(pickedPayload()).toMatchObject({ yieldG: 50, doseG: 18 });
    });

    it('assumes 18 g when Decaid has no dose, and says how to change that', async () => {
      await pickWithDose(null);
      const [profile, context] = v1Activation();
      expect(profile.target_weight).toBe(50);
      expect(context.targetYield).toBe(50);
      expect(context).not.toHaveProperty('targetDoseWeight');
      expect(yieldNotices().map((p) => p.text)).toEqual([
        'Kiambu AA v1 stops at 50 g: 2.8 x 18 g. CafAI found no dose in Decaid, so v1 assumes 18 g. Set your real dose in Decaid and CafAI will use it.',
      ]);
      expect(pickedPayload()).toMatchObject({ yieldG: 50, doseG: null });
    });

    it('treats a 7 g dose as unknown, and never writes it back over a dose the user sets later', async () => {
      await pickWithDose(7);
      const [profile, context] = v1Activation();
      expect(profile.target_weight).toBe(50);
      expect(context.targetYield).toBe(50);
      expect(context).not.toHaveProperty('targetDoseWeight');
      expect(yieldNotices().map((p) => p.text)).toEqual([
        'Kiambu AA v1 stops at 50 g: 2.8 x 18 g. The 7.0 g dose in Decaid is outside 12-25 g, so v1 assumes 18 g. Set your real dose in Decaid and CafAI will use it.',
      ]);
      expect(pickedPayload()).toMatchObject({ yieldG: 50, doseG: null });

      // The user sets the real dose, as the notice says; loading v2 must not put 7 g back.
      setDecaidDose(18);
      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
      scripts.push(() => [proposeTemp]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      expect(engine.getState().activeVersion?.version).toBe(2);
      expect(callsOf('activateProfile')).toHaveLength(2);
      expect(callsOf('activateProfile')[1]!.args[1]).not.toHaveProperty('targetDoseWeight');
      expect(machine.context.targetDoseWeight).toBe(18);
    });

    it("keeps the session's dose when Decaid cannot be read at the pick", async () => {
      await throughTemplateCards(); // the bag opened with Decaid's 18 g
      setDecaidDose(16);
      machine.failWorkflowReads = 1;
      scripts.push(() => [text('Loaded.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      expect(v1Activation()[0].target_weight).toBe(50);
      expect(pickedPayload()).toMatchObject({ yieldG: 50, doseG: 18 });
      expect(engine.getState().error).toBeNull();
    });

    it('says where v1 stops before it says the machine holds it', async () => {
      await pickWithDose(18);
      const texts = notices().map((p) => p.text);
      const stops = texts.indexOf('Kiambu AA v1 stops at 50 g: 2.8 x the 18.0 g dose in Decaid.');
      expect(stops).toBeGreaterThanOrEqual(0);
      expect(stops).toBeLessThan(texts.indexOf('Loaded Kiambu AA v1 on the machine.'));
    });

    it('tells the coach the dose CafAI coaches from at intake', async () => {
      await throughTemplateCards();
      const intake = (requests[0]![0]!.content[1] as { text: string }).text;
      expect(JSON.parse(intake.split('\n')[1]!)).toMatchObject({ scaleConnected: true, doseG: 18 });

      setDecaidDose(7);
      await anotherBag('Sumatra', 'londonium');
      const second = requests.find((messages) => messages.length === 1 && JSON.stringify(messages).includes('Sumatra'))!;
      expect(JSON.parse((second[0]!.content[1] as { text: string }).text.split('\n')[1]!)).toMatchObject({ doseG: null });
    });

    it("records v1 under the template's bundled default in Decaid's library", async () => {
      await pickWithDose(16);
      const creates = callsOf('createProfileVersion');
      expect(creates).toHaveLength(1);
      expect(creates[0]!.args[0]).toMatchObject({
        parentId: 'profile:d-flow',
        metadata: { source: 'cafai', version: 1, templateId: 'd-flow' },
      });
      expect(engine.getState().activeVersion?.decaidProfileId).toBe('profile:1');
    });

    it('records v1 without a parent when Decaid answers 400 for it', async () => {
      machine.parentMissing = true;
      await pickWithDose(16);
      const requests400 = callsOf('createProfileVersion').map((c) => c.args[0] as { parentId?: string; profile: ProfileJson });
      expect(requests400).toHaveLength(2);
      expect(requests400[0]!.parentId).toBe('profile:d-flow');
      expect(requests400[1]).not.toHaveProperty('parentId');
      expect(requests400[1]!.profile).toEqual(requests400[0]!.profile);
      expect(engine.getState().activeVersion?.decaidProfileId).toBe('profile:1');
      expect(pickedPayload()).toMatchObject({ uploaded: true, onMachine: true, note: null });
      expect(engine.getState().error).toBeNull();
    });

    it('does not post again when the library write failed for another reason', async () => {
      machine.createError = new GatewayError(0, '/api/v1/profiles', 'Could not reach Decaid.', 'network');
      await pickWithDose(16);
      expect(callsOf('createProfileVersion')).toHaveLength(1);
      // Not loaded at all: neither on the machine nor waiting for it to connect.
      expect(pickedPayload()).toMatchObject({ uploaded: false, onMachine: null, loadError: null, note: 'Could not reach Decaid.' });
    });

    it('keeps the note when Decaid already had this exact profile', async () => {
      machine.dedupe = true;
      await pickWithDose(18);
      expect(pickedPayload()).toMatchObject({
        uploaded: true,
        note: 'Decaid already had this exact profile and kept its library entry; the machine shows the new title.',
      });
    });
  });

  // -------------------------------------------------------------------------
  // D62: the grinder linked from Decaid's grinder library
  // -------------------------------------------------------------------------

  describe("Decaid's grinder in the engine (D62)", () => {
    /** Until every grinder read so far has answered and the engine has taken the answer. */
    const grinderSettled = () => Promise.allSettled(machine.grinderReads);

    /** A page load with this grinder linked in Settings. */
    async function startLinked(id: string, info: GrinderInfo | null, setting: string, name = info?.model ?? 'Old grinder') {
      engine.dispose();
      engine = build();
      if (info) machine.grinders.set(id, info);
      await storage.settings.update({ grinderId: id, grinderName: name, grinderSetting: setting });
      await engine.start();
      await grinderSettled();
    }

    /** Settings saved (grinderId, grinderName, grinderSetting), then coach.refresh(), as the Settings screen does. */
    async function saveInSettings(id: string | null, info: GrinderInfo | null, setting: string, name = info?.model ?? null) {
      if (id !== null && info) machine.grinders.set(id, info);
      await storage.settings.update({ grinderId: id, grinderName: name, grinderSetting: setting });
      await engine.refresh();
      await grinderSettled();
    }

    const intakeGrinder = () => JSON.parse((requests[0]![0]!.content[1] as { text: string }).text.split('\n')[1]!).grinder;

    /** Every shot event the coach heard, oldest first. */
    function shotEvents(): Array<Record<string, unknown>> {
      return (requests.at(-1) ?? [])
        .flatMap((m) => m.content)
        .flatMap((b) => (b.type === 'text' && b.text.startsWith('[event:shot_completed]') ? [JSON.parse(b.text.split('\n')[1]!)] : []));
    }

    const grindMove = (grind: { direction: 'finer' | 'coarser'; amount: number | null; setting: string | null }, id = 't-grind') =>
      toolUse(id, TOOL.proposeAdjustment, {
        variable: 'grind',
        lever: null,
        value: null,
        grind,
        summary: 'Grind 1 step finer',
        rationale: 'It ran fast.',
        expectedEffect: 'A slower shot that extracts a little more.',
        tips: [],
      });

    const nicheOn = (setting: string) => ({ name: 'Niche Zero', setting, finer: 'lower', settingType: 'numeric', step: 0.5, values: null, linked: true });

    it("reads the linked grinder at start and tells the coach its dial at intake and with every shot", async () => {
      await startLinked('g-niche', NICHE, '15');
      expect(callsOf('getGrinder').map((c) => c.args)).toEqual([['g-niche']]);
      await throughShot();
      expect(intakeGrinder()).toEqual(nicheOn('15'));
      expect(shotEvents().map((e) => e.grinder)).toEqual([nicheOn('15')]);
    });

    it('sends the linked grinder with every activation (D62 supersedes D45)', async () => {
      await startLinked('g-niche', NICHE, '15');
      await throughTemplatePick();
      expect(callsOf('activateProfile').at(-1)!.args[1]).toMatchObject({ grinderId: 'g-niche', grinderModel: 'Niche Zero', grinderSetting: '15' });
    });

    it('works a relative grind move out on the grinder, and the setting reaches Settings, Decaid and the next shot', async () => {
      await startLinked('g-niche', NICHE, '15');
      await throughShot();
      scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: null })]);
      await engine.answerOptions('t-ask', [OTHER_OPTION], 'Muddy');
      expect(engine.getState().phase).toBe('awaiting_confirmation');
      expect(lastProposalContext?.grinder).toEqual(NICHE);
      expect(allParts().find((p) => p.kind === 'diff')).toMatchObject({
        lines: ['Grind 1 step finer: 15 -> 14.5'],
        manualSteps: ['Set the grinder to 14.5 before the next shot (Decaid lists 0.5 steps for your Niche Zero).'],
      });

      scripts.push(() => [text('Make that change, then pull another shot.')]);
      await engine.confirmChange('t-grind');
      expect((await storage.settings.get()).grinderSetting).toBe('14.5');
      expect(callsOf('updateWorkflow').at(-1)!.args[0]).toEqual({
        context: { grinderId: 'g-niche', grinderModel: 'Niche Zero', grinderSetting: '14.5', grinderBurrs: null },
      });

      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
      expect(shotEvents().map((e) => e.grinder)).toEqual([nicheOn('15'), nicheOn('14.5')]);
    });

    it('sends a worked-out setting Decaid could not take through the outbox, with the grinder id', async () => {
      await startLinked('g-niche', NICHE, '15');
      await throughShot();
      scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: null })]);
      await engine.answerOptions('t-ask', [OTHER_OPTION], 'Muddy');
      machine.failUpdates = 1;
      scripts.push(() => [text('Make that change, then pull another shot.')]);
      await engine.confirmChange('t-grind');
      expect(notices().at(-1)).toMatchObject({
        tone: 'warning',
        text: "Decaid can't be reached right now. CafAI will send grinder setting 14.5 as soon as it can.",
      });
      expect(callsOf('updateWorkflow')).toEqual([]);

      decaidBack();
      await vi.waitFor(() =>
        expect(callsOf('updateWorkflow').map((c) => c.args[0])).toEqual([
          { context: { grinderId: 'g-niche', grinderModel: 'Niche Zero', grinderSetting: '14.5', grinderBurrs: null } },
        ]),
      );
    });

    it("checks a setting the coach names against a preset grinder's list, inside the model run", async () => {
      await startLinked('g-encore', ENCORE, '5');
      await throughShot();
      scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: '4.5' }, 't-off-list')]);
      scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: '4' })]);
      await engine.answerOptions('t-ask', [OTHER_OPTION], 'Muddy');
      const refused = lastUserTurn(requests)[0] as { tool_use_id: string; is_error?: boolean; content: string };
      expect(refused).toMatchObject({ tool_use_id: 't-off-list', is_error: true });
      expect(refused.content).toContain('grind.setting "4.5" is not one of your grinder\'s settings.');
      expect(allParts().find((p) => p.kind === 'diff')).toMatchObject({
        manualSteps: ['Set the grinder to 4 before the next shot (Decaid lists 12 settings for your Baratza Encore ESP).'],
      });
    });

    it('reads the grinder again after every refresh, and writes a changed one with its id', async () => {
      await startLinked('g-niche', NICHE, '15');
      await engine.refresh(); // nothing changed: read again, nothing written
      await grinderSettled();
      expect(callsOf('getGrinder').map((c) => c.args)).toEqual([['g-niche'], ['g-niche']]);
      expect(callsOf('updateWorkflow')).toEqual([]);

      // Another grinder with the same name and setting: only the id changed.
      await saveInSettings('g-niche-2', NICHE, '15');
      expect(callsOf('getGrinder').at(-1)!.args).toEqual(['g-niche-2']);
      expect(callsOf('updateWorkflow').map((c) => c.args[0])).toEqual([
        { context: { grinderId: 'g-niche-2', grinderModel: 'Niche Zero', grinderSetting: '15', grinderBurrs: null } },
      ]);

      await saveInSettings('g-encore', ENCORE, '5');
      expect(callsOf('updateWorkflow').at(-1)!.args[0]).toEqual({
        context: { grinderId: 'g-encore', grinderModel: 'Baratza Encore ESP', grinderSetting: '5', grinderBurrs: null },
      });
      await throughTemplateCards();
      expect(intakeGrinder()).toEqual({
        name: 'Baratza Encore ESP',
        setting: '5',
        finer: 'lower',
        settingType: 'preset',
        step: null,
        values: ENCORE.values,
        linked: true,
      });
    });

    it('keeps the steps it has when a read fails, and asks again on the next refresh', async () => {
      await startLinked('g-niche', NICHE, '15');
      machine.failGrinderReads = 1;
      await engine.refresh();
      await grinderSettled();
      expect(engine.getState().error).toBeNull();
      await throughTemplateCards();
      expect(intakeGrinder()).toEqual(nicheOn('15'));
    });

    it("never uses another grinder's steps: a failed read for a new grinder leaves none until a read works", async () => {
      await startLinked('g-niche', NICHE, '15');
      machine.failGrinderReads = 1;
      await saveInSettings('g-encore', ENCORE, '5');
      expect(engine.getState().error).toBeNull();
      await throughShot();
      expect(intakeGrinder()).toEqual({ name: 'Baratza Encore ESP', setting: '5', finer: 'lower', settingType: null, step: null, values: null, linked: true });

      await engine.refresh();
      await grinderSettled();
      scripts.push(() => [text('Again?'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(shotEvents()).toHaveLength(2));
      expect(shotEvents()[1]!.grinder).toEqual({
        name: 'Baratza Encore ESP',
        setting: '5',
        finer: 'lower',
        settingType: 'preset',
        step: null,
        values: ENCORE.values,
        linked: true,
      });
    });

    it('starts even when the grinder cannot be read, and a grinder Decaid no longer has gives no steps', async () => {
      engine.dispose();
      engine = build();
      machine.failGrinderReads = 1;
      await storage.settings.update({ grinderId: 'g-niche', grinderName: 'Niche Zero', grinderSetting: '15' });
      await engine.start();
      await grinderSettled();
      expect(engine.getState()).toMatchObject({ ready: true, error: null });

      await saveInSettings('g-gone', null, '7', 'Old grinder');
      expect(callsOf('getGrinder').at(-1)!.args).toEqual(['g-gone']);
      await throughTemplateCards();
      // Still linked, so the coach gives directions only.
      expect(intakeGrinder()).toEqual({ name: 'Old grinder', setting: '7', finer: 'lower', settingType: null, step: null, values: null, linked: true });
    });

    it('reads nothing when no grinder is linked, and forgets the steps when it is unlinked', async () => {
      expect(callsOf('getGrinder')).toEqual([]);
      await startLinked('g-niche', NICHE, '15');
      await saveInSettings(null, null, '15', 'Niche Zero');
      expect(callsOf('getGrinder')).toHaveLength(1);
      expect(callsOf('updateWorkflow').at(-1)!.args[0]).toEqual({ context: { grinderId: null, grinderModel: 'Niche Zero', grinderSetting: '15', grinderBurrs: null } });
      await throughShot();
      expect(intakeGrinder()).toEqual({ name: 'Niche Zero', setting: '15', finer: 'lower', settingType: null, step: null, values: null, linked: false });

      // Without Decaid's steps a relative move stays as the coach gave it.
      scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: null })]);
      await engine.answerOptions('t-ask', [OTHER_OPTION], 'Muddy');
      expect(lastProposalContext?.grinder).toBeNull();
      scripts.push(() => [text('Make that change, then pull another shot.')]);
      await engine.confirmChange('t-grind');
      expect((await storage.settings.get()).grinderSetting).toBe('15');
    });

    it('works a relative move out again at Confirm when a reload brought the card back before the grinder was read', async () => {
      await startLinked('g-niche', NICHE, '15');
      await throughShot();
      scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: null })]);
      await engine.answerOptions('t-ask', [OTHER_OPTION], 'Muddy');
      expect(allParts().find((p) => p.kind === 'diff')).toMatchObject({ manualSteps: [expect.stringContaining('Set the grinder to 14.5')] });

      // A page load: the card comes back from storage while the grinder is still being read.
      engine.dispose();
      engine = build();
      machine.grinders.set('g-niche', NICHE);
      machine.holdGrinderReads = true;
      await engine.start();
      expect(engine.getState().phase).toBe('awaiting_confirmation');
      releaseGrinderReads();
      await grinderSettled();

      scripts.push(() => [text('Make that change, then pull another shot.')]);
      await engine.confirmChange('t-grind');
      expect((await storage.settings.get()).grinderSetting).toBe('14.5');
      expect(callsOf('updateWorkflow').at(-1)!.args[0]).toEqual({
        context: { grinderId: 'g-niche', grinderModel: 'Niche Zero', grinderSetting: '14.5', grinderBurrs: null },
      });
    });

    it('reads the grinder again with every shot: one Decaid no longer lists gets directions only, no old step', async () => {
      await startLinked('g-niche', NICHE, '15');
      await throughTemplatePick();
      expect(callsOf('getGrinder')).toHaveLength(1);
      // Deleted from Decaid's grinder library while CafAI runs.
      machine.grinders.delete('g-niche');
      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'started', shotId: 'shot-1' });
      telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
      await grinderSettled();
      expect(callsOf('getGrinder').length).toBeGreaterThan(1);
      // The shot event already says so: still linked, no steps.
      expect(shotEvents().map((e) => e.grinder)).toEqual([
        { name: 'Niche Zero', setting: '15', finer: 'lower', settingType: null, step: null, values: null, linked: true },
      ]);

      scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: null })]);
      await engine.answerOptions('t-ask', [OTHER_OPTION], 'Muddy');
      expect(lastProposalContext?.grinder).toBeNull();
      const card = allParts().find((p) => p.kind === 'diff');
      expect(card).toMatchObject({
        lines: ['Grind 1 step finer (now 15)'],
        manualSteps: ["Turn the grinder 1 step finer before the next shot. CafAI doesn't know your grinder's step size, so note the new setting in Settings > Grinder."],
      });
      expect(JSON.stringify(card)).not.toContain('Decaid lists');
    });

    it('reads the grinder again when the page comes back into view, not while it is hidden', async () => {
      await startLinked('g-niche', NICHE, '15');
      view.hide();
      expect(callsOf('getGrinder')).toHaveLength(1);
      machine.grinders.set('g-niche', { ...NICHE, smallStep: 1 });
      view.show();
      await grinderSettled();
      expect(callsOf('getGrinder')).toHaveLength(2);
      await throughTemplateCards();
      expect(intakeGrinder()).toMatchObject({ step: 1 });
    });

    describe('which way is finer (D241)', () => {
      it('tells the coach a linked grinder goes finer at higher numbers, and works a move out that way', async () => {
        await storage.settings.update({ grinderFinerHigher: ['id:g-niche'] });
        await startLinked('g-niche', NICHE, '15');
        await throughShot();
        expect(intakeGrinder()).toEqual({ ...nicheOn('15'), finer: 'higher' });
        expect(shotEvents().map((e) => e.grinder)).toEqual([{ ...nicheOn('15'), finer: 'higher' }]);

        scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: null })]);
        await engine.answerOptions('t-ask', [OTHER_OPTION], 'Muddy');
        expect(lastProposalContext?.grinder).toEqual({ ...NICHE, finerIsHigher: true });
        expect(allParts().find((p) => p.kind === 'diff')).toMatchObject({
          lines: ['Grind 1 step finer: 15 -> 15.5'],
          manualSteps: ['Set the grinder to 15.5 before the next shot (Decaid lists 0.5 steps for your Niche Zero).'],
        });
        scripts.push(() => [text('Make that change, then pull another shot.')]);
        await engine.confirmChange('t-grind');
        expect((await storage.settings.get()).grinderSetting).toBe('15.5');
      });

      it("reads a linked preset grinder's list from its finest end, for the coach and the move", async () => {
        await storage.settings.update({ grinderFinerHigher: ['id:g-encore'] });
        await startLinked('g-encore', ENCORE, '5');
        await throughShot();
        expect(intakeGrinder()).toMatchObject({ finer: 'higher', values: ['12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1'] });
        scripts.push(() => [grindMove({ direction: 'finer', amount: 1, setting: null })]);
        await engine.answerOptions('t-ask', [OTHER_OPTION], 'Muddy');
        expect(allParts().find((p) => p.kind === 'diff')).toMatchObject({ lines: ['Grind 1 step finer: 5 -> 6'] });
      });

      it('tells the coach for a typed grinder too, by its name', async () => {
        await storage.settings.update({ grinderName: 'Niche  Zero', grinderSetting: '15', grinderFinerHigher: ['name:niche zero'] });
        await engine.refresh();
        await throughShot();
        expect(intakeGrinder()).toEqual({ name: 'Niche  Zero', setting: '15', finer: 'higher', settingType: null, step: null, values: null, linked: false });
        // Another grinder's answer is not this one's.
        await storage.settings.update({ grinderName: 'DF64' });
        await engine.refresh();
        await pullAnother('shot-2');
        expect(shotEvents().at(-1)!.grinder).toMatchObject({ name: 'DF64', finer: 'lower' });
      });

      it('takes an answer changed in Settings at the next refresh, with nothing written to Decaid', async () => {
        await startLinked('g-niche', NICHE, '15');
        await throughShot();
        expect(intakeGrinder()).toMatchObject({ finer: 'lower' });
        const writes = callsOf('updateWorkflow').length;
        await storage.settings.update({ grinderFinerHigher: ['id:g-niche'] });
        await engine.refresh();
        await grinderSettled();
        // Which way is finer is CafAI's, not the workflow's: Decaid has no field for it.
        expect(callsOf('updateWorkflow')).toHaveLength(writes);
        await pullAnother('shot-2');
        expect(shotEvents().at(-1)!.grinder).toEqual({ ...nicheOn('15'), finer: 'higher' });
      });
    });
  });

  // -------------------------------------------------------------------------
  // D125: the coach offers to add the barista's grinder to Decaid's library
  // -------------------------------------------------------------------------

  describe("the coach's grinder card (D125)", () => {
    const offer = (fields: Partial<OfferGrinder> = {}) =>
      toolUse('t-grinder', TOOL.offerGrinder, {
        model: 'Mazzer Philos',
        burrs: '64 mm flat',
        settingType: 'numeric',
        smallStep: 0.5,
        bigStep: null,
        values: null,
        ...fields,
      });
    const card = () => allParts().find((p): p is Extract<CoachUiPart, { kind: 'grinderOffer' }> => p.kind === 'grinderOffer');

    /** A grinder typed in Settings, a template picked, then the barista names the grinder and the coach offers it. */
    async function throughOffer(fields: Partial<OfferGrinder> = {}) {
      await storage.settings.update({ grinderName: 'Mazzer Philos', grinderSetting: '12' });
      await engine.refresh();
      await throughTemplatePick();
      scripts.push(() => [text("Decaid's grinder library does not have it yet."), offer(fields)]);
      await engine.sendText('My grinder is a Mazzer Philos with 64 mm flat burrs, in steps of 0.5.');
    }

    it('shows the card, and adds nothing before a tap', async () => {
      await throughOffer();
      expect(card()).toMatchObject({
        requestId: 't-grinder',
        status: 'pending',
        error: null,
        grinder: { model: 'Mazzer Philos', burrs: '64 mm flat', settingType: 'numeric', smallStep: 0.5 },
      });
      expect(callsOf('addGrinder')).toEqual([]);
      expect((await storage.settings.get()).grinderId ?? null).toBeNull();
      expect(engine.getState().phase).toBe('awaiting_shot');
    });

    it("Add puts it in Decaid's library, links it as Settings does, writes it to the workflow and gives the coach its dial", async () => {
      await throughOffer();
      scripts.push(() => [text('Added. Pull a shot.')]);
      await engine.addGrinder('t-grinder');
      expect(callsOf('addGrinder').map((c) => c.args[0])).toEqual([
        { model: 'Mazzer Philos', burrs: '64 mm flat', settingType: 'numeric', settingSmallStep: 0.5 },
      ]);
      expect(await storage.settings.get()).toMatchObject({ grinderId: 'g-added-1', grinderName: 'Mazzer Philos', grinderSetting: '12' });
      expect(callsOf('updateWorkflow').at(-1)!.args[0]).toEqual({
        context: { grinderId: 'g-added-1', grinderModel: 'Mazzer Philos', grinderSetting: '12', grinderBurrs: null },
      });
      expect(card()).toMatchObject({ status: 'added', error: null, linkedName: 'Mazzer Philos (64 mm flat)' });
      expect(parsed(lastUserTurn(requests)[0])).toEqual({
        added: true,
        alreadyInDecaid: false,
        grinder: { name: 'Mazzer Philos', setting: '12', finer: 'lower', settingType: 'numeric', step: 0.5, values: null, linked: true },
      });
      expect(engine.getState()).toMatchObject({ busy: false, phase: 'awaiting_shot' });
    });

    it('links the grinder Decaid already has instead of adding it twice, and says so', async () => {
      machine.library.push({ id: 'g-niche', model: 'Niche Zero', burrs: '63 mm conical' });
      machine.grinders.set('g-niche', NICHE);
      await throughOffer({ model: 'niche zero', burrs: null, settingType: null, smallStep: null });
      scripts.push(() => [text('Linked.')]);
      await engine.addGrinder('t-grinder');
      expect(machine.library).toHaveLength(1);
      expect(card()).toMatchObject({ status: 'existing', linkedName: 'Niche Zero (63 mm conical)' });
      expect(await storage.settings.get()).toMatchObject({ grinderId: 'g-niche', grinderName: 'Niche Zero' });
      expect(parsed(lastUserTurn(requests)[0])).toMatchObject({ added: true, alreadyInDecaid: true, grinder: { name: 'Niche Zero', step: 0.5, linked: true } });
    });

    it('a failed Add says why and keeps the card open while the coach waits; a second tap adds it', async () => {
      await throughOffer();
      const asked = requests.length;
      machine.failGrinderAdds = 1;
      await engine.addGrinder('t-grinder');
      expect(card()).toMatchObject({ status: 'pending', error: 'Decaid is not reachable.' });
      expect(requests).toHaveLength(asked);
      expect((await storage.settings.get()).grinderId ?? null).toBeNull();
      expect(engine.getState().busy).toBe(false);

      scripts.push(() => [text('Added.')]);
      await engine.addGrinder('t-grinder');
      expect(card()).toMatchObject({ status: 'added', error: null });
      expect(callsOf('addGrinder')).toHaveLength(2);
    });

    it('on a Decaid without the grinder library, the card says so instead of "Route not found"', async () => {
      await throughOffer();
      machine.noGrinderLibrary = true;
      await engine.addGrinder('t-grinder');
      expect(card()).toMatchObject({ status: 'pending', error: 'This Decaid has no grinder library to add to. Update Decaid, then try again.' });
    });

    it('Not now adds nothing and tells the coach; the card then answers nothing', async () => {
      await throughOffer();
      scripts.push(() => [text('No problem.')]);
      await engine.declineGrinder('t-grinder');
      expect(card()).toMatchObject({ status: 'declined' });
      expect(parsed(lastUserTurn(requests)[0])).toEqual({ added: false, reason: 'The user chose not to add it.' });
      await engine.addGrinder('t-grinder');
      expect(callsOf('addGrinder')).toEqual([]);
    });

    it('typing instead sets the card aside, and nothing is added', async () => {
      await throughOffer();
      scripts.push(() => [text('Sure.')]);
      await engine.sendText('Actually, never mind.');
      expect(card()).toMatchObject({ status: 'expired', setAsideReason: 'typed' });
      expect(parsed(lastUserTurn(requests)[0])).toEqual({ answered: false, note: 'The user typed a message instead.' });
      await engine.addGrinder('t-grinder');
      expect(callsOf('addGrinder')).toEqual([]);
    });

    it('still answers after a reload', async () => {
      await throughOffer();
      engine.dispose();
      engine = build();
      await engine.start();
      expect(card()).toMatchObject({ status: 'pending' });
      scripts.push(() => [text('Added.')]);
      await engine.addGrinder('t-grinder');
      expect(card()).toMatchObject({ status: 'added' });
    });

    it('a grinder other than the one the setting was for starts with no setting: the coach never moves from its number', async () => {
      // Settings had 12 on a Mazzer Philos; the barista now names a Comandante.
      await throughOffer({ model: 'Comandante C40', burrs: null, settingType: null, smallStep: null });
      scripts.push(() => [text('Added.')]);
      await engine.addGrinder('t-grinder');
      expect(await storage.settings.get()).toMatchObject({ grinderId: 'g-added-1', grinderName: 'Comandante C40', grinderSetting: null });
      expect(callsOf('updateWorkflow').at(-1)!.args[0]).toEqual({
        context: { grinderId: 'g-added-1', grinderModel: 'Comandante C40', grinderSetting: null, grinderBurrs: null },
      });
      expect(parsed(lastUserTurn(requests)[0])).toMatchObject({ added: true, grinder: { name: 'Comandante C40', setting: null } });
    });

    it('keeps which way is finer, said for the typed grinder, once Add links it, and the coach hears it (D241)', async () => {
      await storage.settings.update({ grinderFinerHigher: ['name:mazzer philos'] });
      await throughOffer();
      scripts.push(() => [text('Added. Pull a shot.')]);
      await engine.addGrinder('t-grinder');
      // Kept under its name too, so typing it again finds the answer.
      expect((await storage.settings.get()).grinderFinerHigher).toEqual(['name:mazzer philos', 'id:g-added-1']);
      expect(parsed(lastUserTurn(requests)[0])).toMatchObject({ added: true, grinder: { name: 'Mazzer Philos', finer: 'higher', linked: true } });
    });

    it('reads a typed name with its spaces joined, as Finer is does, when Add links the same grinder', async () => {
      await throughOffer();
      await storage.settings.update({ grinderName: ' mazzer   Philos ', grinderFinerHigher: ['name:mazzer philos'] });
      await engine.refresh();
      scripts.push(() => [text('Added.')]);
      await engine.addGrinder('t-grinder');
      expect(await storage.settings.get()).toMatchObject({ grinderId: 'g-added-1', grinderSetting: '12' });
      expect((await storage.settings.get()).grinderFinerHigher).toEqual(['name:mazzer philos', 'id:g-added-1']);
    });

    it("never gives a typed grinder's answer to another grinder Add links", async () => {
      await storage.settings.update({ grinderFinerHigher: ['name:mazzer philos'] });
      await throughOffer({ model: 'Comandante C40', burrs: null, settingType: null, smallStep: null });
      scripts.push(() => [text('Added.')]);
      await engine.addGrinder('t-grinder');
      expect((await storage.settings.get()).grinderFinerHigher).toEqual(['name:mazzer philos']);
      expect(parsed(lastUserTurn(requests)[0])).toMatchObject({ grinder: { name: 'Comandante C40', finer: 'lower' } });
    });

    describe('offered beside another card (it comes alone)', () => {
      const crowdedResult = () =>
        lastUserTurn(requests).find((block) => block.type === 'tool_result' && block.tool_use_id === 't-grinder');

      async function throughCrowdedIntake() {
        await engine.newBag();
        scripts.push(() => [text('Here is where I would start.'), saveBag, proposeTemplates, offer()]);
        await engine.sendText('Kiambu AA, light, washed. I grind on a Mazzer Philos.');
      }

      it('shows only the other card, and the coach hears to offer the grinder on its own once that card is answered', async () => {
        await throughCrowdedIntake();
        expect(card()).toBeUndefined();
        expect(engine.getState().phase).toBe('choosing_template');
        scripts.push(() => [text('Loaded. Pull a shot.')]);
        await engine.pickTemplate('t-tpl', 'd-flow');
        expect(machine.loaded.title).toContain('v1');
        expect(crowdedResult()).toMatchObject({ is_error: true });
        expect((crowdedResult() as { content: string }).content).toContain('call offer_grinder again, on its own');
        expect(callsOf('addGrinder')).toEqual([]);
      });

      it('the same after a reload', async () => {
        await throughCrowdedIntake();
        engine.dispose();
        engine = build();
        await engine.start();
        expect(card()).toBeUndefined();
        scripts.push(() => [text('Loaded. Pull a shot.')]);
        await engine.pickTemplate('t-tpl', 'd-flow');
        expect(crowdedResult()).toMatchObject({ is_error: true });
      });

      it('two offers in one reply: the first shows, the second is answered with an error', async () => {
        await throughTemplatePick();
        scripts.push(() => [offer(), toolUse('t-grinder-2', TOOL.offerGrinder, { model: 'Niche Zero', burrs: null, settingType: null, smallStep: null, bigStep: null, values: null })]);
        await engine.sendText('I have a Mazzer Philos and a Niche Zero.');
        expect(allParts().filter((p) => p.kind === 'grinderOffer').map((p) => (p.kind === 'grinderOffer' ? p.requestId : null))).toEqual(['t-grinder']);
        scripts.push(() => [text('Not now, then.')]);
        await engine.declineGrinder('t-grinder');
        expect(lastUserTurn(requests).find((b) => b.type === 'tool_result' && b.tool_use_id === 't-grinder-2')).toMatchObject({
          is_error: true,
          content: 'Offer one grinder at a time.',
        });
      });
    });
  });

  // -------------------------------------------------------------------------
  // D66, D52: another profile loaded behind CafAI's back
  // -------------------------------------------------------------------------

  describe("watching the machine's profile (D66, D52)", () => {
    const otherProfile = (title: string, targetWeight = 99): ProfileJson => ({ ...baseProfile, title, target_weight: targetWeight });
    const workflowReads = () => callsOf('getWorkflow').length;
    const pouring = {
      event: 'state',
      timestamp: '2026-10-03T08:00:00.000000',
      shotId: 'shot-live',
      state: 'pouring',
      machineState: null,
      machineSubstate: null,
      profileFrame: null,
      scaleConnected: true,
      scaleLost: false,
      machineHasAutonomousSAW: false,
      decision: null,
    } as const;

    it('looks every 30 s and puts another profile on the banner with Retry', async () => {
      await throughTemplatePick();
      expect(checks.delays()).toEqual([30_000]);
      const beat = engine.getState().machineTick ?? -1;
      machine.loaded = otherProfile('Default');
      checks.fire();
      expect(engine.getState().machineTick).toBe(beat + 1);
      await vi.waitFor(() =>
        expect(engine.getState().error).toBe('The machine is running "Default", not Kiambu AA v1. Tap Retry to load it.'),
      );
      expect(checks.delays()).toEqual([30_000]);
      await engine.retry();
      expect(machine.loaded.title).toBe('Kiambu AA v1');
      expect(engine.getState().error).toBeNull();
    });

    it('never changes the machine itself (D42), and says nothing while the version is on it', async () => {
      await throughTemplatePick();
      const activations = callsOf('activateProfile').length;
      const reads = workflowReads();
      checks.fire();
      await drain();
      expect(workflowReads()).toBe(reads + 1);
      expect(engine.getState().error).toBeNull();
      machine.loaded = otherProfile('Default');
      checks.fire();
      await vi.waitFor(() => expect(engine.getState().error).toMatch(/"Default"/));
      expect(callsOf('activateProfile')).toHaveLength(activations);
      expect(callsOf('loadProfileOnMachine')).toHaveLength(1);
    });

    it('does not bring a dismissed mismatch back on every beat, but raises another profile (D52)', async () => {
      await throughTemplatePick();
      machine.loaded = otherProfile('Default');
      checks.fire();
      await vi.waitFor(() => expect(engine.getState().error).toMatch(/"Default"/));
      engine.dismissError();
      for (let i = 0; i < 3; i++) {
        checks.fire();
        await drain();
      }
      expect(engine.getState().error).toBeNull();

      machine.loaded = otherProfile('Picked in another skin', 98);
      checks.fire();
      await vi.waitFor(() =>
        expect(engine.getState().error).toBe('The machine is running "Picked in another skin", not Kiambu AA v1. Tap Retry to load it.'),
      );
    });

    it('raises the same profile again once the version was back on the machine in between', async () => {
      await throughTemplatePick();
      const v1 = machine.loaded;
      machine.loaded = otherProfile('Default');
      checks.fire();
      await vi.waitFor(() => expect(engine.getState().error).toMatch(/"Default"/));
      engine.dismissError();
      machine.loaded = v1; // loaded again in Decaid
      checks.fire();
      await drain();
      expect(engine.getState().error).toBeNull();
      machine.loaded = otherProfile('Default');
      checks.fire();
      await vi.waitFor(() => expect(engine.getState().error).toMatch(/"Default"/));
    });

    it('does not look while a shot runs or a version loads, but keeps the beat, and looks once right after the load', async () => {
      await throughProposal();
      machine.loaded = otherProfile('Default');
      telemetry.setState({ shotState: pouring });
      const reads = workflowReads();
      const beat = engine.getState().machineTick ?? -1;
      checks.fire();
      await drain();
      expect(workflowReads()).toBe(reads);
      expect(engine.getState().machineTick).toBe(beat + 1);
      telemetry.setState({ shotState: null });

      // A confirmed change on its way to the machine: two beats meanwhile, one look after it.
      machine.barrier = 'hold';
      scripts.push(() => [text('Done.')]);
      const confirming = engine.confirmChange('t-adj');
      await vi.waitFor(() => expect(machine.held).not.toBeNull());
      machine.loaded = otherProfile('Default');
      const during = workflowReads();
      checks.fire();
      checks.fire();
      expect(engine.getState().machineTick).toBe(beat + 3);
      await Promise.resolve();
      expect(workflowReads()).toBe(during);
      machine.loaded = callsOf('activateProfile').at(-1)!.args[0] as ProfileJson;
      machine.held!.resolve('loaded');
      await confirming;
      await drain();
      expect(workflowReads()).toBe(during + 1);
      expect(engine.getState().error).toBeNull();
    });

    it('looks right after the reply when the beat came while the coach was replying, not at the next beat (D70)', async () => {
      await throughTemplateCards();
      let during = -1;
      scripts.push(() => {
        // Another skin loads a profile while the reply arrives, and the beat comes then (twice, even).
        machine.loaded = otherProfile('Default');
        during = workflowReads();
        checks.fire();
        checks.fire();
        return [text('Loaded. Pull a shot.')];
      });
      await engine.pickTemplate('t-tpl', 'd-flow');
      await drain();
      expect(workflowReads()).toBe(during + 1);
      expect(engine.getState().error).toBe('The machine is running "Default", not Kiambu AA v1. Tap Retry to load it.');
      // Once per profile still (D52): the next beat does not raise it again.
      engine.dismissError();
      checks.fire();
      await drain();
      expect(engine.getState().error).toBeNull();
    });

    it('a look that waited for the reply does not look while a shot is running by then', async () => {
      await throughTemplateCards();
      let during = -1;
      scripts.push(() => {
        // The beat comes while the coach replies, and a shot starts before the reply ends.
        machine.loaded = otherProfile('Default');
        during = workflowReads();
        checks.fire();
        telemetry.setState({ shotState: pouring });
        return [text('Loaded. Pull a shot.')];
      });
      await engine.pickTemplate('t-tpl', 'd-flow');
      await drain();
      expect(workflowReads()).toBe(during);
      expect(engine.getState().error).toBeNull();
    });

    it('looks when the page comes back into view, and not while it is hidden', async () => {
      await throughTemplatePick();
      machine.loaded = otherProfile('Default');
      view.hide();
      const beat = engine.getState().machineTick ?? -1;
      const reads = workflowReads();
      checks.fire();
      await drain();
      expect(engine.getState().machineTick).toBe(beat);
      expect(workflowReads()).toBe(reads);
      view.show();
      expect(engine.getState().machineTick).toBe(beat + 1);
      await vi.waitFor(() => expect(engine.getState().error).toMatch(/"Default"/));
    });

    it('names a same-named profile as another bag’s or version’s, not the same title twice (D41)', async () => {
      await throughTemplatePick();
      // Another bag's "Kiambu AA v1": the same profile, tagged with that bag's version.
      machine.context = { ...machine.context, extras: { cafai: { versionId: 'ver-other', bagId: 'bag-other' } } };
      checks.fire();
      await vi.waitFor(() =>
        expect(engine.getState().error).toBe(
          'The machine is running a different "Kiambu AA v1" (another bag or version). Tap Retry to load this bag\'s version.',
        ),
      );
      engine.dismissError();
      expect(await shotIsCredited('shot-twin')).toBe(false);
      expect(notices().at(-1)).toMatchObject({
        tone: 'warning',
        text: 'That shot ran a different "Kiambu AA v1" (another bag or version), so it is not part of this dial-in.',
      });
      // The banner after the shot; the next beat does not stack the same mismatch on it.
      expect(engine.getState().error).toBe('The machine is not running Kiambu AA v1. Tap Retry to load it.');
      engine.dismissError();
      checks.fire();
      await drain();
      expect(engine.getState().error).toBeNull();
    });

    it('stops looking when disposed', async () => {
      await throughTemplatePick();
      expect(checks.delays()).toEqual([30_000]);
      expect(view.listeners()).toBe(1);
      engine.dispose();
      expect(checks.delays()).toEqual([]);
      expect(view.listeners()).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  // D55: the active version's load state, for the Profile line
  // -------------------------------------------------------------------------

  describe("the active version's load state (D55)", () => {
    it('is loading while Decaid uploads the version, then loaded', async () => {
      expect(engine.getState().activeLoad).toBeNull();
      await throughTemplateCards();
      machine.barrier = 'hold';
      scripts.push(() => [text('Loaded.')]);
      const picking = engine.pickTemplate('t-tpl', 'd-flow');
      await vi.waitFor(() => expect(machine.held).not.toBeNull());
      expect(engine.getState().activeLoad).toBe('loading');
      machine.held!.resolve('loaded');
      await picking;
      expect(engine.getState().activeLoad).toBe('loaded');
    });

    it('is failed after a failed barrier or a refusal Decaid reported, until a load works', async () => {
      machine.barrier = busyError();
      await throughTemplatePick();
      expect(engine.getState().activeLoad).toBe('failed');
      machine.barrier = 'loaded';
      await engine.retry();
      expect(engine.getState().activeLoad).toBe('loaded');

      telemetry.setState({
        connectionError: {
          kind: 'profileUploadFailed',
          severity: 'error',
          timestamp: '2026-10-03T08:05:00.000000',
          deviceId: 'de1',
          deviceName: 'DE1',
          message: 'Could not upload the profile to the machine.',
          suggestion: null,
          details: null,
        },
      });
      await vi.waitFor(() => expect(engine.getState().activeLoad).toBe('failed'));
    });

    it('is waiting with no machine, and assumed on an older Decaid', async () => {
      telemetry.setState({ machineConnected: false });
      await throughTemplatePick();
      expect(engine.getState().activeLoad).toBe('waiting');

      machine.barrier = 'unsupported';
      telemetry.setState({ machineConnected: true });
      await drain();
      expect(engine.getState().activeLoad).toBe('assumed');
      await anotherBag('Sumatra', 'londonium');
      expect(engine.getState().activeLoad).toBe('assumed');
    });

    it('is unknown after a reload, until CafAI loads a version', async () => {
      await throughTemplatePick();
      const v1 = machine.loaded;
      engine.dispose();
      engine = build();
      machine.loaded = v1;
      await engine.start();
      expect(engine.getState().activeVersion?.title).toBe('Kiambu AA v1');
      expect(engine.getState().activeLoad).toBeNull();
      expect(engine.getState().machineTick).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  // Going back to an earlier version, through the change card (D-QAU-2)
  // -------------------------------------------------------------------------

  describe('going back to an earlier version (D-QAU-2)', () => {
    const askTasteAgain = (id: string) =>
      toolUse(id, TOOL.askUser, { question: 'How did it taste?', options: ['Sour', 'Bitter', 'other'], multiSelect: false });
    /** Brew temperature to `value` °C: a new version on Confirm. */
    const tempTo = (id: string, value: number) => toolUse(id, TOOL.proposeAdjustment, { ...(proposeTemp as { input: object }).input, value });
    /** Version `n` of this bag back on the machine, as a new version on Confirm. */
    const backTo = (id: string, n: number) =>
      toolUse(id, TOOL.proposeAdjustment, {
        variable: 'version',
        lever: null,
        value: n,
        grind: null,
        summary: `Go back to v${n}`,
        rationale: `You asked for v${n} again.`,
        expectedEffect: `The machine runs the recipe of v${n} again.`,
        tips: [],
      });

    /** A shot on the active version a minute after the last one; the coach asks how it tasted. */
    async function pullShot(shotId: string, askId: string) {
      nowMs += 60_000;
      scripts.push(() => [text('Got it.'), askTasteAgain(askId)]);
      telemetry.emitShot({ type: 'finished', shotId, stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    }

    /** Shot 1 on v1, answered; v2 (88 -> 89 °C) confirmed on its iteration. */
    async function throughV2() {
      await throughProposal();
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      expect(engine.getState().activeVersion?.version).toBe(2);
    }

    const versionStatuses = () => engine.getState().versions.map((v) => `${v.version}:${v.status}`);
    const diffCard = (id: string) => allParts().find((p): p is Extract<CoachUiPart, { kind: 'diff' }> => p.kind === 'diff' && p.requestId === id);
    const activations = () => apiCalls.filter((c) => c.method === 'activateProfile');
    const lastProfile = () => activations().at(-1)!.args[0] as ProfileJson;

    it('offers v1 on a change card when asked, and loads nothing before Confirm', async () => {
      await throughV2();
      const before = activations().length;
      scripts.push(() => [text('Here is v1 again.'), backTo('t-back', 1)]);
      await engine.sendText('Can we go back to v1?');
      expect(engine.getState().phase).toBe('awaiting_confirmation');
      expect(diffCard('t-back')).toMatchObject({
        status: 'pending',
        summary: 'Go back to v1',
        versionLabel: 'Kiambu AA v3',
        lines: ['The recipe of Kiambu AA v1', 'Step 1 (Pouring) temperature: 89.0 °C -> 88.0 °C'],
        manualSteps: [],
      });
      expect(activations()).toHaveLength(before);
      expect(engine.getState().activeVersion?.version).toBe(2);
    });

    it('brings v1 back as v3 on Confirm, then goes forward to v2 the same way', async () => {
      await throughV2();
      scripts.push(() => [backTo('t-back', 1)]);
      await engine.sendText('Go back to v1, please.');
      scripts.push(() => [text('Done. v3 is on the machine.')]);
      await engine.confirmChange('t-back');

      let state = engine.getState();
      expect(state.activeVersion).toMatchObject({
        version: 3,
        title: 'Kiambu AA v3',
        status: 'active',
        change: { variable: 'version', lever: null, from: 2, to: 1, summary: 'Go back to v1' },
      });
      expect(state.activeVersion?.parentVersionId).toBe(state.versions[1]!.id);
      // v1's recipe, under v3's title; History keeps every version as it was.
      expect(lastProfile().steps[0]!.temperature).toBe(88);
      expect(lastProfile().title).toBe('Kiambu AA v3');
      expect(versionStatuses()).toEqual(['1:superseded', '2:superseded', '3:active']);
      expect(diffCard('t-back')).toMatchObject({ status: 'applied' });
      expect(parsed(lastUserTurn(requests)[0])).toEqual({
        applied: true,
        variable: 'version',
        version: 3,
        title: 'Kiambu AA v3',
        onMachine: true,
        loadError: null,
      });
      expect(notices().at(-1)).toMatchObject({ text: 'Loaded Kiambu AA v3 on the machine.' });

      // The version brought back can be left again: v2's recipe as v4.
      scripts.push(() => [backTo('t-fwd', 2)]);
      await engine.sendText('Actually, back to v2.');
      expect(diffCard('t-fwd')).toMatchObject({ versionLabel: 'Kiambu AA v4', lines: ['The recipe of Kiambu AA v2', 'Step 1 (Pouring) temperature: 88.0 °C -> 89.0 °C'] });
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-fwd');
      state = engine.getState();
      expect(state.activeVersion).toMatchObject({ version: 4, change: { variable: 'version', from: 3, to: 2 } });
      expect(lastProfile().steps[0]!.temperature).toBe(89);
      expect(versionStatuses()).toEqual(['1:superseded', '2:superseded', '3:superseded', '4:active']);

      // A lever change goes on from the version brought back.
      await pullShot('shot-2', 't-ask-2');
      scripts.push(() => [tempTo('t-adj-2', 90)]);
      await engine.answerOptions('t-ask-2', ['Sour'], null);
      expect(diffCard('t-adj-2')).toMatchObject({ versionLabel: 'Kiambu AA v5', lines: ['Brew temperature: 89 °C -> 90 °C'] });
    });

    it('Not now on it keeps the version on the machine', async () => {
      await throughV2();
      scripts.push(() => [backTo('t-back', 1)]);
      await engine.sendText('Go back to v1.');
      scripts.push(() => [text('Staying on v2.')]);
      await engine.declineChange('t-back');
      expect(engine.getState().activeVersion?.version).toBe(2);
      expect(versionStatuses()).toEqual(['1:superseded', '2:active']);
      expect(parsed(lastUserTurn(requests)[0])).toEqual({ applied: false, reason: 'The user declined.' });
    });

    it('sends the coach back an error for the version on the machine, or one the bag does not have', async () => {
      await throughV2();
      scripts.push(() => [backTo('t-same', 2)]);
      scripts.push(() => [backTo('t-none', 7)]);
      scripts.push(() => [text('You are on v2 already.')]);
      await engine.sendText('Back to v2?');
      const errors = requests.slice(-2).map((turn) => turn[turn.length - 1]!.content[0] as { tool_use_id: string; is_error?: boolean; content: string });
      expect(errors.map((e) => [e.tool_use_id, e.is_error])).toEqual([
        ['t-same', true],
        ['t-none', true],
      ]);
      expect(errors[0]!.content).toContain('v2 is already on the machine');
      expect(errors[1]!.content).toContain('this bag has no v7. This bag has v1 and v2.');
      expect(allParts().some((p) => p.kind === 'diff' && (p.requestId === 't-same' || p.requestId === 't-none'))).toBe(false);
    });

    it('shows a declined change again when the coach proposes it again on request', async () => {
      await throughProposal();
      scripts.push(() => [text('OK, we keep v1.')]);
      await engine.declineChange('t-adj');
      expect(diffCard('t-adj')).toMatchObject({ status: 'declined' });

      scripts.push(() => [text('Sure, here it is again.'), tempTo('t-adj-again', 89)]);
      await engine.sendText('Go ahead with it after all.');
      expect(diffCard('t-adj-again')).toMatchObject({ status: 'pending', versionLabel: 'Kiambu AA v2' });
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj-again');
      expect(engine.getState().activeVersion).toMatchObject({ version: 2, change: { lever: 'temp', from: 88, to: 89 } });
      expect(diffCard('t-adj')).toMatchObject({ status: 'declined' });
    });
  });

  // -------------------------------------------------------------------------
  // What the cards say, and which answer is the shot's taste
  // -------------------------------------------------------------------------

  describe('cards and the taste', () => {
    const askPuck = (id: string) =>
      toolUse(id, TOOL.askUser, {
        question: 'What does the puck look like?',
        options: ['Pinholes', 'Wet patches', 'Looks even'],
        multiSelect: true,
      });
    const askTasteAs = (id: string) =>
      toolUse(id, TOOL.askUser, { question: 'How did it taste?', options: ['Sour', 'Bitter', 'other'], multiSelect: false });
    const keepRecipe = toolUse('t-keep', TOOL.proposeAdjustment, {
      variable: 'none',
      lever: null,
      value: null,
      grind: null,
      summary: 'Keep this recipe',
      rationale: 'Balanced and sweet at 30 s.',
      expectedEffect: 'The same cup again.',
      tips: [],
    });
    const optionCards = () => allParts().filter((p): p is Extract<CoachUiPart, { kind: 'options' }> => p.kind === 'options');
    const diffCards = () => allParts().filter((p): p is Extract<CoachUiPart, { kind: 'diff' }> => p.kind === 'diff');
    const card = (requestId: string) => allParts().find((p) => 'requestId' in p && p.requestId === requestId);
    const feedback = async () => (await storage.iterations.listAll())[0]!.feedback;
    const userBubbles = () =>
      engine
        .getState()
        .messages.filter((m) => m.role === 'user')
        .flatMap((m) => m.parts.map((p) => (p.kind === 'text' ? p.text : '')));

    /** Shot 1 on v1; the coach answers it with `ask`. */
    async function throughShotAsking(ask: ContentBlock) {
      await throughTemplatePick();
      scripts.push(() => [text('Got it.'), ask]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    }

    it('marks a proposal to keep the recipe as a keep card, and no other change', async () => {
      await throughShot();
      scripts.push(() => [text('That is the cup. Keep it.'), keepRecipe]);
      await engine.answerOptions('t-ask', ['Other'], 'Balanced and sweet');
      expect(diffCards()).toEqual([expect.objectContaining({ requestId: 't-keep', keep: true, versionLabel: null, lines: [], manualSteps: [] })]);

      scripts.push(() => [text('Pull the next one the same way.')]);
      await engine.confirmChange('t-keep');
      expect(card('t-keep')).toMatchObject({ status: 'applied', keep: true });
      expect((await storage.iterations.listAll())[0]!.outcome).toBe('kept');

      // A change made by hand, or one that makes a version, is no keep card.
      await pullAnother('shot-2', 't-ask-2');
      scripts.push(() => [toolUse('t-adj-2', TOOL.proposeAdjustment, { ...(proposeTemp as { input: object }).input })]);
      await engine.answerOptions('t-ask-2', ['Sour'], null);
      expect(card('t-adj-2')).not.toHaveProperty('keep');
    });

    async function pullAnother(shotId: string, askId: string) {
      nowMs += 60_000;
      scripts.push(() => [text('Got it.'), askTasteAs(askId)]);
      telemetry.emitShot({ type: 'finished', shotId, stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(card(askId)).toBeDefined());
    }

    it('records that a card was set aside because the barista typed in the chat', async () => {
      await throughProposal();
      scripts.push(() => [text('Noted.')]);
      await engine.sendText('Can you explain the curve first?');
      expect(card('t-adj')).toMatchObject({ status: 'expired', setAsideReason: 'typed' });
    });

    it('records that a card was set aside because a new shot came in', async () => {
      await throughShot();
      await pullAnother('shot-2', 't-ask-2');
      expect(card('t-ask')).toMatchObject({ expired: true, setAsideReason: 'shot' });
      expect(card('t-ask-2')).not.toHaveProperty('expired');
      // The coach hears what it always heard.
      expect(parsed(lastUserTurn(requests)[0])).toEqual({ answered: false, note: 'A new shot was pulled instead.' });
    });

    it('records that a card was set aside for anything else: here another card of the same turn was answered', async () => {
      await throughShot();
      scripts.push(() => [text('Two things.'), askPuck('t-puck'), proposeTemp]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      expect(card('t-puck')).toMatchObject({ expired: true, setAsideReason: 'other' });
      expect(card('t-adj')).toMatchObject({ status: 'applied' });
      expect(card('t-adj')).not.toHaveProperty('setAsideReason');
    });

    it('marks the question about the taste, and not a question about the puck', async () => {
      await throughShot();
      scripts.push(() => [text('And the puck?'), askPuck('t-puck')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      expect(optionCards().map((p) => [p.requestId, p.taste])).toEqual([
        ['t-ask', true],
        ['t-puck', false],
      ]);
    });

    it('keeps the answer to another question out of the taste: no feedback, no notes line', async () => {
      await throughShotAsking(askPuck('t-puck'));
      scripts.push(() => [text('Pinholes mean channels.')]);
      await engine.answerOptions('t-puck', ['Pinholes', 'Wet patches'], null);
      await drain();
      expect(await feedback()).toBeNull();
      expect(callsOf('updateShot')).toEqual([]);
      // It stays in the chat and reaches the coach as before.
      expect(userBubbles().at(-1)).toBe('Pinholes, Wet patches');
      expect(parsed(lastUserTurn(requests)[0])).toEqual({ selected: ['Pinholes', 'Wet patches'], other: null });
    });

    it('keeps the taste answer when the coach asks a follow-up about something else', async () => {
      await throughShot();
      scripts.push(() => [text('And the puck?'), askPuck('t-puck')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await vi.waitFor(() => expect(callsOf('updateShot')).toHaveLength(1));
      scripts.push(() => [text('Pinholes mean channels.')]);
      await engine.answerOptions('t-puck', ['Pinholes'], 'near the edge');
      await drain();
      expect(await feedback()).toEqual({ question: 'How did it taste?', selected: ['Sour'], otherText: null });
      expect(callsOf('updateShot')).toHaveLength(1);
      expect(machine.annotations.get('shot-1')?.espressoNotes).toBe('Taste: Sour. Kiambu AA v1 (CafAI)');
    });

    it('still takes what was typed under Other on the taste question as the taste', async () => {
      await throughShot();
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Other'], 'Sweet but hollow');
      expect(await feedback()).toEqual({ question: 'How did it taste?', selected: ['Other'], otherText: 'Sweet but hollow' });
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')?.espressoNotes).toBe('Taste: Sweet but hollow. Kiambu AA v1 (CafAI)'));
    });

    it('keeps text typed while another question is open out of the taste', async () => {
      await throughShotAsking(askPuck('t-puck'));
      scripts.push(() => [text('Noted.')]);
      await engine.sendText('A few pinholes near the edge');
      await drain();
      expect(await feedback()).toBeNull();
      expect(callsOf('updateShot')).toEqual([]);
      expect(card('t-puck')).toMatchObject({ expired: true, setAsideReason: 'typed' });
    });

    describe('a question typed past the taste question (D275)', () => {
      const keptOpenNote =
        'The user typed a message instead, not the taste: answer it. The taste question stays open on their screen, so do not ask it again; their taste comes as [event:shot_tasted] when they give it.';
      const tastedEvent = (shotId: string, selected: string[], other: string | null) =>
        `[event:shot_tasted]\n${JSON.stringify({ shotId, selected, other })}`;

      /** Shot 1, then a question typed past its taste question, answered by the coach in words. */
      async function throughQuestion() {
        await throughShot();
        scripts.push(() => [text('The pressure dipped because the puck gave way early.')]);
        await engine.sendText('Why did the pressure dip at the start?');
      }

      it('keeps the card open, tells the coach so, and sends the question: nothing is the taste', async () => {
        await throughQuestion();
        const turn = lastUserTurn(requests);
        expect(parsed(turn[0])).toEqual({ answered: false, note: keptOpenNote });
        expect(turn[1]).toEqual({ type: 'text', text: 'Why did the pressure dip at the start?' });
        expect(card('t-ask')).toMatchObject({ keptOpen: true, answer: null });
        expect(card('t-ask')).not.toHaveProperty('expired');
        expect(await feedback()).toBeNull();
        expect(callsOf('updateShot')).toEqual([]);
        expect(userBubbles().at(-1)).toBe('Why did the pressure dip at the start?');
        // The chat still waits for the taste.
        expect(engine.getState().phase).toBe('awaiting_feedback');
      });

      it('takes a later tap on the card as the taste, sent as its own event in a turn of its own', async () => {
        await throughQuestion();
        scripts.push(() => [text('Thanks.')]);
        await engine.answerOptions('t-ask', ['Sour'], null);
        expect(card('t-ask')).toMatchObject({ keptOpen: true, answer: { selected: ['Sour'], otherText: null } });
        expect(userBubbles().at(-1)).toBe('Sour');
        expect(await feedback()).toEqual({ question: 'How did it taste?', selected: ['Sour'], otherText: null });
        await vi.waitFor(() => expect(machine.annotations.get('shot-1')?.espressoNotes).toBe('Taste: Sour. Kiambu AA v1 (CafAI)'));
        expect(lastUserTurn(requests)).toEqual([{ type: 'text', text: tastedEvent('shot-1', ['Sour'], null) }]);
        expect(engine.getState().phase).toBe('awaiting_shot');
      });

      it('takes a taste typed later as the taste too, and a second question as just a question', async () => {
        await throughQuestion();
        scripts.push(() => [text('A longer bloom lets the puck wet through before the pressure comes.')]);
        await engine.sendText('And what would a longer bloom do');
        expect(lastUserTurn(requests)).toEqual([{ type: 'text', text: 'And what would a longer bloom do' }]);
        expect(card('t-ask')).toMatchObject({ keptOpen: true, answer: null });
        expect(await feedback()).toBeNull();

        scripts.push(() => [text('Thanks.')]);
        await engine.sendText('A bit sour, thin at the end');
        expect(card('t-ask')).toMatchObject({ answer: { selected: [], otherText: 'A bit sour, thin at the end' } });
        expect(userBubbles().at(-1)).toBe('A bit sour, thin at the end');
        expect(await feedback()).toEqual({ question: 'How did it taste?', selected: [], otherText: 'A bit sour, thin at the end' });
        expect(lastUserTurn(requests)).toEqual([{ type: 'text', text: tastedEvent('shot-1', [], 'A bit sour, thin at the end') }]);
      });

      it('keeps a key typed late away from the coach and Decaid', async () => {
        await throughQuestion();
        scripts.push(() => [text('Thanks.')]);
        await engine.answerOptions('t-ask', ['Other'], 'sour, sk-ant-api03-pasted-key-1234567890');
        await vi.waitFor(() => expect(machine.annotations.get('shot-1')).toBeDefined());
        expect(JSON.stringify(machine.annotations.get('shot-1'))).not.toContain('sk-ant-');
        expect(JSON.stringify(requests)).not.toContain('sk-ant-api03');
      });

      it('closes the card when another shot comes in, so its taste cannot land on the new shot', async () => {
        await throughQuestion();
        await pullAnother('shot-2', 't-ask-2');
        expect(card('t-ask')).toMatchObject({ expired: true, setAsideReason: 'shot', answer: null });
        expect(card('t-ask-2')).not.toHaveProperty('keptOpen');
        // A tap on the closed card does nothing.
        const before = requests.length;
        await engine.answerOptions('t-ask', ['Sour'], null);
        await drain();
        expect(requests).toHaveLength(before);
        expect((await storage.iterations.listAll()).map((i) => i.feedback)).toEqual([null, null]);
      });

      it('closes the card when the coach asks the taste again', async () => {
        await throughShot();
        scripts.push(() => [text('Fair question. Anyway:'), askTasteAs('t-ask-again')]);
        await engine.sendText('Why did the pressure dip at the start?');
        expect(card('t-ask')).toMatchObject({ expired: true, setAsideReason: 'other' });
        expect(card('t-ask-again')).toMatchObject({ answer: null });
        scripts.push(() => [text('Thanks.')]);
        await engine.answerOptions('t-ask-again', ['Sour'], null);
        expect(parsed(lastUserTurn(requests)[0])).toEqual({ selected: ['Sour'], other: null });
        expect(await feedback()).toEqual({ question: 'How did it taste?', selected: ['Sour'], otherText: null });
      });

      it('keeps the card open across a reload, and a tap then still gives the taste', async () => {
        await throughQuestion();
        engine.dispose();
        engine = build();
        await engine.start();
        expect(engine.getState().phase).toBe('awaiting_feedback');
        expect(card('t-ask')).toMatchObject({ keptOpen: true, answer: null });
        scripts.push(() => [text('Thanks.')]);
        await engine.answerOptions('t-ask', ['Bitter'], null);
        expect(await feedback()).toEqual({ question: 'How did it taste?', selected: ['Bitter'], otherText: null });
        expect(lastUserTurn(requests)).toEqual([{ type: 'text', text: tastedEvent('shot-1', ['Bitter'], null) }]);
      });
    });

    it('stops asking for a confirmation once Confirm is tapped, while the change applies and loads', async () => {
      await throughProposal();
      const seen: string[] = [];
      engine.subscribe(() => {
        const status = diffCards()[0]?.status;
        const entry = `${status}:${engine.getState().phase}`;
        if (status !== 'pending' && seen.at(-1) !== entry) seen.push(entry);
      });
      machine.barrier = 'hold';
      scripts.push(() => [text('Done.')]);
      const confirming = engine.confirmChange('t-adj');
      await vi.waitFor(() => expect(machine.held).not.toBeNull());
      expect(progressNotices().map((p) => p.text)).toEqual(['Loading Kiambu AA v2 on the machine…']);
      expect(engine.getState().phase).toBe('awaiting_shot');
      machine.held!.resolve('loaded');
      await confirming;
      expect(seen[0]).toBe('applying:awaiting_shot');
      expect(seen.filter((entry) => entry.endsWith(':awaiting_confirmation'))).toEqual([]);
    });

    it('asks for the confirmation again when the change could not be loaded', async () => {
      await throughProposal();
      machine.failActivations = 1;
      await engine.confirmChange('t-adj');
      expect(card('t-adj')).toMatchObject({ status: 'pending' });
      expect(engine.getState().phase).toBe('awaiting_confirmation');
    });
  });

  // -------------------------------------------------------------------------
  // D197-D203: a fun fact on a dialed-in shot
  // -------------------------------------------------------------------------

  describe('fun facts (D197-D203)', () => {
    const KENYA: FunFact = {
      id: 'kenya-auction',
      topic: 'origin',
      about: "Kenya's coffee auction",
      text: 'Most Kenyan coffee is sold at the weekly auction of the Nairobi Coffee Exchange.',
      source: 'https://www.nce.co.ke/about',
      match: { origins: ['kenya'] },
    };
    const CREMA: FunFact = {
      id: 'crema-co2',
      topic: 'science',
      about: 'Crema and carbon dioxide',
      text: 'Crema is mostly carbon dioxide from the roast, held in a foam of oils.',
      source: 'https://sca.coffee/research/crema',
    };
    const KIAMBU_SOIL = 'Kiambu farms sit on red volcanic soil north of Nairobi.';
    const NO_SEARCH = 'Web search is not available for your Anthropic account, so the coach shares what it knows.';
    const keepRecipe = toolUse('t-keep', TOOL.proposeAdjustment, {
      variable: 'none',
      lever: null,
      value: null,
      grind: null,
      summary: 'Keep this recipe',
      rationale: 'You found it balanced and sweet.',
      expectedEffect: 'Nothing changes at the machine.',
      tips: [],
    });
    const askTasteAs = (id: string) => toolUse(id, TOOL.askUser, { question: 'How did it taste?', options: ['Sour', 'Bitter', 'other'], multiSelect: false });
    const shareFact = (id: string, over: Record<string, unknown> = {}) =>
      toolUse(id, TOOL.shareFunFact, { topic: 'origin', about: 'Kiambu growers', fact: KIAMBU_SOIL, source: null, ...over });

    /** The device's own storage, where the told list lives. */
    let toldItems: Map<string, string>;
    let told: ToldList;
    /** How often the engine read CafAI's facts. */
    let factReads: number;

    /** The engine again, on the same storage and told list, with CafAI's two facts. */
    async function rebuild(extra: Partial<EngineDeps> = {}) {
      engine.dispose();
      engine = build({
        told,
        facts: async () => {
          factReads += 1;
          return [KENYA, CREMA];
        },
        ...extra,
      });
      await engine.start();
    }

    beforeEach(async () => {
      toldItems = new Map();
      told = createToldList({ getItem: (key) => toldItems.get(key) ?? null, setItem: (key, value) => void toldItems.set(key, value) });
      factReads = 0;
      await rebuild();
    });

    /** Settings > Coach > Fun facts, saved, then coach.refresh() as the Settings screen does. */
    async function chooseFunFacts(funFacts: FunFactsSource) {
      await storage.settings.update({ funFacts });
      await engine.refresh();
    }

    /** Shot 1 tasted "Balanced, sweet", and the barista kept the recipe. */
    async function throughKept() {
      await throughShot();
      scripts.push(() => [text('That is the cup.'), keepRecipe]);
      await engine.answerOptions('t-ask', ['Balanced, sweet'], null);
      scripts.push(() => [text('Locked in.')]);
      await engine.confirmChange('t-keep');
    }

    /** Another shot of the open bag a minute later, answered by the coach's `turns`. */
    async function pull(shotId: string, ...turns: Script[]) {
      nowMs += 60_000;
      scripts.push(...turns);
      telemetry.emitShot({ type: 'finished', shotId, stopReason: 'targetWeight' });
      await drain();
      expect(cardOf(shotId)).toBeDefined();
    }

    /** A shot whose reply fails: Anthropic did not answer. */
    async function pullFailing(shotId: string) {
      nowMs += 60_000;
      scripts.push(() => {
        throw new LlmError('overloaded', 'The coach is busy. Try again.', 529);
      });
      telemetry.emitShot({ type: 'finished', shotId, stopReason: 'targetWeight' });
      await drain();
    }

    /** The latest shot event the coach heard. */
    function shotEvent(): Record<string, unknown> {
      const messages = requests[requests.length - 1]!;
      for (let i = messages.length - 1; i >= 0; i -= 1) {
        const block = messages[i]!.content.find((b) => b.type === 'text' && b.text.startsWith(EVENT.shotCompleted));
        if (block?.type === 'text') return JSON.parse(block.text.split('\n')[1]!) as Record<string, unknown>;
      }
      throw new Error('No shot event was sent.');
    }

    const factParts = () => allParts().filter((p): p is Extract<CoachUiPart, { kind: 'fact' }> => p.kind === 'fact');
    /** The kinds of the last `count` messages' parts, oldest first. */
    const lastKinds = (count: number) =>
      engine
        .getState()
        .messages.slice(-count)
        .map((m) => m.parts.map((p) => p.kind).join('+'));
    const toldKeys = () => told.entries().map((entry) => entry.key);
    const resultFor = (id: string) => lastUserTurn(requests).find((b) => b.type === 'tool_result' && b.tool_use_id === id);
    const lastRun = () => runs[runs.length - 1]!;
    const offered = (run: RunRequest) => run.tools.map((tool) => tool.definition.name);

    it('counts a kept recipe, never as a change, and a fact shown, for usage sharing (D213)', async () => {
      const events: string[] = [];
      await rebuild({ usage: { track: (event) => void events.push(event) } });
      await throughKept();
      expect(events.filter((event) => event === 'recipe_kept')).toHaveLength(1);
      expect(events).not.toContain('change_confirmed');
      await pull('shot-2', () => [text('Same as the last one: 30 s, 50.2 g.'), shareFact('t-fact'), askTasteAs('t-ask-2')]);
      expect(events.filter((event) => event === 'fun_fact_shown')).toHaveLength(1);
    });

    it("shows the coach's fact between its words and its taste question, and keeps it on the told list (D201, D202)", async () => {
      await throughKept();
      await pull('shot-2', () => [text('Same as the last one: 30 s, 50.2 g.'), shareFact('t-fact'), askTasteAs('t-ask-2')]);
      expect(shotEvent().funFact).toEqual({ told: [], web: false });
      expect(offered(lastRun())).toContain(TOOL.shareFunFact);
      expect(lastRun().system).toBe('SYSTEM coach');
      expect(lastKinds(3)).toEqual(['text', 'fact', 'options']);
      expect(factParts()).toEqual([{ kind: 'fact', text: KIAMBU_SOIL, topic: 'origin', source: null, requestId: 't-fact' }]);
      const bag = engine.getState().activeBag!;
      expect(told.entries()).toEqual([{ key: 'coach:kiambu growers', bagId: bag.id, at: new Date(nowMs).toISOString() }]);
      // On the device, never with the bag's records; the block stays in the chat.
      expect(JSON.parse(toldItems.get('cafai.facts.told')!)).toEqual(told.entries());
      const stored = await storage.conversations.get(bag.conversationId);
      expect(stored!.uiMessages.flatMap((m) => m.parts).filter((p) => p.kind === 'fact')).toHaveLength(1);
      // CafAI showed none of its own beside it.
      expect(factParts()).toHaveLength(1);

      // The coach hears that it was shown with the taste answer.
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask-2', ['Sour'], null);
      expect(resultFor('t-fact')).toEqual({ type: 'tool_result', tool_use_id: 't-fact', content: '{"shown":true}' });
    });

    it("shows CafAI's own fact in the same place when the coach shares none, and tells the coach what was told (D200, D201)", async () => {
      await throughKept();
      await pull('shot-2', () => [text('Same as the last one.'), askTasteAs('t-ask-2')]);
      expect(lastKinds(3)).toEqual(['text', 'fact', 'options']);
      expect(factParts()).toEqual([{ kind: 'fact', text: KENYA.text, topic: 'origin', source: 'nce.co.ke' }]);
      expect(toldKeys()).toEqual(['kenya-auction']);

      // Shot 3 runs like shot 2, whose question it sets aside: the coach hears what was told, and CafAI's next is a general one.
      await pull('shot-3', () => [text('Same again.'), askTasteAs('t-ask-3')]);
      expect(shotEvent().funFact).toEqual({ told: ["Kenya's coffee auction"], web: false });
      expect(factParts().map((part) => part.text)).toEqual([KENYA.text, CREMA.text]);
      expect(toldKeys()).toEqual(['kenya-auction', 'crema-co2']);
    });

    it("tells the coach nothing of facts in CafAI's facts mode, and shows CafAI's (D198)", async () => {
      await chooseFunFacts('list');
      await throughKept();
      await pull('shot-2', () => [text('Same as the last one.'), askTasteAs('t-ask-2')]);
      expect(shotEvent()).not.toHaveProperty('funFact');
      expect(offered(lastRun())).not.toContain(TOOL.shareFunFact);
      expect(lastRun().system).toBe('SYSTEM list');
      expect(lastRun().serverTools).toBeUndefined();
      expect(lastKinds(3)).toEqual(['text', 'fact', 'options']);
      expect(factParts()).toEqual([expect.objectContaining({ text: KENYA.text })]);
    });

    it('answers a share_fun_fact the coach is not offered as the runner does any unknown tool, and shows nothing of it', async () => {
      await chooseFunFacts('list');
      await throughKept();
      await pull('shot-2', () => [text('Same as the last one.'), shareFact('t-fact'), askTasteAs('t-ask-2')]);
      expect(factParts().map((part) => part.text)).toEqual([KENYA.text]);
    });

    it('does nothing about facts when they are off (D198)', async () => {
      await chooseFunFacts('off');
      await throughKept();
      await pull('shot-2', () => [text('Same as the last one.'), askTasteAs('t-ask-2')]);
      expect(shotEvent()).not.toHaveProperty('funFact');
      expect(runs.map(offered).some((names) => names.includes(TOOL.shareFunFact))).toBe(false);
      expect(lastRun().system).toBe('SYSTEM off');
      expect(factParts()).toEqual([]);
      expect(told.entries()).toEqual([]);
      expect(factReads).toBe(0);
    });

    it('shows none for a shot after a change: the recipe was not kept (D197)', async () => {
      await throughProposal();
      scripts.push(() => [text('Done.')]);
      await engine.confirmChange('t-adj');
      await pull('shot-2', () => [text('Got it.'), askTasteAs('t-ask-2')]);
      expect(shotEvent()).not.toHaveProperty('funFact');
      expect(factParts()).toEqual([]);
    });

    it('shows none for a shot of a kept recipe that ran differently: that is for the coach to explain (D197)', async () => {
      await rebuild({ coach: { ...coach, summarizeShot: (record) => (record.id === 'shot-2' ? { ...summary, durationS: 34 } : summary) } });
      await throughKept();
      await pull('shot-2', () => [text('That one ran long.'), askTasteAs('t-ask-2')]);
      expect(shotEvent()).not.toHaveProperty('funFact');
      expect(factParts()).toEqual([]);
      expect(factReads).toBe(0);
    });

    it('shows one fun fact per reply: a second is sent back, unshown', async () => {
      await throughKept();
      await pull('shot-2', () => [
        text('Two for you.'),
        shareFact('t-fact'),
        shareFact('t-fact-2', { about: 'Nairobi', fact: 'Nairobi grew up around a railway depot in 1899.' }),
        askTasteAs('t-ask-2'),
      ]);
      expect(factParts().map((part) => part.text)).toEqual([KIAMBU_SOIL]);
      expect(toldKeys()).toEqual(['coach:kiambu growers']);
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask-2', ['Sour'], null);
      expect(resultFor('t-fact-2')).toEqual({ type: 'tool_result', tool_use_id: 't-fact-2', content: 'One fun fact per reply.', is_error: true });
    });

    it("sends back a fact that says how the barista's cup tastes, and shows the one the coach writes instead (D199)", async () => {
      await throughKept();
      await pull(
        'shot-2',
        () => [shareFact('t-fact', { fact: 'This cup should taste of blackcurrant, as Kiambu coffees do.' })],
        () => [text('Same as the last one.'), shareFact('t-fact-2'), askTasteAs('t-ask-2')],
      );
      // Within the same run, naming the words.
      expect(lastUserTurn(requests)[0]).toMatchObject({ tool_use_id: 't-fact', is_error: true, content: expect.stringContaining('("This cup")') });
      expect(factParts().map((part) => part.text)).toEqual([KIAMBU_SOIL]);
      expect(toldKeys()).toEqual(['coach:kiambu growers']);
    });

    it('answers a fact found unanswered after a reload as shown when its block is in the chat, and shows it once', async () => {
      await throughKept();
      await pull('shot-2', () => [text('Same as the last one.'), shareFact('t-fact'), askTasteAs('t-ask-2')]);
      await rebuild();
      expect(engine.getState().phase).toBe('awaiting_feedback');
      expect(factParts()).toHaveLength(1);
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask-2', ['Sour'], null);
      // So the coach does not share it again.
      expect(parsed(resultFor('t-fact'))).toEqual({ shown: true });
      expect(factParts()).toHaveLength(1);
      expect(toldKeys()).toEqual(['coach:kiambu growers']);
    });

    it('answers a fact found unanswered after a reload as not shown when its block never made the chat', async () => {
      await throughKept();
      await pull('shot-2', () => [text('Same as the last one.'), shareFact('t-fact'), askTasteAs('t-ask-2')]);
      // As if the page went before the fact was shown: the stored chat has no block of that call.
      const bag = engine.getState().activeBag!;
      const stored = (await storage.conversations.get(bag.conversationId))!;
      await storage.conversations.put({ ...stored, uiMessages: stored.uiMessages.filter((m) => !m.parts.some((p) => p.kind === 'fact')) });
      await rebuild();
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask-2', ['Sour'], null);
      expect(parsed(resultFor('t-fact'))).toEqual({ shown: false, note: 'CafAI reloaded before answering this call; the fact is not shown again.' });
      expect(factParts()).toEqual([]);
    });

    it("sends back a fact for a shot that already had one, CafAI's in its place, unless the barista asked (D197, D201)", async () => {
      await throughKept();
      // Sent back beside the taste question, so CafAI's shows; the error invites another, which comes after the taste answer.
      await pull('shot-2', () => [
        text('Same as the last one.'),
        shareFact('t-fact', { fact: 'This cup should taste of blackcurrant, as Kiambu coffees do.' }),
        askTasteAs('t-ask-2'),
      ]);
      expect(factParts().map((part) => part.text)).toEqual([KENYA.text]);
      scripts.push(() => [shareFact('t-fact-2')], () => [text('Thanks.')]);
      await engine.answerOptions('t-ask-2', ['Sour'], null);
      expect(lastUserTurn(requests)[0]).toMatchObject({ tool_use_id: 't-fact-2', is_error: true, content: FACT_NOT_DUE });
      expect(factParts().map((part) => part.text)).toEqual([KENYA.text]);

      // Asked for one in words, the barista gets it.
      scripts.push(() => [shareFact('t-fact-3')], () => [text('There you go.')]);
      await engine.sendText('Another fun fact, please.');
      expect(factParts().map((part) => part.text)).toEqual([KENYA.text, KIAMBU_SOIL]);
    });

    it('shows the sites the coach cites in its own words under them, never as links (D203)', async () => {
      await chooseFunFacts('web');
      await throughKept();
      const cited: ContentBlock = {
        type: 'text',
        text: 'Onyx publishes what it pays its farmers.',
        citations: [
          { type: 'web_search_result_location', url: 'https://onyxcoffeelab.com/pages/transparency', title: 'Transparency', encrypted_index: 'Eo8=', cited_text: 'what we paid' },
          { type: 'web_search_result_location', url: 'https://sprudge.com/onyx', title: 'Sprudge', encrypted_index: 'Eo9=', cited_text: 'Onyx' },
        ],
      } as ContentBlock;
      await pull('shot-2', () => [cited, askTasteAs('t-ask-2')]);
      const reply = engine.getState().messages.find((m) => m.parts.some((p) => p.kind === 'text' && p.text.startsWith('Onyx publishes')))!;
      expect(reply.parts.map((p) => p.kind)).toEqual(['text', 'sources']);
      expect(reply.parts[1]).toEqual({ kind: 'sources', sites: ['onyxcoffeelab.com', 'sprudge.com'] });
    });

    it('resumes a stored turn whose web search still waits: its cards are answered, unshown, and Retry carries the search tool whatever the mode (D203)', async () => {
      await chooseFunFacts('web');
      await throughKept();
      const SEARCH: ContentBlock = { type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'Kiambu coffee' } } as ContentBlock;
      // The page went between the turn's appends: it is stored with its search still waiting beside the taste question.
      await pull('shot-2', () => [text('Let me look.'), SEARCH, askTasteAs('t-ask-2')]);
      await chooseFunFacts('coach');
      await rebuild();
      const stored = (await storage.conversations.get(engine.getState().activeBag!.conversationId))!.apiMessages;
      expect(stored.at(-1)).toEqual({ role: 'user', content: [{ type: 'tool_result', tool_use_id: 't-ask-2', content: SEARCH_FIRST_MESSAGE, is_error: true }] });
      expect(engine.getState().error).toBe("The coach's last reply did not finish. Tap Retry to ask again.");
      expect(allParts().filter((p) => p.kind === 'options' && p.requestId === 't-ask-2' && p.answer === null && p.expired !== true)).toEqual([]);

      scripts.push(() => [text('Same as the last one.'), askTasteAs('t-ask-3')]);
      await engine.retry();
      expect(lastRun().serverTools).toEqual([WEB_SEARCH_TOOL]);
      expect(lastRun().system).toBe('SYSTEM coach');
    });

    it('resumes a stored waiting search before sending what the barista types after it (D203)', async () => {
      await chooseFunFacts('web');
      await throughKept();
      const SEARCH: ContentBlock = { type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'Kiambu coffee' } } as ContentBlock;
      await pull('shot-2', () => [SEARCH, askTasteAs('t-ask-2')]);
      await rebuild();
      const before = runs.length;
      scripts.push(() => [text('Same as the last one.')], () => [text('Sour, noted.')]);
      await engine.sendText('It was sour.');
      // First the search's own request, ending on its results alone; then the typed words, in a turn of their own.
      expect(runs.length - before).toBe(2);
      const resumed = runs[before]!;
      expect(resumed.messages.at(-1)).toEqual({ role: 'user', content: [{ type: 'tool_result', tool_use_id: 't-ask-2', content: SEARCH_FIRST_MESSAGE, is_error: true }] });
      expect(lastUserTurn(requests).some((b) => b.type === 'text' && b.text === 'It was sour.')).toBe(true);
    });

    it('keeps the fact due for the retry of a reply that failed', async () => {
      await throughKept();
      await pullFailing('shot-2');
      expect(engine.getState().error).toBe('The coach is busy. Try again.');
      expect(factParts()).toEqual([]);
      scripts.push(() => [text('Same as the last one.'), askTasteAs('t-ask-2')]);
      await engine.retry();
      expect(lastKinds(3)).toEqual(['text', 'fact', 'options']);
      expect(toldKeys()).toEqual(['kenya-auction']);
    });

    it('drops the fact due to a shot whose reply failed once another shot comes', async () => {
      await rebuild({ coach: { ...coach, summarizeShot: (record) => (record.id === 'shot-3' ? { ...summary, durationS: 40 } : summary) } });
      await throughKept();
      await pullFailing('shot-2');
      await pull('shot-3', () => [text('That one ran long.'), askTasteAs('t-ask-3')]);
      expect(factParts()).toEqual([]);
    });

    it('shows the fact the coach shares when the barista asks for one, due or not', async () => {
      await throughTemplatePick();
      scripts.push(() => [shareFact('t-fact')], () => [text('There you go.')]);
      await engine.sendText('Tell me a fun fact about this coffee.');
      expect(factParts()).toEqual([expect.objectContaining({ text: KIAMBU_SOIL })]);
      expect(toldKeys()).toEqual(['coach:kiambu growers']);
    });

    it("searches the web in the web mode: the server tool on every request, and the page's site on the block (D203)", async () => {
      await chooseFunFacts('web');
      await throughKept();
      await pull('shot-2', () => [
        text('Same as the last one.'),
        shareFact('t-fact', { source: 'https://www.onyxcoffeelab.com/pages/about' }),
        askTasteAs('t-ask-2'),
      ]);
      expect(runs.map((run) => run.serverTools)).toEqual(runs.map(() => [WEB_SEARCH_TOOL]));
      expect(lastRun().system).toBe('SYSTEM web');
      expect(shotEvent().funFact).toEqual({ told: [], web: true });
      expect(factParts()).toEqual([expect.objectContaining({ text: KIAMBU_SOIL, source: 'onyxcoffeelab.com' })]);
    });

    it("leaves out the coach's page without a web search", async () => {
      await throughKept();
      await pull('shot-2', () => [text('Same.'), shareFact('t-fact', { source: 'https://www.onyxcoffeelab.com/pages/about' }), askTasteAs('t-ask-2')]);
      expect(factParts()).toEqual([expect.objectContaining({ source: null })]);
      expect(runs.some((run) => run.serverTools !== undefined)).toBe(false);
    });

    it('asks again at once without the web search when Anthropic refuses it, says so once, and leaves it off for the session (D203)', async () => {
      await chooseFunFacts('web');
      await engine.newBag();
      scripts.push(() => {
        throw new LlmError('bad_request', 'Web search is not enabled for this organization.', 400);
      });
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
      expect(engine.getState().error).toBeNull();
      expect(engine.getState().phase).toBe('choosing_template');
      expect(runs.map((run) => [run.system, run.serverTools])).toEqual([
        ['SYSTEM web', [WEB_SEARCH_TOOL]],
        ['SYSTEM coach', undefined],
      ]);
      expect(offered(runs[1]!)).toContain(TOOL.shareFunFact);
      expect(notices().filter((p) => p.text === NO_SEARCH)).toEqual([{ kind: 'notice', tone: 'info', text: NO_SEARCH }]);

      scripts.push(() => [text('Loaded. Pull a shot.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      expect(lastRun().serverTools).toBeUndefined();
      expect(lastRun().system).toBe('SYSTEM coach');
      expect(notices().filter((p) => p.text === NO_SEARCH)).toHaveLength(1);
    });

    it('keeps any other refused request an error, with its Retry', async () => {
      await chooseFunFacts('web');
      await engine.newBag();
      scripts.push(() => {
        throw new LlmError('bad_request', 'max_tokens: must be at most 128000', 400);
      });
      await engine.sendText('Kiambu AA, light, washed');
      expect(engine.getState().error).toBe('max_tokens: must be at most 128000');
      expect(runs).toHaveLength(1);
      expect(notices().some((p) => p.text === NO_SEARCH)).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // D102: bags in Decaid's bean library
  // -------------------------------------------------------------------------

  describe("Decaid's bean library (D102)", () => {
    const ADDED = "Added to Decaid's beans.";
    const bag = () => engine.getState().activeBag;

    beforeEach(() => {
      machine.beanLibrary = true;
    });

    async function throughIntake(details: ContentBlock = saveBag) {
      await engine.newBag();
      scripts.push(() => [text('Lovely.'), details, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
    }

    /** The coach saves the bag's details again, as after a correction in the chat. */
    async function savedAgain(details: Record<string, unknown>) {
      scripts.push(() => [toolUse('t-save-again', TOOL.saveBagDetails, details)]);
      scripts.push(() => [text('Noted.')]);
      await engine.sendText('One more thing about the bag.');
    }

    const KIAMBU = { name: 'Kiambu AA', roaster: 'Square Mile', origin: 'Kenya', roastLevel: 'light', process: 'washed', notes: null };

    it('adds the bag to Decaid as a bean and a batch, links both, and says so once', async () => {
      await throughIntake();
      await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-1'));
      expect(bag()).toMatchObject({ decaidBeanId: 'bean-1', decaidBatchId: 'batch-1' });
      expect(await storage.bags.get(bag()!.id)).toMatchObject({ decaidBeanId: 'bean-1', decaidBatchId: 'batch-1' });
      expect(callsOf('createBean').map((c) => c.args[0])).toEqual([
        { roaster: 'Square Mile', name: 'Kiambu AA', country: 'Kenya', processing: 'washed' },
      ]);
      expect(callsOf('createBatch').map((c) => c.args)).toEqual([['bean-1', { roastLevel: 'light' }]]);
      expect(notices().filter((p) => p.text === ADDED)).toEqual([{ kind: 'notice', tone: 'info', text: ADDED }]);
    });

    it('writes the linked batch into every load, with the coffee and its roaster (6.1)', async () => {
      await throughIntake();
      await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-1'));
      scripts.push(() => [text('Loaded.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      expect(callsOf('activateProfile').at(-1)!.args[1]).toMatchObject({
        beanBatchId: 'batch-1',
        coffeeName: 'Kiambu AA',
        coffeeRoaster: 'Square Mile',
      });
    });

    it('reuses a bean with the same roaster and name, whatever the case and the spaces around them', async () => {
      machine.beans.push({ id: 'bean-9', roaster: ' square mile ', name: 'KIAMBU AA', archived: false });
      await throughIntake();
      await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-1'));
      expect(callsOf('createBean')).toEqual([]);
      expect(callsOf('createBatch').map((c) => c.args[0])).toEqual(['bean-9']);
      expect(bag()).toMatchObject({ decaidBeanId: 'bean-9' });
    });

    describe("a reused bean's batch (a photo of a bag already in the library)", () => {
      const batchOf = (id: string, roastDate: string | null, archived = false): BeanBatch => ({
        id,
        beanId: 'bean-9',
        ...(roastDate ? { roastDate } : {}),
        frozen: false,
        archived,
      });

      beforeEach(() => {
        machine.beans.push({ id: 'bean-9', roaster: 'Square Mile', name: 'Kiambu AA', archived: false });
      });

      it('reuses the batch with the same roast date, never an archived one, and adds no second batch', async () => {
        machine.batches.push(batchOf('batch-gone', '2026-09-28T00:00:00.000Z', true), batchOf('batch-28', '2026-09-28T00:00:00.000Z'), batchOf('batch-30', '2026-09-30'));
        await throughIntake(toolUse('t-save', TOOL.saveBagDetails, { ...KIAMBU, roastDate: '2026-09-28' }));
        await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-28'));
        expect(bag()).toMatchObject({ decaidBeanId: 'bean-9' });
        expect(callsOf('createBatch')).toEqual([]);
        // Nothing was added, so the note does not say it was.
        expect(notices().map((p) => p.text)).toContain("Already in Decaid's beans.");
        expect(notices().some((p) => p.text === ADDED)).toBe(false);
      });

      it('adds a batch for a bag without a roast date: an undated batch may be an earlier bag of the same coffee', async () => {
        machine.batches.push(batchOf('batch-28', '2026-09-28'), batchOf('batch-undated', null));
        await throughIntake();
        await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-3'));
        expect(callsOf('createBatch').map((c) => c.args)).toEqual([['bean-9', { roastLevel: 'light' }]]);
        expect(notices().filter((p) => p.text === ADDED)).toHaveLength(1);
        expect(notices().some((p) => p.text === "Already in Decaid's beans.")).toBe(false);
      });

      it('adds a batch when none has the same roast date', async () => {
        machine.batches.push(batchOf('batch-28', '2026-09-28'));
        await throughIntake(toolUse('t-save', TOOL.saveBagDetails, { ...KIAMBU, roastDate: '2026-10-02' }));
        await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-2'));
        expect(callsOf('createBatch').map((c) => c.args)).toEqual([['bean-9', { roastDate: '2026-10-02', roastLevel: 'light' }]]);
        expect(notices().filter((p) => p.text === ADDED)).toHaveLength(1);
      });
    });

    it('gives a second bag of the same coffee a batch of its own when neither has a roast date', async () => {
      await throughIntake();
      await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-1'));
      const first = bag()!.id;
      // The coffee bought again, described the same way.
      await engine.newBag();
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA again, light, washed');
      expect(bag()!.id).not.toBe(first);
      await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-2'));
      expect(bag()).toMatchObject({ decaidBeanId: 'bean-1' });
      expect(callsOf('createBean')).toHaveLength(1);
      expect(notices().map((p) => p.text)).toContain(ADDED);
      expect(notices().some((p) => p.text === "Already in Decaid's beans.")).toBe(false);
      scripts.push(() => [text('Loaded.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      expect(callsOf('activateProfile').at(-1)!.args[1]).toMatchObject({ beanBatchId: 'batch-2' });
    });

    it('adds nothing for a bag without a name of its own: the placeholder "New bag" names no coffee', async () => {
      await throughIntake(toolUse('t-save', TOOL.saveBagDetails, { ...KIAMBU, name: 'New bag' }));
      await drain();
      expect(bag()).toMatchObject({ name: 'New bag', roaster: 'Square Mile' });
      // The bean card's own read only.
      expect(callsOf('listBeans')).toHaveLength(1);
      expect(callsOf('createBean')).toEqual([]);
      expect(bag()?.decaidBatchId ?? null).toBeNull();
      expect(notices().some((p) => p.text === ADDED)).toBe(false);
    });

    it('adds nothing for a bag without a roaster, since Decaid needs one', async () => {
      await throughIntake(toolUse('t-save', TOOL.saveBagDetails, { ...KIAMBU, roaster: null }));
      await drain();
      expect(callsOf('listBeans')).toHaveLength(1);
      expect(callsOf('createBean')).toEqual([]);
      expect(bag()?.decaidBatchId ?? null).toBeNull();
      expect(notices().some((p) => p.text === ADDED)).toBe(false);
    });

    it('a correction changes what it says: null keeps a detail, an empty text removes one, a left-out one stays (D278)', async () => {
      const later = { roastDate: '2026-09-28', producer: 'Kiambu Farmers', variety: 'SL28, SL34', altitude: '1,700 masl', other: 'Thermal shock; a gift from Sam' };
      await throughIntake(toolUse('t-save', TOOL.saveBagDetails, { ...KIAMBU, ...later }));
      await savedAgain({
        name: 'Kiambu AA',
        roaster: null,
        origin: null,
        roastLevel: null,
        process: '',
        notes: null,
        roastDate: '2026-10-03',
        producer: null,
        variety: null,
        altitude: null,
        other: null,
      });
      expect(bag()).toMatchObject({ ...KIAMBU, ...later, process: null, roastDate: '2026-10-03' });
      // A call that leaves the later details out (the coach through CafAI Bridge, whose tools are not strict) keeps them.
      await savedAgain({ name: 'Kiambu AA', roaster: null, origin: 'Kenya, Kiambu', roastLevel: null, process: null, notes: null });
      expect(bag()).toMatchObject({ ...KIAMBU, ...later, origin: 'Kenya, Kiambu', process: null, roastDate: '2026-10-03' });
    });

    it('leaves the bag unlinked while Decaid is away, says nothing, and tries again at the next save', async () => {
      await openBag();
      machine.failBeanCalls = 1;
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
      // The bean card's read, then the failed one.
      await vi.waitFor(() => expect(callsOf('listBeans')).toHaveLength(2));
      await drain();
      expect(bag()?.decaidBatchId ?? null).toBeNull();
      expect(callsOf('createBean')).toEqual([]);
      expect(notices().some((p) => p.text === ADDED)).toBe(false);

      await savedAgain(KIAMBU);
      await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-1'));
      expect(callsOf('createBean')).toHaveLength(1);
    });

    it('never edits or deletes a bean or batch: a detail corrected later changes the bag only', async () => {
      await throughIntake();
      await vi.waitFor(() => expect(bag()?.decaidBatchId).toBe('batch-1'));
      await savedAgain({ ...KIAMBU, name: 'Kiambu AA Peaberry' });
      await drain();
      expect(bag()).toMatchObject({ name: 'Kiambu AA Peaberry', decaidBeanId: 'bean-1', decaidBatchId: 'batch-1' });
      // The bean card's read, then adding the bag; nothing after.
      expect(apiCalls.map((c) => c.method).filter((method) => /bean|batch/i.test(method))).toEqual([
        'listBeans',
        'listAllBatches',
        'listBeans',
        'createBean',
        'createBatch',
      ]);
      expect(machine.beans.map((bean) => bean.name)).toEqual(['Kiambu AA']);
      expect(machine.batches).toHaveLength(1);
    });

    it('links the bag it saved even when another bag is on screen by then', async () => {
      await openBag();
      machine.holdBeanCalls = true;
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
      const kiambu = bag()!.id;
      // The next bag's card reads the library after the held calls are let go.
      const opening = engine.newBag();
      releaseBeanCalls();
      await opening;
      const other = bag()!.id;
      expect(other).not.toBe(kiambu);
      await vi.waitFor(async () => expect(await storage.bags.get(kiambu)).toMatchObject({ decaidBatchId: 'batch-1' }));
      await drain();
      expect(engine.getState().bags.find((b) => b.id === kiambu)).toMatchObject({ decaidBeanId: 'bean-1', decaidBatchId: 'batch-1' });
      expect(bag()!.id).toBe(other);
      expect(bag()?.decaidBatchId ?? null).toBeNull();
      expect(notices().some((p) => p.text === ADDED)).toBe(false);
    });
  });

  // -------------------------------------------------------------------------
  // 6.1: "Which coffee is it?", Decaid's bean library at intake
  // -------------------------------------------------------------------------

  const RED_BRICK: Bean = {
    id: 'bean-red',
    roaster: 'Square Mile Coffee Roasters',
    name: 'Red Brick',
    country: 'Brazil',
    region: 'Mogiana',
    processing: 'washed',
    notes: 'Chocolate, plum',
    archived: false,
  };
  const CHELCHELE: Bean = {
    id: 'bean-chel',
    roaster: 'Heart Coffee Roasters',
    name: 'Ethiopia Chelchele',
    country: 'Ethiopia',
    region: 'Guji',
    processing: 'natural',
    producer: 'Chelchele washing station',
    variety: ['74110', ' Heirloom '],
    altitude: [2000, 2200],
    archived: false,
  };
  const libraryBatch = (id: string, beanId: string, fields: Partial<BeanBatch> = {}): BeanBatch => ({
    id,
    beanId,
    frozen: false,
    archived: false,
    createdAt: '2026-09-01T08:00:00.000',
    ...fields,
  });
  /** A library like the mock's: two beans, a frozen batch, an archived one and one without a roast date. */
  function stockLibrary() {
    machine.beanLibrary = true;
    machine.beans = [RED_BRICK, CHELCHELE, { id: 'bean-old', roaster: 'Gone', name: 'Archived bean', archived: true }];
    machine.batches = [
      libraryBatch('batch-red-old', 'bean-red', { roastDate: '2026-08-01T00:00:00.000', roastLevel: 'Medium' }),
      libraryBatch('batch-red', 'bean-red', { roastDate: '2026-09-24T00:00:00.000', roastLevel: 'Medium' }),
      libraryBatch('batch-chel', 'bean-chel', {
        roastDate: '2026-09-03T00:00:00.000',
        roastLevel: 'Light',
        freezeDate: '2026-09-04T00:00:00.000',
        unfreezeDate: '2026-09-16T00:00:00.000',
      }),
      libraryBatch('batch-chel-gone', 'bean-chel', { roastDate: '2026-09-30T00:00:00.000', archived: true }),
      libraryBatch('batch-undated', 'bean-red', { createdAt: '2026-09-20T08:00:00.000' }),
      libraryBatch('batch-old-bean', 'bean-old', { roastDate: '2026-09-29T00:00:00.000' }),
    ];
  }
  type BeanCardPart = Extract<CoachUiPart, { kind: 'beanPicker' }>;
  type BagConfirmPart = Extract<CoachUiPart, { kind: 'bagConfirm' }>;
  const beanCard = () => allParts().find((p): p is BeanCardPart => p.kind === 'beanPicker');
  const confirmCard = () => allParts().find((p): p is BagConfirmPart => p.kind === 'bagConfirm');
  /** The [context] block of the latest intake turn, parsed. */
  const intakeContext = () => JSON.parse((requests[0]![0]!.content[1] as { text: string }).text.split('\n')[1]!);
  const roastToday = (date: string, freezer: { freezeDate: string | null; unfreezeDate: string | null } | null = null) =>
    roastLine(date, new Date(nowMs), freezer);

  describe('the bean card (6.1)', () => {
    it("asks which coffee it is first, with Decaid's batches newest roast first, then the coach's question", async () => {
      stockLibrary();
      await openBag();
      const [card, question] = engine.getState().messages;
      expect(question!.parts).toEqual([{ kind: 'text', text: NEW_BAG_PROMPT }]);
      const part = card!.parts[0] as BeanCardPart;
      expect(part.kind).toBe('beanPicker');
      expect(part.choice).toBeNull();
      expect(part.options.map((option) => option.batchId)).toEqual(['batch-red', 'batch-chel', 'batch-red-old', 'batch-undated']);
      expect(part.options[0]).toEqual({
        beanId: 'bean-red',
        batchId: 'batch-red',
        name: 'Red Brick',
        roaster: 'Square Mile Coffee Roasters',
        origin: 'Brazil, Mogiana',
        process: 'washed',
        notes: 'Chocolate, plum',
        roastLevel: 'medium',
        roastDate: '2026-09-24',
        freezeDate: null,
        unfreezeDate: null,
        producer: null,
        variety: null,
        altitude: null,
      });
      // The producer, the varieties and the altitude, as text (D278).
      expect(part.options[1]).toMatchObject({
        roastLevel: 'light',
        freezeDate: '2026-09-04',
        unfreezeDate: '2026-09-16',
        producer: 'Chelchele washing station',
        variety: '74110, Heirloom',
        altitude: '2,000-2,200 m',
      });
      expect(part.options[3]).toMatchObject({ roastDate: null, roastLevel: null });
      expect(engine.getState().phase).toBe('intake');
      // Two requests, whatever the size of the library: the beans, and every batch at once.
      expect(apiCalls.map((c) => c.method).filter((method) => /bean|batch/i.test(method))).toEqual(['listBeans', 'listAllBatches']);
    });

    it("shows the card at once, looking in Decaid's beans, and its rows once they are read", async () => {
      stockLibrary();
      machine.holdBeanCalls = true;
      await engine.newBag();
      expect(beanCard()).toMatchObject({ options: [], choice: null, loading: true });
      expect(engine.getState().messages[1]!.parts).toEqual([{ kind: 'text', text: NEW_BAG_PROMPT }]);
      expect(engine.getState().busy).toBe(false);
      // The barista can answer meanwhile: nothing waits for Decaid.
      await engine.declineChange('no-such-card');
      releaseBeanCalls();
      await vi.waitFor(() => expect(beanCard()).not.toHaveProperty('loading'));
      expect(beanCard()!.options.map((option) => option.batchId)).toEqual(['batch-red', 'batch-chel', 'batch-red-old', 'batch-undated']);
      const stored = await storage.conversations.get(engine.getState().activeBag!.conversationId);
      expect(stored!.uiMessages[0]!.parts[0]).toEqual(beanCard());
    });

    it('looks again after a reload that came while the card was still looking', async () => {
      stockLibrary();
      machine.holdBeanCalls = true;
      await engine.newBag();
      const firstReads = machine.heldBeanCalls.splice(0);
      expect(firstReads).toHaveLength(2);
      engine.dispose();
      engine = build();
      // The rebuilt machine starts afresh: the same library, its reads held again.
      stockLibrary();
      machine.holdBeanCalls = true;
      await engine.start();
      expect(beanCard()).toMatchObject({ loading: true });
      const storedCard = async () => (await storage.conversations.get(engine.getState().activeBag!.conversationId))!.uiMessages[0]!.parts[0];
      // The first engine's reads answer after the reload: it is gone, and writes nothing.
      for (const release of firstReads) release();
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(await storedCard()).toMatchObject({ loading: true });
      releaseBeanCalls();
      await vi.waitFor(() => expect(beanCard()).not.toHaveProperty('loading'));
      expect(beanCard()!.options).toHaveLength(4);
      await drain();
      expect(await storedCard()).toEqual(beanCard());
    });

    it('lets the barista answer while the card is still looking, and fills the rows on the card answered', async () => {
      stockLibrary();
      machine.holdBeanCalls = true;
      await engine.newBag();
      await engine.typeBagDetails();
      expect(beanCard()).toMatchObject({ choice: { kind: 'typed' }, loading: true });
      releaseBeanCalls();
      await vi.waitFor(() => expect(beanCard()).not.toHaveProperty('loading'));
      expect(beanCard()).toMatchObject({ choice: { kind: 'typed' } });
      expect(beanCard()!.options).toHaveLength(4);
    });

    it('lists at most eight batches, and cuts a long name to fit a profile title', async () => {
      machine.beanLibrary = true;
      machine.beans = [{ ...RED_BRICK, name: 'Red Brick Seasonal Espresso Blend, Autumn Edition' }];
      machine.batches = Array.from({ length: 10 }, (_, i) => libraryBatch(`batch-${i}`, 'bean-red', { roastDate: `2026-09-${String(10 + i)}` }));
      await openBag();
      expect(beanCard()!.options).toHaveLength(8);
      expect(beanCard()!.options[0]).toMatchObject({ batchId: 'batch-9', name: 'Red Brick Seasonal Espresso Blend, Autum' });
    });

    it('offers only a photo and something else when Decaid is out of reach', async () => {
      stockLibrary();
      machine.failBeanCalls = 1;
      await openBag();
      expect(beanCard()).toMatchObject({ options: [], choice: null });
      expect(beanCard()).not.toHaveProperty('loading');
      expect(engine.getState().messages[1]!.parts).toEqual([{ kind: 'text', text: NEW_BAG_PROMPT }]);
    });

    it("offers nothing to pick on a Decaid without the bean library's routes", async () => {
      await openBag();
      expect(beanCard()).toMatchObject({ options: [], choice: null });
      expect(engine.getState().messages[1]!.parts).toEqual([{ kind: 'text', text: NEW_BAG_PROMPT }]);
    });

    it('fills the bag from the batch, links both ids first, closes the card, and starts the intake with what was picked', async () => {
      stockLibrary();
      await openBag();
      scripts.push(() => [text('Lovely.'), toolUse('t-save', TOOL.saveBagDetails, { ...savedRedBrick(), roastDate: '2026-09-24' }), proposeTemplates]);
      await engine.pickBean('batch-red');
      expect(engine.getState().activeBag).toMatchObject({
        name: 'Red Brick',
        roaster: 'Square Mile Coffee Roasters',
        origin: 'Brazil, Mogiana',
        process: 'washed',
        notes: 'Chocolate, plum',
        roastLevel: 'medium',
        roastDate: '2026-09-24',
        decaidBeanId: 'bean-red',
        decaidBatchId: 'batch-red',
      });
      expect(beanCard()!.choice).toEqual({ kind: 'batch', batchId: 'batch-red' });
      const intake = requests[0]![0]!.content;
      expect(intake[0]).toEqual({
        type: 'text',
        text: "The user picked Red Brick by Square Mile Coffee Roasters from Decaid's bean library: Brazil, Mogiana; washed; medium roast; roasted 2026-09-24; tasting notes: Chocolate, plum.",
      });
      expect(intakeContext()).toMatchObject({
        bag: { name: 'Red Brick', roaster: 'Square Mile Coffee Roasters', origin: 'Brazil, Mogiana', roastLevel: 'medium', process: 'washed', notes: 'Chocolate, plum', roastDate: '2026-09-24' },
        roast: roastToday('2026-09-24'),
      });
      expect(engine.getState().phase).toBe('choosing_template');
      // The coach saved the details again: the bag was linked already, so Decaid gets no second bean or batch.
      await drain();
      expect(callsOf('createBean')).toEqual([]);
      expect(callsOf('createBatch')).toEqual([]);
      expect(await storage.bags.get(engine.getState().activeBag!.id)).toMatchObject({ decaidBeanId: 'bean-red', decaidBatchId: 'batch-red' });
    });

    it('tells the coach the age without the days the batch spent frozen', async () => {
      stockLibrary();
      await openBag();
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.pickBean('batch-chel');
      const roast = intakeContext().roast as string;
      expect(roast).toBe(roastToday('2026-09-03', { freezeDate: '2026-09-04', unfreezeDate: '2026-09-16' }));
      expect(roast).toMatch(/; 12 days in the freezer not counted\)$/);
    });

    it("fills the bag with the bean's producer, varieties and altitude, and tells the coach them (D278)", async () => {
      stockLibrary();
      await openBag();
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.pickBean('batch-chel');
      expect(engine.getState().activeBag).toMatchObject({
        producer: 'Chelchele washing station',
        variety: '74110, Heirloom',
        altitude: '2,000-2,200 m',
        other: null,
      });
      expect(intakeContext().bag).toMatchObject({ producer: 'Chelchele washing station', variety: '74110, Heirloom', altitude: '2,000-2,200 m' });
      expect((requests[0]![0]!.content[0] as { text: string }).text).toContain('produced by Chelchele washing station; variety: 74110, Heirloom; altitude: 2,000-2,200 m');
    });

    it('closes the card on Type the details and opens the details card, blank; nothing is saved or sent until Confirm (D279)', async () => {
      stockLibrary();
      await openBag();
      await engine.typeBagDetails();
      expect(beanCard()!.choice).toEqual({ kind: 'typed' });
      expect(confirmCard()).toEqual({ kind: 'bagConfirm', details: BLANK_BAG, source: 'typed', confirmed: false });
      expect(requests).toEqual([]);
      expect(engine.getState().activeBag).toMatchObject({ name: 'New bag' });
      expect(engine.getState().activeBag?.producer).toBeUndefined();
    });

    it('keeps what is typed on the card, through a reload, saving nothing to the bag and sending nothing (D279)', async () => {
      stockLibrary();
      await openBag();
      await engine.typeBagDetails();
      const typed = { ...BLANK_BAG, name: 'Pink Bourbon', altitude: '1,950 masl', other: 'Thermal shock; a gift from Sam' };
      await engine.draftBag(typed);
      expect(confirmCard()).toMatchObject({ details: typed, confirmed: false });
      expect(engine.getState().activeBag).toMatchObject({ name: 'New bag' });
      expect(requests).toEqual([]);

      engine.dispose();
      engine = build();
      await engine.start();
      expect(confirmCard()).toMatchObject({ details: typed, confirmed: false });
    });

    it('a card set aside shows what was typed; a confirmed one keeps what was confirmed (D279)', async () => {
      stockLibrary();
      await openBag();
      await engine.typeBagDetails();
      const typed = { ...BLANK_BAG, name: 'Pink Bourbon' };
      await engine.draftBag(typed);
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
      expect(confirmCard()).toMatchObject({ details: typed, expired: true, setAsideReason: 'typed' });
      await engine.draftBag({ ...typed, name: 'Something else' });
      expect(confirmCard()).toMatchObject({ details: typed });

      await engine.newBag();
      await vi.waitFor(() => expect(beanCard()?.loading).not.toBe(true));
      await engine.typeBagDetails();
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.confirmBag({ ...BLANK_BAG, name: 'Gesha' });
      await engine.draftBag({ ...BLANK_BAG, name: 'Too late' });
      expect(confirmCard()).toMatchObject({ details: { name: 'Gesha' }, confirmed: true });
    });

    it('saves the typed details, every one, and starts the intake told they were typed (D278, D279)', async () => {
      machine.beanLibrary = true;
      await openBag();
      await engine.typeBagDetails();
      const typed = {
        ...BLANK_BAG,
        name: 'Pink Bourbon',
        roaster: 'Onyx',
        origin: 'Colombia, Huila',
        producer: 'El Paraíso',
        variety: 'Pink Bourbon',
        altitude: '1,950 masl',
        process: 'thermal shock',
        notes: 'rose, lychee',
        other: 'Lot 23; double anaerobic',
      };
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.confirmBag(typed);
      expect(confirmCard()).toMatchObject({ confirmed: true, details: typed, source: 'typed' });
      expect(engine.getState().activeBag).toMatchObject({
        name: 'Pink Bourbon',
        producer: 'El Paraíso',
        variety: 'Pink Bourbon',
        altitude: '1,950 masl',
        other: 'Lot 23; double anaerobic',
      });
      expect(requests[0]![0]!.content[0]).toEqual({
        type: 'text',
        text: "The user typed the bag's details: Pink Bourbon by Onyx; Colombia, Huila; produced by El Paraíso; variety: Pink Bourbon; altitude: 1,950 masl; thermal shock; tasting notes: rose, lychee; other details: Lot 23; double anaerobic.",
      });
      expect(intakeContext()).toMatchObject({ bag: typed });
      // Decaid's bean gets the producer, the varieties apart and the altitude in metres; the other details stay in CafAI.
      await vi.waitFor(() => expect(callsOf('createBean')).toHaveLength(1));
      expect(callsOf('createBean')[0]!.args[0]).toEqual({
        roaster: 'Onyx',
        name: 'Pink Bourbon',
        country: 'Colombia, Huila',
        producer: 'El Paraíso',
        variety: ['Pink Bourbon'],
        altitude: [1950, 1950],
        processing: 'thermal shock',
        notes: 'rose, lychee',
      });
    });

    it('sets the card aside when the bag is described in the chat instead', async () => {
      stockLibrary();
      await openBag();
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
      expect(beanCard()).toMatchObject({ choice: null, expired: true, setAsideReason: 'typed' });
      // A tap on the card set aside does nothing.
      await engine.pickBean('batch-red');
      expect(engine.getState().activeBag).toMatchObject({ name: 'Kiambu AA' });
      expect(engine.getState().activeBag?.decaidBatchId).not.toBe('batch-red');
      expect(requests).toHaveLength(1);
    });

    it('rebuilds an open card from the stored chat after a reload, and a pick still works', async () => {
      stockLibrary();
      await openBag();
      engine.dispose();
      engine = build();
      await engine.start();
      expect(beanCard()).toMatchObject({ choice: null, options: [expect.objectContaining({ batchId: 'batch-red' }), expect.anything(), expect.anything(), expect.anything()] });
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.pickBean('batch-red');
      expect(engine.getState().activeBag).toMatchObject({ decaidBatchId: 'batch-red' });
      expect(engine.getState().phase).toBe('choosing_template');
    });

    it('ignores a batch the card does not offer, and an answer once the card is closed', async () => {
      stockLibrary();
      await openBag();
      await engine.pickBean('batch-chel-gone');
      expect(beanCard()!.choice).toBeNull();
      await engine.typeBagDetails();
      await engine.typeBagDetails();
      await engine.pickBean('batch-red');
      expect(beanCard()!.choice).toEqual({ kind: 'typed' });
      expect(allParts().filter((part) => part.kind === 'bagConfirm')).toHaveLength(1);
      expect(requests).toEqual([]);
    });
  });

  /** What the coach saves for Red Brick (the scripted save_bag_details input), without the roast date. */
  function savedRedBrick() {
    return { name: 'Red Brick', roaster: 'Square Mile Coffee Roasters', origin: 'Brazil, Mogiana', roastLevel: 'medium', process: 'washed', notes: 'Chocolate, plum' };
  }

  // -------------------------------------------------------------------------
  // 6.8: a photo of the bag
  // -------------------------------------------------------------------------

  describe('the bag photo (6.8)', () => {
    const PHOTO: BagPhoto = { mediaType: 'image/jpeg', data: 'UEhPVE8tT0YtVEhFLUJBRy1ieXRlcw==' };
    const READ: ExtractedBag = {
      name: 'Kiambu AA',
      roaster: 'Square Mile',
      origin: 'Kenya, Kiambu',
      process: 'washed',
      roastLevel: 'light',
      roastDate: '2026-09-28',
      notes: 'blackcurrant, grapefruit',
      producer: null,
      variety: null,
      altitude: null,
      other: null,
    };
    const CONFIRMED = { ...READ, name: 'Kiambu AA' };

    it("reads the photo with the coach's model, closes the bean card and shows the details to confirm", async () => {
      reader.answer = READ;
      await engine.newBag();
      await engine.readBagPhoto(PHOTO);
      expect(reader.asked).toEqual([{ model: 'claude-opus-5-5', photo: PHOTO }]);
      expect(beanCard()!.choice).toEqual({ kind: 'photo' });
      expect(confirmCard()).toEqual({ kind: 'bagConfirm', details: READ, source: 'photo', confirmed: false });
      expect(engine.getState().busy).toBe(false);
      expect(progressNotices()).toEqual([]);
      expect(requests).toEqual([]);
    });

    it('leaves a name the bag does not show empty, for the barista to fill in', async () => {
      reader.answer = { ...READ, name: null };
      await engine.newBag();
      await engine.readBagPhoto(PHOTO);
      expect(confirmCard()!.details.name).toBe('');
    });

    it("saves the confirmed details like save_bag_details, adds the bean to Decaid, and starts the intake with them", async () => {
      machine.beanLibrary = true;
      reader.answer = READ;
      await engine.newBag();
      await engine.readBagPhoto(PHOTO);
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.confirmBag({ ...CONFIRMED, notes: 'blackcurrant, grapefruit, brown sugar' });
      expect(confirmCard()).toMatchObject({ confirmed: true, details: { notes: 'blackcurrant, grapefruit, brown sugar' } });
      expect(engine.getState().activeBag).toMatchObject({ name: 'Kiambu AA', roaster: 'Square Mile', roastDate: '2026-09-28', notes: 'blackcurrant, grapefruit, brown sugar' });
      expect(requests[0]![0]!.content[0]).toEqual({
        type: 'text',
        text: 'The user confirmed these details read from a photo of the bag: Kiambu AA by Square Mile; Kenya, Kiambu; washed; light roast; roasted 2026-09-28; tasting notes: blackcurrant, grapefruit, brown sugar.',
      });
      expect(intakeContext()).toMatchObject({ bag: { name: 'Kiambu AA', roastDate: '2026-09-28' }, roast: roastToday('2026-09-28') });
      // Added to Decaid's bean library as any saved bag is, the roast date with the batch.
      await vi.waitFor(() => expect(engine.getState().activeBag?.decaidBatchId).toBe('batch-1'));
      expect(callsOf('createBatch').map((c) => c.args)).toEqual([['bean-1', { roastDate: '2026-09-28', roastLevel: 'light' }]]);
    });

    it('keeps the photo out of storage and out of every request but the one that read it', async () => {
      reader.answer = READ;
      await engine.newBag();
      await engine.readBagPhoto(PHOTO);
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.confirmBag(CONFIRMED);
      const kept = JSON.stringify(await storage.porter.exportAll()) + JSON.stringify(engine.getState()) + JSON.stringify(requests);
      expect(kept).not.toContain(PHOTO.data);
      expect(JSON.stringify(requests)).not.toContain('"image"');
    });

    it('says to add the API key first, and sends nothing, without one', async () => {
      storage.apiKey = null;
      reader.answer = READ;
      await engine.newBag();
      await engine.readBagPhoto(PHOTO);
      expect(reader.asked).toEqual([]);
      expect(notices().map((p) => p.text)).toContain('Add your API key in Settings > Coach first.');
      expect(beanCard()!.choice).toBeNull();
      expect(confirmCard()).toBeUndefined();
    });

    it('keeps the bean card open and says why when the photo cannot be read', async () => {
      reader.answer = new LlmError('protocol', "CafAI could not read the coffee's details in that photo. Try another one.");
      await engine.newBag();
      await engine.readBagPhoto(PHOTO);
      expect(beanCard()!.choice).toBeNull();
      expect(confirmCard()).toBeUndefined();
      expect(notices().filter((p) => p.tone === 'warning').map((p) => p.text)).toEqual([
        "CafAI could not read the coffee's details in that photo. Try another one.",
      ]);
      expect(engine.getState().busy).toBe(false);
    });

    it('takes no confirm without a name, and nothing once the details are confirmed', async () => {
      reader.answer = READ;
      await engine.newBag();
      await engine.readBagPhoto(PHOTO);
      await engine.confirmBag({ ...CONFIRMED, name: '  ' });
      expect(confirmCard()!.confirmed).toBe(false);
      expect(requests).toEqual([]);
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.confirmBag(CONFIRMED);
      await engine.confirmBag({ ...CONFIRMED, name: 'Something else' });
      expect(engine.getState().activeBag?.name).toBe('Kiambu AA');
      expect(requests).toHaveLength(1);
    });

    it('sets the details aside when the bag is described in the chat instead', async () => {
      reader.answer = READ;
      await engine.newBag();
      await engine.readBagPhoto(PHOTO);
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
      expect(confirmCard()).toMatchObject({ confirmed: false, expired: true, setAsideReason: 'typed' });
      expect(requests[0]![0]!.content[0]).toEqual({ type: 'text', text: 'Kiambu AA, light, washed' });
    });
  });

  // -------------------------------------------------------------------------
  // 6.1: the roast date and the coffee's age
  // -------------------------------------------------------------------------

  describe('the roast date (6.1)', () => {
    it("saves the roast date the coach read, before the bag's batch goes to Decaid with it", async () => {
      machine.beanLibrary = true;
      await engine.newBag();
      scripts.push(() => [text('Lovely.'), toolUse('t-save', TOOL.saveBagDetails, { ...savedRedBrick(), roastDate: '2026-09-28' }), proposeTemplates]);
      await engine.sendText('Red Brick, roasted 28 September');
      expect(engine.getState().activeBag?.roastDate).toBe('2026-09-28');
      await vi.waitFor(() => expect(callsOf('createBatch')).toHaveLength(1));
      expect(callsOf('createBatch')[0]!.args[1]).toEqual({ roastDate: '2026-09-28', roastLevel: 'medium' });
    });

    it('reads a save_bag_details written before the roast date and the later details existed (a stored chat) as not knowing them', async () => {
      await engine.newBag();
      expect(saveBag).not.toHaveProperty('input.roastDate');
      expect(saveBag).not.toHaveProperty('input.producer');
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
      expect(engine.getState().activeBag).toMatchObject({ name: 'Kiambu AA', roastDate: null, producer: null, variety: null, altitude: null, other: null });
      scripts.push(() => [text('Loaded.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      expect(parsed(lastUserTurn(requests)[0])).toEqual({ saved: true });
    });

    it("tells the coach the coffee's age with every shot", async () => {
      stockLibrary();
      await openBag();
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.pickBean('batch-red');
      scripts.push(() => [text('Loaded.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      nowMs += 2 * 24 * 60 * 60 * 1000;
      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
      const event = lastUserTurn(requests).find((b) => b.type === 'text') as { text: string };
      const payload = JSON.parse(event.text.split('\n')[1]!);
      expect(payload.roast).toBe(roastToday('2026-09-24'));
      expect(payload.roast).toMatch(/^Roasted 2026-09-24 \(1[01] days ago\)$/);
    });

    const DAY_MS = 24 * 60 * 60 * 1000;
    /** The day `ms` falls on, on this device's calendar. */
    const dayOn = (ms: number) => {
      const local = new Date(ms);
      return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
    };
    /** The shot event's JSON in the latest user turn. */
    const shotEvent = () => {
      const event = lastUserTurn(requests).find((b) => b.type === 'text' && b.text.startsWith('[event:shot_completed]')) as { text: string };
      return JSON.parse(event.text.split('\n')[1]!) as { roast: string | null; today: string };
    };
    async function pickedChelcheleThenShot(beforeShot: () => void) {
      await openBag();
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.pickBean('batch-chel');
      scripts.push(() => [text('Loaded.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      beforeShot();
      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    }

    it('reads the batch again for the roast: a thaw recorded in Decaid after the pick counts', async () => {
      stockLibrary();
      const chel = machine.batches.find((batch) => batch.id === 'batch-chel')!;
      delete chel.unfreezeDate;
      await pickedChelcheleThenShot(() => {
        // Picked while still frozen, thawed in Decaid that day; the shot comes ten days later.
        chel.unfreezeDate = '2026-10-03T00:00:00.000';
        nowMs += 10 * DAY_MS;
      });
      const { roast } = shotEvent();
      expect(roast).toBe(roastToday('2026-09-03', { freezeDate: '2026-09-04', unfreezeDate: '2026-10-03' }));
      expect(roast).not.toBe(roastToday('2026-09-03', { freezeDate: '2026-09-04', unfreezeDate: null }));
      expect(callsOf('listAllBatches').at(-1)!.args).toEqual([{ includeArchived: true }]);
    });

    it('takes the freezer dates the card had while Decaid cannot be read', async () => {
      stockLibrary();
      await pickedChelcheleThenShot(() => {
        machine.batches.find((batch) => batch.id === 'batch-chel')!.unfreezeDate = '2026-10-01T00:00:00.000';
        machine.failBeanCalls = 1;
      });
      expect(machine.failBeanCalls).toBe(0);
      expect(shotEvent().roast).toBe(roastToday('2026-09-03', { freezeDate: '2026-09-04', unfreezeDate: '2026-09-16' }));
    });

    it('tells the coach the day of each shot too, for a roast date said in words after intake', async () => {
      await throughTemplatePick();
      const intakeDay = dayOn(nowMs);
      expect(intakeContext().today).toBe(intakeDay);
      nowMs += 5 * DAY_MS;
      scripts.push(() => [text('Got it.'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
      expect(shotEvent().today).toBe(dayOn(nowMs));
      expect(shotEvent().today).not.toBe(intakeDay);
    });
  });

  // -------------------------------------------------------------------------
  // 6.5: DYE2's recent setups
  // -------------------------------------------------------------------------

  describe("DYE2's recent setups (6.5)", () => {
    const recentFor = (batchId: string, grind: string) => ({
      id: `recent:${grind}`,
      auto: true,
      snapshot: { profileTitle: 'D-Flow / default', beanBatchId: batchId, coffeeName: 'Red Brick', coffeeRoaster: 'Square Mile Coffee Roasters', grindSetting: grind, dose: 18, drink: 36 },
      capturedAt: '2026-10-01T07:00:00.000',
    });

    /** Pick Red Brick; the coach looks at DYE2 before it suggests anything. */
    async function setupsAtIntake(addToLibrary: () => void = () => {}): Promise<unknown> {
      stockLibrary();
      addToLibrary();
      await openBag();
      scripts.push(() => [toolUse('t-dye2', TOOL.getRecentSetups, {})]);
      scripts.push(() => [text('Lovely.'), proposeTemplates]);
      await engine.pickBean('batch-red');
      const answer = requests[1]![requests[1]!.length - 1]!.content[0] as ToolResultBlock;
      return { content: answer.content, isError: answer.is_error ?? false };
    }

    it("answers from DYE2's endpoint while it is loaded, for this bag's batch, with DYE2's kit", async () => {
      loadedPlugins.add(PLUGIN.dye2);
      machine.pluginEndpoints.set('dye2.reaplugin/recent-favs', [recentFor('batch-red', '4.2'), recentFor('batch-other', '9')]);
      machine.store.set('dye2.reaplugin/equipment', [{ id: 'eqp-1', name: 'WDT tool' }]);
      machine.store.set('dye2.reaplugin/baskets', [{ id: 'bskt-1', name: 'VST 18g' }]);
      const { content, isError } = (await setupsAtIntake()) as { content: string; isError: boolean };
      expect(isError).toBe(false);
      expect(JSON.parse(content)).toEqual({
        available: true,
        setups: [
          {
            kind: 'recent',
            sameBatch: true,
            profileTitle: 'D-Flow / default',
            grindSetting: '4.2',
            doseG: 18,
            yieldG: 36,
            rpm: null,
            basket: null,
            date: '2026-10-01',
          },
        ],
        equipment: ['WDT tool'],
        baskets: ['VST 18g'],
      });
      expect(callsOf('getPluginEndpoint').map((c) => c.args)).toEqual([['dye2.reaplugin', 'recent-favs']]);
    });

    it("counts the setups of the same bean's earlier batches too, archived ones included, as another batch", async () => {
      loadedPlugins.add(PLUGIN.dye2);
      machine.pluginEndpoints.set('dye2.reaplugin/recent-favs', [
        recentFor('batch-red', '4.2'),
        recentFor('batch-red-old', '4.6'),
        recentFor('batch-red-archived', '4.8'),
        recentFor('batch-chel', '9'),
      ]);
      const { content } = (await setupsAtIntake(() => machine.batches.push(libraryBatch('batch-red-archived', 'bean-red', { archived: true })))) as {
        content: string;
      };
      expect((JSON.parse(content).setups as Array<{ grindSetting: string; sameBatch: boolean }>).map((s) => [s.grindSetting, s.sameBatch])).toEqual([
        ['4.2', true],
        ['4.6', false],
        ['4.8', false],
      ]);
      expect(callsOf('listAllBatches').at(-1)!.args).toEqual([{ includeArchived: true }]);
    });

    it("reads DYE2's keys from the store when it is not loaded", async () => {
      machine.store.set('dye2.reaplugin/autoFavourites', [recentFor('batch-red', '4.5')]);
      const { content } = (await setupsAtIntake()) as { content: string };
      expect(JSON.parse(content)).toMatchObject({ available: true, setups: [{ grindSetting: '4.5' }] });
      expect(callsOf('getPluginEndpoint')).toEqual([]);
    });

    it('answers {"available":false} without DYE2', async () => {
      const { content, isError } = (await setupsAtIntake()) as { content: string; isError: boolean };
      expect(isError).toBe(false);
      expect(JSON.parse(content)).toEqual({ available: false });
    });

    it("says so when Decaid's store cannot be read", async () => {
      machine.store.set('dye2.reaplugin/autoFavourites', () => {
        throw unreachable('/api/v1/store/dye2.reaplugin/autoFavourites');
      });
      const { content, isError } = (await setupsAtIntake()) as { content: string; isError: boolean };
      expect(isError).toBe(true);
      expect(content).toBe("Decaid can't be reached right now, so DYE2's setups could not be read.");
    });
  });

  // -------------------------------------------------------------------------
  // 6.4: the Visualizer link
  // -------------------------------------------------------------------------

  describe('the Visualizer link (6.4)', () => {
    const URL = 'https://visualizer.coffee/shots/viz-1';
    type ShotPart = Extract<CoachUiPart, { kind: 'shot' }>;
    const shotCard = () => allParts().find((p): p is ShotPart => p.kind === 'shot');
    const lastUploadReads = () => callsOf('readStore').filter((c) => c.args[1] === 'lastUploadedShot');

    it('puts On Visualizer on the shot card and the iteration once the plugin uploaded the shot', async () => {
      loadedPlugins.add(PLUGIN.visualizer);
      let reads = 0;
      machine.store.set('visualizer.reaplugin/lastUploadedShot', () => (++reads < 3 ? 'shot-0' : 'shot-1'));
      machine.store.set('visualizer.reaplugin/lastVisualizerId', 'viz-1');
      await throughShot();
      await vi.waitFor(() => expect(shotCard()?.visualizerUrl).toBe(URL));
      await vi.waitFor(async () => expect((await storage.iterations.listAll())[0]!.visualizerUrl).toBe(URL));
      expect(lastUploadReads()).toHaveLength(3);
      // Kept with the chat, so the card shows it after a reload too.
      await drain();
      const stored = await storage.conversations.get(engine.getState().activeBag!.conversationId);
      expect(stored!.uiMessages.flatMap((m) => m.parts).find((p) => p.kind === 'shot')).toMatchObject({ visualizerUrl: URL });
    });

    it('shows the link on the card at once, and keeps it in storage in turn with the change being confirmed', async () => {
      // Each 3 s wait ends when the test says.
      let endWait: (() => void) | null = null;
      engine.dispose();
      engine = build({
        clock: {
          now: () => new Date(nowMs),
          sleep: (ms) => (ms === 3000 ? new Promise<void>((resolve) => (endWait = resolve)) : Promise.resolve()),
        },
      });
      await engine.start();
      loadedPlugins.add(PLUGIN.visualizer);
      machine.store.set('visualizer.reaplugin/lastUploadedShot', 'shot-1');
      machine.store.set('visualizer.reaplugin/lastVisualizerId', 'viz-1');
      await throughProposal();
      await vi.waitFor(() => expect(endWait).not.toBeNull());
      // Confirm, and the machine takes its time: the engine is busy until it answers.
      machine.barrier = 'hold';
      scripts.push(() => [text('Done.')]);
      const confirming = engine.confirmChange('t-adj');
      await vi.waitFor(() => expect(machine.held).not.toBeNull());
      endWait!();
      await vi.waitFor(() => expect(shotCard()?.visualizerUrl).toBe(URL));
      // Stored only once the engine's turn comes, never inside another action's writes.
      expect((await storage.iterations.listAll())[0]!.visualizerUrl).toBeUndefined();
      machine.held!.resolve('loaded');
      await confirming;
      await drain();
      expect((await storage.iterations.listAll())[0]).toMatchObject({ outcome: 'applied', visualizerUrl: URL });
      const stored = await storage.conversations.get(engine.getState().activeBag!.conversationId);
      expect(stored!.uiMessages.flatMap((m) => m.parts).find((p) => p.kind === 'shot')).toMatchObject({ visualizerUrl: URL });
    });

    it('looks every 3 s and stops after 30 s without a match', async () => {
      engine.dispose();
      const sleeps: number[] = [];
      engine = build({ clock: { now: () => new Date(nowMs), sleep: async (ms) => void sleeps.push(ms) } });
      await engine.start();
      loadedPlugins.add(PLUGIN.visualizer);
      machine.store.set('visualizer.reaplugin/lastUploadedShot', 'shot-0');
      await throughShot();
      await vi.waitFor(() => expect(lastUploadReads()).toHaveLength(10));
      await drain();
      expect(lastUploadReads()).toHaveLength(10);
      expect(sleeps.filter((ms) => ms === 3000)).toHaveLength(10);
      expect(shotCard()!.visualizerUrl).toBeUndefined();
      expect((await storage.iterations.listAll())[0]!.visualizerUrl ?? null).toBeNull();
    });

    it('stops after 30 s of time, however long each look takes', async () => {
      engine.dispose();
      engine = build({ clock: { now: () => new Date(nowMs), sleep: async (ms) => void (nowMs += ms) } });
      await engine.start();
      loadedPlugins.add(PLUGIN.visualizer);
      // Each look takes Decaid 2 s: 5 s a round, so six rounds fill the 30 s.
      machine.store.set('visualizer.reaplugin/lastUploadedShot', () => {
        nowMs += 2000;
        return 'shot-0';
      });
      await throughShot();
      await vi.waitFor(() => expect(lastUploadReads()).toHaveLength(6));
      await drain();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(lastUploadReads()).toHaveLength(6);
    });

    it('looks for nothing without the plugin', async () => {
      machine.store.set('visualizer.reaplugin/lastUploadedShot', 'shot-1');
      await throughShot();
      await drain();
      expect(callsOf('readStore')).toEqual([]);
      expect(shotCard()!.visualizerUrl).toBeUndefined();
    });
  });

  // -------------------------------------------------------------------------
  // D101: the rating on Decaid's own rating scale
  // -------------------------------------------------------------------------

  describe("Decaid's rating scale (D101)", () => {
    it('writes ten times the running score on a Decaid that rates out of 100', async () => {
      machine.enjoymentScale = 100;
      await throughShot();
      await engine.rateShot('shot-1', 'worse');
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')).toMatchObject({ enjoyment: 50, extras: { cafai: { verdict: 'worse' } } }));
      await pullAnother('shot-2');
      await engine.rateShot('shot-2', 'muchBetter');
      await vi.waitFor(() => expect(machine.annotations.get('shot-2')).toMatchObject({ enjoyment: 70 }));
    });

    it('converts old stars by the scale when the next shot is compared with them', async () => {
      machine.enjoymentScale = 100;
      await throughShot();
      await asStoredBefore(before(3));
      await pullAnother('shot-2');
      await engine.rateShot('shot-2', 'worse');
      await vi.waitFor(() => expect(machine.annotations.get('shot-2')).toMatchObject({ enjoyment: 50 }));
    });

    it('asks Decaid its scale once per session, and only when the first rating goes out', async () => {
      await throughShot();
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await vi.waitFor(() => expect(callsOf('updateShot')).toHaveLength(1));
      expect(callsOf('probeEnjoymentScale')).toEqual([]);

      await engine.rateShot('shot-1', 'better');
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')).toMatchObject({ enjoyment: 5 }));
      await pullAnother('shot-2');
      await engine.rateShot('shot-2', 'worse');
      await vi.waitFor(() => expect(machine.annotations.get('shot-2')).toMatchObject({ enjoyment: 4 }));
      expect(callsOf('probeEnjoymentScale')).toHaveLength(1);
    });

    it('holds the rating while Decaid cannot say its scale, sends the taste meanwhile, and asks again at the next try', async () => {
      machine.enjoymentScale = null;
      await throughShot();
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await engine.rateShot('shot-1', 'muchBetter');
      await vi.waitFor(() => expect(callsOf('probeEnjoymentScale')).toHaveLength(1));
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      expect(machine.annotations.get('shot-1')).toMatchObject({ espressoNotes: 'Taste: Sour. Kiambu AA v1 (CafAI)' });
      expect(machine.annotations.get('shot-1')).not.toHaveProperty('enjoyment');

      machine.enjoymentScale = 10;
      timers.fire();
      await vi.waitFor(() =>
        expect(machine.annotations.get('shot-1')).toMatchObject({
          espressoNotes: 'Taste: Sour. Kiambu AA v1 (CafAI)',
          enjoyment: 5,
          extras: { cafai: { selected: ['Sour'], verdict: 'muchBetter' } },
        }),
      );
      expect(callsOf('probeEnjoymentScale')).toHaveLength(2);
      expect(timers.delays()).toEqual([]);
    });

    it('after an answer that tells neither scale, asks again once per shot, not at every try', async () => {
      machine.enjoymentScale = 'unreadable';
      await throughShot();
      await engine.rateShot('shot-1', 'better');
      await vi.waitFor(() => expect(callsOf('probeEnjoymentScale')).toHaveLength(1));
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      timers.fire();
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      decaidBack();
      await drain();
      expect(callsOf('probeEnjoymentScale')).toHaveLength(1);
      expect(machine.annotations.get('shot-1')).toBeUndefined();

      // The next shot asks once more; this time Decaid answers.
      machine.enjoymentScale = 10;
      scripts.push(() => [text('Again?'), askTaste]);
      telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')).toMatchObject({ enjoyment: 5, extras: { cafai: { verdict: 'better' } } }));
      expect(callsOf('probeEnjoymentScale')).toHaveLength(2);
      await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
    });
  });

  // -------------------------------------------------------------------------
  // 5.10-5.12: refused writes, the barrier, shot credit
  // -------------------------------------------------------------------------

  describe('writes Decaid refuses (5.11)', () => {
    const refusal = (status: number) =>
      new GatewayError(status, '/api/v1/shots/shot-1', 'enjoyment must be between 0 and 10', 'http', {
        error: 'Invalid request',
        message: 'Invalid argument(s): enjoyment must be between 0 and 10',
      });
    const refusals = () => notices().filter((p) => p.text.startsWith('Decaid would not save'));
    const drift = () => driftLog.list().map(({ source, problem }) => [source, problem]);

    beforeEach(() => {
      driftLog.clear();
      vi.spyOn(console, 'warn').mockImplementation(() => {});
    });

    it('drops a rating Decaid refuses, reports it, says once why, and never sends it again', async () => {
      await throughShot();
      machine.shotRefusal = refusal(400);
      await engine.rateShot('shot-1', 'better');
      await vi.waitFor(() => expect(refusals()).toHaveLength(1));
      expect(refusals()[0]).toEqual({
        kind: 'notice',
        tone: 'warning',
        text: 'Decaid would not save the rating for this shot: enjoyment must be between 0 and 10.',
      });
      expect(drift()).toContainEqual(['PUT /api/v1/shots/{id}', 'annotations: refused (HTTP 400)']);
      expect(timers.delays()).toEqual([]);

      decaidBack();
      await drain();
      expect(callsOf('updateShot (refused)')).toHaveLength(1);
      expect(callsOf('updateShot')).toEqual([]);
      expect(refusals()).toHaveLength(1);
    });

    it("says so in the shot's own bag when another bag is open by then, never in the bag on screen", async () => {
      const said = 'Decaid would not save the rating for this shot: enjoyment must be between 0 and 10.';
      const storedNotices = async (bag: Bag) =>
        ((await storage.conversations.get(bag.conversationId))?.uiMessages ?? [])
          .flatMap((m) => m.parts)
          .flatMap((part) => (part.kind === 'notice' ? [part.text] : []));
      await throughShot();
      const rated = engine.getState().activeBag!;
      // Rated while Decaid is away: the rating waits in the outbox.
      machine.failShotUpdates = 1;
      await engine.rateShot('shot-1', 'better');
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      await engine.newBag();
      const open = engine.getState().activeBag!;
      expect(open.id).not.toBe(rated.id);

      // Decaid is back and refuses the rating.
      machine.shotRefusal = refusal(400);
      decaidBack();
      await vi.waitFor(async () => expect(await storedNotices(rated)).toContain(said));
      await drain();
      expect(refusals()).toEqual([]);
      expect(await storedNotices(open)).not.toContain(said);

      await engine.selectBag(rated.id);
      expect(refusals().map((p) => p.text)).toEqual([said]);
    });

    it('names the taste when Decaid refuses the notes', async () => {
      await throughShot();
      machine.shotRefusal = new GatewayError(400, '/api/v1/shots/shot-1', 'Decaid answered HTTP 400 for /api/v1/shots/shot-1.', 'http');
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await vi.waitFor(() => expect(refusals()).toHaveLength(1));
      expect(refusals()[0]!.text).toBe('Decaid would not save the taste for this shot: Decaid answered HTTP 400 for /api/v1/shots/shot-1.');
    });

    it('drops the taste with a plain notice when the record cannot be read, never counting it as saved', async () => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      await throughShot();
      machine.unreadableRecords = true;
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      const notSaved = () => notices().filter((p) => p.text.startsWith('CafAI could not save'));
      await vi.waitFor(() => expect(notSaved()).toHaveLength(1));
      // The detail goes to the log Decaid keeps, not into the chat.
      expect(notSaved()[0]).toEqual({ kind: 'notice', tone: 'warning', text: 'CafAI could not save the taste for this shot.' });
      expect(logged).toHaveBeenCalledWith('CafAI could not save the taste for this shot:', "Decaid sent a reply CafAI doesn't recognise.");
      expect(callsOf('updateShot')).toEqual([]);
      expect(timers.delays()).toEqual([]);
    });

    it('still sends a reading and a verdict that wait with the taste when the record cannot be read, and names the taste alone', async () => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
      await throughShot();
      // A reading and a verdict Decaid could not take wait in the outbox; the taste answer joins them.
      machine.failShotUpdates = 2;
      await engine.setShotTds('shot-1', 8.5);
      await engine.rateShot('shot-1', 'better');
      await vi.waitFor(() => expect(machine.failShotUpdates).toBe(0));
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      machine.unreadableRecords = true;
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);

      const notSaved = () => notices().filter((p) => p.text.startsWith('CafAI could not save'));
      await vi.waitFor(() => expect(notSaved()).toHaveLength(1));
      expect(notSaved()[0]).toEqual({ kind: 'notice', tone: 'warning', text: 'CafAI could not save the taste for this shot.' });
      expect(logged).toHaveBeenCalledWith('CafAI could not save the taste for this shot:', "Decaid sent a reply CafAI doesn't recognise.");
      // The TDS write needs no read, nor does the verdict: both went, without the taste's notes.
      expect(callsOf('updateShot')).toHaveLength(1);
      expect(callsOf('updateShot')[0]!.args).toEqual([
        'shot-1',
        { annotations: { drinkTds: 8.5, drinkEy: 23.7, enjoyment: 5, extras: { cafai: { verdict: 'better', comparedWith: { kind: 'usual' } } } } },
      ]);
      // Nothing waits, and nothing is said again.
      expect(timers.delays()).toEqual([]);
      decaidBack();
      await drain();
      expect(callsOf('updateShot')).toHaveLength(1);
      expect(notSaved()).toHaveLength(1);
    });

    it('keeps a verdict waiting for the rating scale when the taste cannot be read, and sends it once Decaid says the scale', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      await throughShot();
      // Decaid has not said its rating scale yet (D101): the verdict waits for it.
      machine.enjoymentScale = null;
      await engine.rateShot('shot-1', 'better');
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      machine.unreadableRecords = true;
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      const notSaved = () => notices().filter((p) => p.text.startsWith('CafAI could not save'));
      await vi.waitFor(() => expect(notSaved().map((p) => p.text)).toEqual(['CafAI could not save the taste for this shot.']));
      expect(callsOf('updateShot')).toEqual([]);
      expect(timers.delays()).toEqual([30_000]);

      machine.enjoymentScale = 10;
      timers.fire();
      await vi.waitFor(() => expect(callsOf('updateShot')).toHaveLength(1));
      expect(callsOf('updateShot')[0]!.args).toEqual(['shot-1', { annotations: { enjoyment: 5, extras: { cafai: { verdict: 'better', comparedWith: { kind: 'usual' } } } } }]);
      await drain();
      expect(notSaved()).toHaveLength(1);
    });

    it('names the taste and the TDS in one notice when Decaid no longer has the shot to take either', async () => {
      await throughShot();
      machine.failShotUpdates = 1;
      await engine.setShotTds('shot-1', 8.5);
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      // The shot is gone from Decaid: its record is not found, and a write to it is refused.
      machine.missingShots.add('shot-1');
      machine.shotRefusal = new GatewayError(404, '/api/v1/shots/shot-1', 'Shot not found', 'http', { error: 'Shot not found' });
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await vi.waitFor(() => expect(refusals()).toHaveLength(1));
      expect(refusals()[0]!.text).toBe('Decaid would not save the taste and the TDS for this shot: Shot not found.');
      expect(drift()).toContainEqual(['PUT /api/v1/shots/{id}', 'annotations: refused (HTTP 404)']);
      await drain();
      expect(refusals()).toHaveLength(1);
      expect(timers.delays()).toEqual([]);
    });

    it('reports a record Decaid no longer has under the read, not as a refused write', async () => {
      await throughShot();
      machine.missingShots.add('shot-1');
      scripts.push(() => [text('Thanks.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      await vi.waitFor(() => expect(refusals()).toHaveLength(1));
      expect(refusals()[0]!.text).toBe('Decaid would not save the taste for this shot: Shot not found.');
      expect(drift()).toContainEqual(['GET /api/v1/shots/{id}', 'record: refused (HTTP 404)']);
      expect(drift().filter(([source]) => source === 'PUT /api/v1/shots/{id}')).toEqual([]);
      expect(callsOf('updateShot')).toEqual([]);
    });

    it('keeps a write Decaid answered 409 or 503, says nothing, and sends it once Decaid takes it', async () => {
      await throughShot();
      machine.shotRefusal = refusal(409);
      await engine.rateShot('shot-1', 'better');
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      machine.shotRefusal = refusal(503);
      timers.fire();
      await vi.waitFor(() => expect(callsOf('updateShot (refused)')).toHaveLength(2));
      await vi.waitFor(() => expect(timers.delays()).toEqual([30_000]));
      timers.fire();
      await vi.waitFor(() => expect(machine.annotations.get('shot-1')).toMatchObject({ enjoyment: 5 }));
      expect(refusals()).toEqual([]);
    });

    it('drops a grinder Decaid refuses, and says so instead of promising to send it later', async () => {
      await throughTemplatePick();
      await storage.settings.update({ grinderSetting: '14' });
      machine.workflowRefusal = new GatewayError(400, '/api/v1/workflow', 'grinderSetting must be a string', 'http');
      await engine.refresh();
      await vi.waitFor(() => expect(refusals()).toHaveLength(1));
      expect(refusals()[0]!.text).toBe('Decaid would not save the grinder for the next shots: grinderSetting must be a string.');
      expect(notices().some((p) => p.text.startsWith("Decaid can't be reached"))).toBe(false);
      expect(timers.delays()).toEqual([]);
      expect(drift()).toContainEqual(['PUT /api/v1/workflow', 'context: refused (HTTP 400)']);
    });
  });

  it('says once per session that this Decaid cannot confirm the machine took a profile (5.12)', async () => {
    const said = 'This Decaid cannot confirm that the machine took a profile, so CafAI will assume it did.';
    machine.barrier = 'unsupported';
    await throughProposal();
    scripts.push(() => [text('Done.')]);
    await engine.confirmChange('t-adj');
    expect(callsOf('activateProfile')).toHaveLength(2);
    expect(notices().filter((p) => p.text === said)).toEqual([{ kind: 'notice', tone: 'info', text: said }]);
  });

  it("credits a shot whose record does not say which profile ran, reports it, and says so (5.10)", async () => {
    driftLog.clear();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await throughTemplatePick();
    machine.recordsWithoutProfile = true;
    expect(await shotIsCredited('shot-1')).toBe(true);
    expect(notices().filter((p) => p.text.startsWith("Decaid's record"))).toEqual([
      { kind: 'notice', tone: 'info', text: "Decaid's record did not say which profile ran; CafAI counted it for v1." },
    ]);
    expect(driftLog.list().map(({ source, problem }) => [source, problem])).toContainEqual([
      'GET /api/v1/shots/{id}',
      'workflow.profile: missing',
    ]);
  });

  // -------------------------------------------------------------------------
  // D100: bags back from Decaid's backup
  // -------------------------------------------------------------------------

  describe("bags back from Decaid's backup (5.4, 5.5)", () => {
    const BACK = "Your bags are back from Decaid's backup.";
    const at = '2026-10-01T08:00:00.000Z';
    const restoredBag: Bag = {
      id: 'bag-restored',
      name: 'Kiambu AA',
      roaster: 'Square Mile',
      origin: null,
      roastLevel: 'light',
      process: null,
      notes: null,
      templateId: null,
      activeVersionId: null,
      conversationId: 'conv-restored',
      archived: false,
      createdAt: at,
      updatedAt: at,
    };

    async function backupLanded() {
      await storage.bags.put(restoredBag);
      await storage.conversations.put({ id: 'conv-restored', bagId: 'bag-restored', apiMessages: [], uiMessages: [], createdAt: at, updatedAt: at });
      await storage.settings.update({ activeBagId: 'bag-restored' });
    }

    it('reads bags that came back after start, opens the last one, and says once that they are back', async () => {
      expect(engine.getState()).toMatchObject({ bags: [], phase: 'no_bag', restoredFromBackup: false });
      await backupLanded();
      await engine.restored();
      expect(engine.getState()).toMatchObject({ restoredFromBackup: true, activeBag: { id: 'bag-restored' } });
      expect(engine.getState().bags.map((b) => b.id)).toEqual(['bag-restored']);
      expect(notices().at(-1)).toEqual({ kind: 'notice', tone: 'success', text: BACK });
      expect((await storage.conversations.get('conv-restored'))!.uiMessages.at(-1)!.parts).toEqual([
        { kind: 'notice', tone: 'success', text: BACK },
      ]);

      await engine.restored();
      expect(notices().filter((p) => p.text === BACK)).toHaveLength(1);
    });

    it('starts knowing the start-up restore brought the bags back, for the key card (5.5)', async () => {
      engine.dispose();
      storage.apiKey = null;
      await backupLanded();
      engine = build({ restoredFromBackup: true });
      await engine.start();
      expect(engine.getState()).toMatchObject({ hasApiKey: false, restoredFromBackup: true, activeBag: { id: 'bag-restored' } });
      expect(notices().some((p) => p.text === BACK)).toBe(false);
    });
  });
});

// ---------------------------------------------------------------------------
// D237, D240, D243: what each reply is for, how hard the coach thinks, and the budget
// ---------------------------------------------------------------------------

describe("the coach's spend in the engine (D237, D240, D243)", () => {
  let storage: FakeStorage;
  let telemetry: FakeTelemetry;
  let runs: RunRequest[];
  let scripts: Script[];
  let engine: CoachEngine;
  let nowMs: number;

  function build(extra: Partial<EngineDeps> = {}): CoachEngine {
    let counter = 0;
    return createCoachEngine({
      storage,
      telemetry,
      api: makeApi([]),
      coach,
      llm: makeLlm(scripts, [], runs),
      clock: { now: () => new Date(nowMs), sleep: async () => {} },
      newId: (prefix) => `${prefix}-${++counter}`,
      timers: manualTimers().timers,
      checkTimers: manualTimers().timers,
      ...extra,
    });
  }

  beforeEach(async () => {
    storage = createFakeStorage();
    storage.apiKey = 'sk-ant-test';
    telemetry = createFakeTelemetry();
    runs = [];
    scripts = [];
    nowMs = Date.parse('2026-10-03T08:00:00Z');
    reader.asked = [];
    reader.answer = null;
    engine = build();
    await engine.start();
  });

  afterEach(() => {
    engine.dispose();
  });

  /** Intake, a template, then a credited shot whose reply asks how it tasted. */
  async function throughShot(): Promise<void> {
    await engine.newBag();
    scripts.push(() => [text('Lovely. Here is where I would start.'), saveBag, proposeTemplates]);
    await engine.sendText('Kiambu AA, light, washed');
    scripts.push(() => [text('Loaded. Pull a shot.')]);
    await engine.pickTemplate('t-tpl', 'd-flow');
    scripts.push(() => [text('Got it.'), askTaste]);
    telemetry.emitShot({ type: 'finished', shotId: 'shot-1', stopReason: 'targetWeight' });
    await vi.waitFor(() => expect(engine.getState().phase).toBe('awaiting_feedback'));
  }

  describe('what each reply is for (D237)', () => {
    it("asks the coach's reply after a credited shot as a shot's, and every other as a reply", async () => {
      await throughShot();
      expect(runs.map((run) => run.purpose)).toEqual(['reply', 'reply', 'shot']);
      scripts.push(() => [text('Sour, then. Grind finer.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      expect(runs.at(-1)!.purpose).toBe('reply');
    });

    it("asks a Retry as a reply, even of a shot's", async () => {
      await throughShot();
      scripts.push(() => {
        throw new LlmError('overloaded', 'Anthropic is overloaded right now.');
      });
      telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(engine.getState().error).toBe('Anthropic is overloaded right now.'));
      expect(runs.at(-1)!.purpose).toBe('shot');
      scripts.push(() => [text('There it is.')]);
      await engine.retry();
      expect(runs.at(-1)!.purpose).toBe('reply');
    });
  });

  describe('how hard the coach thinks (D243)', () => {
    it('thinks at medium, as it always has (D30), until someone chooses', async () => {
      await throughShot();
      expect(runs.map((run) => run.effort)).toEqual(['medium', 'medium', 'medium']);
    });

    it('thinks as chosen in Settings from the next reply on, once Settings has the coach read its settings again', async () => {
      await storage.settings.update({ coachEffort: 'high' });
      await engine.refresh();
      await engine.newBag();
      scripts.push(() => [text('Lovely.'), saveBag, proposeTemplates]);
      await engine.sendText('Kiambu AA, light, washed');
      expect(runs.at(-1)!.effort).toBe('high');
      await storage.settings.update({ coachEffort: 'low' });
      await engine.refresh();
      scripts.push(() => [text('Loaded. Pull a shot.')]);
      await engine.pickTemplate('t-tpl', 'd-flow');
      expect(runs.at(-1)!.effort).toBe('low');
    });
  });

  describe('the budget (D240)', () => {
    /** This month's spend on the API key, in millionths of a dollar, as the spend service would say. */
    let spent: number;
    let source: CoachSource;
    let budgetTimers: ReturnType<typeof manualTimers>;
    const dollars = (usd: number) => Math.round(usd * 1_000_000);

    beforeEach(async () => {
      spent = 0;
      source = { kind: 'anthropic', address: '', code: '' };
      budgetTimers = manualTimers();
      engine.dispose();
      engine = build({
        spend: { budget: (budget, now) => budgetState(budget, spent, now ?? new Date(nowMs)) },
        coachSource: { get: async () => source },
        budgetNotes: createBudgetNotes(null),
        budgetTimers: budgetTimers.timers,
      });
      await engine.start();
    });

    async function setBudget(budget: CoachBudget): Promise<void> {
      await storage.settings.update({ coachBudget: budget });
      await engine.refresh();
    }

    const parts = () => engine.getState().messages.flatMap((m) => m.parts);
    const pauseCards = () => parts().filter((part) => part.kind === 'budgetPaused');
    const budgetNotices = () => parts().flatMap((part) => (part.kind === 'notice' && part.text.includes('budget') ? [part.text] : []));
    const said = () => parts().flatMap((part) => (part.kind === 'text' ? [part.text] : []));
    const newest = () => engine.getState().messages.at(-1)!.parts;

    it('sends nothing while the month reached the budget with the pause on: the pause card stands in for the reply, and the shot still shows', async () => {
      await throughShot();
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(5);
      const asked = runs.length;
      await engine.sendText('How was that one?');
      expect(runs).toHaveLength(asked);
      expect(newest()).toEqual([{ kind: 'budgetPaused', budgetUsd: 5, resumesOn: '2026-11-01' }]);
      expect(engine.getState()).toMatchObject({ busy: false, error: null });
      telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(parts().some((part) => part.kind === 'shot' && part.shotId === 'shot-2')).toBe(true));
      await vi.waitFor(() => expect(newest()).toEqual([{ kind: 'budgetPaused', budgetUsd: 5, resumesOn: '2026-11-01' }]));
      expect(runs).toHaveLength(asked);
      // Kept with the chat, as any card is.
      const stored = await storage.conversations.get(engine.getState().activeBag!.conversationId);
      expect(stored!.uiMessages.at(-1)!.parts).toEqual([{ kind: 'budgetPaused', budgetUsd: 5, resumesOn: '2026-11-01' }]);
    });

    it('says the pause once however often the coach is asked again before anything else is said', async () => {
      await throughShot();
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(6);
      await engine.sendText('Hello?');
      await engine.refresh();
      expect(pauseCards()).toHaveLength(1);
    });

    it('sends the reply that waited once the budget is raised, as a reply', async () => {
      await throughShot();
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(5);
      await engine.sendText('How was that one?');
      const asked = runs.length;
      scripts.push(() => [text('Grind a step finer.')]);
      await setBudget({ monthlyUsd: 10, pauseAtBudget: true });
      expect(runs).toHaveLength(asked + 1);
      expect(runs.at(-1)!.purpose).toBe('reply');
      expect(engine.getState().messages.at(-1)!.parts).toEqual([{ kind: 'text', text: 'Grind a step finer.' }]);
    });

    it("sends a shot's reply that waited as a shot's, so the usage counts it among replies after shots", async () => {
      await throughShot();
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(5);
      const asked = runs.length;
      telemetry.emitShot({ type: 'finished', shotId: 'shot-2', stopReason: 'targetWeight' });
      await vi.waitFor(() => expect(newest()).toEqual([{ kind: 'budgetPaused', budgetUsd: 5, resumesOn: '2026-11-01' }]));
      expect(runs).toHaveLength(asked);
      scripts.push(() => [text('That one ran fast.')]);
      await setBudget({ monthlyUsd: 10, pauseAtBudget: true });
      expect(runs).toHaveLength(asked + 1);
      expect(runs.at(-1)!.purpose).toBe('shot');
    });

    it("leaves the reply that waited to Retry once another bag is opened, and sends none of that bag's in its place", async () => {
      // Another bag whose last reply did not finish.
      await engine.newBag();
      scripts.push(() => {
        throw new LlmError('overloaded', 'Anthropic is overloaded right now.');
      });
      await engine.sendText('Kiambu AA, light, washed');
      const other = engine.getState().activeBag!.id;
      await throughShot();
      const first = engine.getState().activeBag!.id;
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(5);
      await engine.sendText('How was that one?');
      const asked = runs.length;
      await engine.selectBag(other);
      expect(budgetTimers.delays()).toEqual([]);
      await setBudget({ monthlyUsd: 10, pauseAtBudget: true });
      expect(runs).toHaveLength(asked);
      await engine.selectBag(first);
      expect(runs).toHaveLength(asked);
      expect(engine.getState().error).toBe("The coach's last reply did not finish. Tap Retry to ask again.");
    });

    it('sends it once the pause is turned off, or the budget cleared', async () => {
      await throughShot();
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(5);
      await engine.sendText('One');
      scripts.push(() => [text('Off.')]);
      await setBudget({ monthlyUsd: 5, pauseAtBudget: false });
      expect(said()).toContain('Off.');
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      await engine.sendText('Two');
      scripts.push(() => [text('Cleared.')]);
      await setBudget({ monthlyUsd: null, pauseAtBudget: true });
      expect(newest()).toEqual([{ kind: 'text', text: 'Cleared.' }]);
    });

    it('leaves a paused coach paused when its settings are read again unchanged', async () => {
      await throughShot();
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(5);
      await engine.sendText('How was that one?');
      const asked = runs.length;
      await engine.refresh();
      expect(runs).toHaveLength(asked);
    });

    it('looks again as the month turns, at least hourly, and sends the reply that waited when a new month begins', async () => {
      await throughShot();
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(5);
      await engine.sendText('How was that one?');
      const asked = runs.length;
      expect(budgetTimers.delays()).toEqual([60 * 60 * 1000]);
      budgetTimers.fire();
      await drainEngine();
      expect(runs).toHaveLength(asked);
      expect(budgetTimers.delays()).toEqual([60 * 60 * 1000]);
      // 1 November: a new month, nothing spent in it yet.
      nowMs = new Date(2026, 10, 1, 0, 0, 5).getTime();
      spent = 0;
      scripts.push(() => [text('Back again.')]);
      budgetTimers.fire();
      await vi.waitFor(() => expect(runs).toHaveLength(asked + 1));
      expect(budgetTimers.delays()).toEqual([]);
    });

    it('warns once a month at 80 % and once at 100 %, after the reply that got there, and keeps coaching without the pause', async () => {
      await setBudget({ monthlyUsd: 5, pauseAtBudget: false });
      await throughShot();
      expect(budgetNotices()).toEqual([]);
      spent = dollars(4.02);
      scripts.push(() => [text('Sour. Grind finer.')]);
      await engine.answerOptions('t-ask', ['Sour'], null);
      expect(newest()).toEqual([{ kind: 'notice', tone: 'info', text: 'The coach has used $4.02 of your $5 budget this month.' }]);
      scripts.push(() => [text('Noted.')]);
      await engine.sendText('Thanks');
      spent = dollars(5.2);
      scripts.push(() => [text('Noted again.')]);
      await engine.sendText('And now?');
      expect(newest()).toEqual([{ kind: 'notice', tone: 'warning', text: "This month's coach spend reached your $5 budget." }]);
      scripts.push(() => [text('Still here.')]);
      await engine.sendText('Still there?');
      expect(newest()).toEqual([{ kind: 'text', text: 'Still here.' }]);
      expect(budgetNotices()).toEqual(['The coach has used $4.02 of your $5 budget this month.', "This month's coach spend reached your $5 budget."]);
      expect(pauseCards()).toEqual([]);
    });

    it('never pauses or warns while the coach runs on the computer, whose plan pays', async () => {
      source = { kind: 'computer', address: '192.168.1.20:8877', code: 'ABCDEFGH' };
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(9);
      await throughShot();
      expect(pauseCards()).toEqual([]);
      expect(budgetNotices()).toEqual([]);
      expect(runs).toHaveLength(3);
    });

    it('reads no bag photo while paused: the bean card stays open beside the pause card', async () => {
      await setBudget({ monthlyUsd: 5, pauseAtBudget: true });
      spent = dollars(5);
      reader.answer = { ...BLANK_BAG, name: 'Kiambu AA' };
      await engine.newBag();
      await engine.readBagPhoto({ mediaType: 'image/jpeg', data: 'UEhPVE8=' });
      expect(reader.asked).toEqual([]);
      expect(newest()).toEqual([{ kind: 'budgetPaused', budgetUsd: 5, resumesOn: '2026-11-01' }]);
      expect(parts().find((part) => part.kind === 'beanPicker')).toMatchObject({ choice: null });
    });

    it('warns after a bag photo that got there too', async () => {
      await setBudget({ monthlyUsd: 5, pauseAtBudget: false });
      spent = dollars(4.5);
      reader.answer = { ...BLANK_BAG, name: 'Kiambu AA' };
      await engine.newBag();
      await engine.readBagPhoto({ mediaType: 'image/jpeg', data: 'UEhPVE8=' });
      expect(reader.asked).toHaveLength(1);
      expect(budgetNotices()).toEqual(['The coach has used $4.50 of your $5 budget this month.']);
    });

    /** Let what the engine queued run to its end. */
    async function drainEngine(): Promise<void> {
      await engine.declineChange('no-such-card');
    }
  });
});
