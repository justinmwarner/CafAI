/**
 * The coach's tool contract: what the model may call, and the exact input
 * shapes CafAI accepts back. One source of truth for:
 *   - src/llm (turns these zod schemas into strict JSON tool schemas),
 *   - src/coach (validates every model output with them before use),
 *   - src/ui (renders the UI tools as cards and chips),
 *   - mock/anthropic (the scripted fake emits inputs of these shapes).
 *
 * Rules for these schemas (strict tool use):
 *   - no `.optional()`: optional means `.nullable()`, so every key is required;
 *   - min/max/length constraints are enforced client-side by zod only (they
 *     are stripped from the JSON schema sent to the API);
 *   - every tool output is parsed with `safeParse` and then checked by the
 *     coach validators (template ids exist, lever bounds, one variable...).
 */
import { z } from 'zod';
import { FACT_TOPICS } from './facts/types.ts';

export const TOOL = {
  /** UI tool: structured facts about the bag, saved on the bag record. */
  saveBagDetails: 'save_bag_details',
  /** UI tool: 2-5 template suggestions rendered as tappable cards. */
  proposeTemplates: 'propose_templates',
  /** UI tool: a question with tappable options; CafAI appends "Other" last. */
  askUser: 'ask_user',
  /** UI tool: the next change (one variable), shown as a diff with Confirm. */
  proposeAdjustment: 'propose_adjustment',
  /** UI tool: add the grinder the user named to Decaid's grinder library, on a card they confirm (D125). */
  offerGrinder: 'offer_grinder',
  /** Auto tools: read-only named queries over stored shots. No eval. */
  getShotSummary: 'get_shot_summary',
  getShotSeries: 'get_shot_series',
  getPhaseStats: 'get_phase_stats',
  compareShots: 'compare_shots',
  getBagHistory: 'get_bag_history',
  /** Auto tool: DYE2's recent setups for this bag's coffee (D103). Read-only. */
  getRecentSetups: 'get_recent_setups',
  /** Auto tool: one fun fact about this bag, in a block of its own under the reply (D201); offered in the coach's modes only (D198). */
  shareFunFact: 'share_fun_fact',
} as const;

export type ToolName = (typeof TOOL)[keyof typeof TOOL];

/** Tools resolved by a user tap (the engine waits for the user). */
export const UI_TOOLS: readonly ToolName[] = [TOOL.proposeTemplates, TOOL.askUser, TOOL.proposeAdjustment, TOOL.offerGrinder];

/** Tools the engine resolves immediately and sends straight back. */
export const AUTO_TOOLS: readonly ToolName[] = [
  TOOL.saveBagDetails,
  TOOL.getShotSummary,
  TOOL.getShotSeries,
  TOOL.getPhaseStats,
  TOOL.compareShots,
  TOOL.getBagHistory,
  TOOL.getRecentSetups,
  TOOL.shareFunFact,
];

/** The label CafAI always appends as the last option of every ask_user. */
export const OTHER_OPTION = 'Other';

export const ROAST_LEVELS = ['light', 'medium-light', 'medium', 'medium-dark', 'dark'] as const;
export type RoastLevel = (typeof ROAST_LEVELS)[number];

/**
 * One of CafAI's five roast levels, matched whatever the case (a space or an
 * underscore counts as the hyphen): "Medium Light" from Decaid's bean
 * library or a photo of the bag is "medium-light". Null for anything else.
 */
export function toRoastLevel(value: unknown): RoastLevel | null {
  if (typeof value !== 'string') return null;
  const words = value.trim().toLowerCase().replace(/[\s_]+/g, '-');
  return (ROAST_LEVELS as readonly string[]).includes(words) ? (words as RoastLevel) : null;
}

/** The longest text each bag detail takes, in characters (the bag's details card shows the same). */
export const BAG_LIMITS = {
  name: 40,
  roaster: 60,
  origin: 80,
  process: 40,
  notes: 300,
  producer: 80,
  variety: 80,
  altitude: 40,
  other: 500,
} as const;

/**
 * The bag's details added after the first ones (D278): a save_bag_details
 * call written before them (a stored chat replayed after an update, the
 * mock's scripted coach) reads as not knowing them.
 */
export const LATER_BAG_DETAILS = ['roastDate', 'producer', 'variety', 'altitude', 'other'] as const;

export const SaveBagDetailsInput = z.object({
  /** Short name used in profile titles ("<name> v1"), e.g. "Kiambu AA". */
  name: z.string().trim().min(1).max(BAG_LIMITS.name),
  roaster: z.string().max(BAG_LIMITS.roaster).nullable(),
  origin: z.string().max(BAG_LIMITS.origin).nullable(),
  roastLevel: z.enum(ROAST_LEVELS).nullable(),
  process: z.string().max(BAG_LIMITS.process).nullable(),
  /** Tasting notes from the bag, comma separated. */
  notes: z.string().max(BAG_LIMITS.notes).nullable(),
  /** The roast date printed on the bag (6.1). */
  roastDate: z.iso.date().nullable(),
  /** The farm or the producer ("El Paraíso", "Diego Bermúdez"), D278. */
  producer: z.string().max(BAG_LIMITS.producer).nullable(),
  /** The varieties, comma separated ("Castillo, Caturra"). */
  variety: z.string().max(BAG_LIMITS.variety).nullable(),
  /** The altitude as the bag writes it ("1,900-2,100 masl"). */
  altitude: z.string().max(BAG_LIMITS.altitude).nullable(),
  /** Anything else on the bag or in the barista's own words: a lot, a harvest, a fermentation, a note to self. */
  other: z.string().max(BAG_LIMITS.other).nullable(),
});
export type SaveBagDetails = z.infer<typeof SaveBagDetailsInput>;

export const CONFIDENCE = ['low', 'medium', 'high'] as const;
export type Confidence = (typeof CONFIDENCE)[number];

export const ProposeTemplatesInput = z.object({
  suggestions: z
    .array(
      z.object({
        templateId: z.string().min(1),
        confidence: z.enum(CONFIDENCE),
        /** One or two sentences: why this template suits this bag (what it does with such a coffee, never how the cup will taste). */
        reason: z.string().min(1).max(240),
      }),
    )
    .min(2)
    .max(5),
});
export type ProposeTemplates = z.infer<typeof ProposeTemplatesInput>;

export const AskUserInput = z.object({
  question: z.string().min(1).max(200),
  /** 2-5 short options. Do not include "Other"; CafAI appends it last. */
  options: z.array(z.string().trim().min(1).max(60)).min(2).max(5),
  multiSelect: z.boolean(),
});
export type AskUser = z.infer<typeof AskUserInput>;

export const VARIABLES = ['profile', 'grind', 'dose', 'none', 'version'] as const;
export type AdjustmentVariable = (typeof VARIABLES)[number];

export const ProposeAdjustmentInput = z.object({
  /**
   * The ONE variable this iteration changes. `profile` = one template lever
   * (a new profile version); `grind` / `dose` = manual steps at the grinder
   * or scale (no new profile version); `none` = keep everything (lock it in);
   * `version` = bring an earlier version of this bag back, as a new version
   * with its recipe (D-QAU-2).
   */
  variable: z.enum(VARIABLES),
  /** Template lever id. Required when variable is "profile", else null. */
  lever: z.string().nullable(),
  /** New absolute lever value (profile), new dose in grams (dose) or the version number to bring back (version); else null. */
  value: z.number().nullable(),
  /** Required when variable is "grind", else null. */
  grind: z
    .object({
      direction: z.enum(['finer', 'coarser']),
      /** Steps on the grinder's own dial, when known. */
      amount: z.number().nullable(),
      /** Absolute target setting as written on the grinder, when known. */
      setting: z.string().max(20).nullable(),
    })
    .nullable(),
  /** One line, imperative: "Raise brew temperature by 1 °C". */
  summary: z.string().min(1).max(120),
  /** Why, citing the shot data and the taste feedback in the user's own words. */
  rationale: z.string().min(1).max(400),
  /**
   * What the change does at the machine (flow, time, pressure, extraction),
   * never how the shot will taste: the taste is the barista's to find (D127).
   * "A slower pour, a few seconds longer, extracting a little more."
   */
  expectedEffect: z.string().min(1).max(200),
  /** Non-variable reminders, e.g. "keep the same dose and puck prep". */
  tips: z.array(z.string().min(1).max(160)).max(3),
});
export type ProposeAdjustment = z.infer<typeof ProposeAdjustmentInput>;

/** The longest grinder name, burrs and setting, and the most settings: Settings' Add a grinder takes the same (GRINDER_LIMITS, src/api/grinders.ts). */
export const GRINDER_OFFER_LIMITS = { model: 60, burrs: 60, setting: 20, settings: 100 } as const;

export const OfferGrinderInput = z.object({
  /** The grinder's make and model as the user named it, e.g. "Mazzer Philos". */
  model: z.string().trim().min(1).max(GRINDER_OFFER_LIMITS.model),
  /** The burr set, when the user said it, e.g. "64 mm flat". */
  burrs: z.string().max(GRINDER_OFFER_LIMITS.burrs).nullable(),
  /** "numeric" (a numbered dial) or "preset" (a list of settings), when the user said. */
  settingType: z.enum(['numeric', 'preset']).nullable(),
  /** A numbered dial's smallest step, and its big step, when the user said them. */
  smallStep: z.number().positive().nullable(),
  bigStep: z.number().positive().nullable(),
  /** A preset grinder's settings, finest first, when the user listed them. */
  values: z.array(z.string().trim().min(1).max(GRINDER_OFFER_LIMITS.setting)).min(1).max(GRINDER_OFFER_LIMITS.settings).nullable(),
});
export type OfferGrinder = z.infer<typeof OfferGrinderInput>;

/** `latest`, `previous`, or a shot id from get_bag_history. */
export const ShotRefSchema = z.string().min(1);

export const SERIES_METRICS = [
  'pressure',
  'flow',
  'weight',
  'weightFlow',
  'temperature',
  'targetPressure',
  'targetFlow',
  'resistance',
] as const;
export type SeriesMetric = (typeof SERIES_METRICS)[number];

export const GetShotSummaryInput = z.object({ shot: ShotRefSchema });
export const GetShotSeriesInput = z.object({
  shot: ShotRefSchema,
  metric: z.enum(SERIES_METRICS),
  /** Window in seconds from shot start; null = whole shot. */
  fromS: z.number().nullable(),
  toS: z.number().nullable(),
});
export const GetPhaseStatsInput = z.object({ shot: ShotRefSchema });
export const CompareShotsInput = z.object({ shotA: ShotRefSchema, shotB: ShotRefSchema });
export const GetBagHistoryInput = z.object({});
export const GetRecentSetupsInput = z.object({});

export const ShareFunFactInput = z.object({
  topic: z.enum(FACT_TOPICS),
  /** A short label for the told list: what the coach hears of the fact once it is told ("Kenya's SL28"). */
  about: z.string().trim().min(1).max(80),
  /** One or two plain sentences about the coffee, never how this cup tastes (D199). */
  fact: z.string().trim().min(1).max(280),
  /** The page the fact came from, with a web search (D203); else null, and ignored without one. */
  source: z.string().max(400).nullable(),
});
export type ShareFunFact = z.infer<typeof ShareFunFactInput>;

export const TOOL_INPUTS = {
  [TOOL.saveBagDetails]: SaveBagDetailsInput,
  [TOOL.proposeTemplates]: ProposeTemplatesInput,
  [TOOL.askUser]: AskUserInput,
  [TOOL.proposeAdjustment]: ProposeAdjustmentInput,
  [TOOL.offerGrinder]: OfferGrinderInput,
  [TOOL.getShotSummary]: GetShotSummaryInput,
  [TOOL.getShotSeries]: GetShotSeriesInput,
  [TOOL.getPhaseStats]: GetPhaseStatsInput,
  [TOOL.compareShots]: CompareShotsInput,
  [TOOL.getBagHistory]: GetBagHistoryInput,
  [TOOL.getRecentSetups]: GetRecentSetupsInput,
  [TOOL.shareFunFact]: ShareFunFactInput,
} as const satisfies Record<ToolName, z.ZodType>;

/**
 * Anthropic compiles the schemas of a request's strict tools together and
 * takes at most this many parameters with union types across them all (anyOf
 * or a type array, as every nullable field is): structured outputs, "Schema
 * complexity limits". The mock coach answers 400 past it, as the API may.
 */
export const STRICT_UNION_LIMIT = 16;

/**
 * Tools sent without strict mode, so the strict ones stay within
 * STRICT_UNION_LIMIT (D278): save_bag_details alone has ten nullable details,
 * and the API's own advice is to keep strict for the tools that need it. Zod
 * checks its input when it comes back, as every tool's, and a detail it
 * leaves out keeps what was saved.
 */
export const LOOSE_TOOLS: ReadonlySet<ToolName> = new Set([TOOL.saveBagDetails]);

/** A tool's definition as CafAI sends it: strict, but for LOOSE_TOOLS. */
export function withStrictness<T extends object>(name: string, definition: T): T & { strict?: boolean } {
  return LOOSE_TOOLS.has(name as ToolName) ? { ...definition, strict: false } : definition;
}

/**
 * Markers that open engine-authored user turns, so the model (and the scripted
 * fake in mock/anthropic) can tell an app event from something the user typed.
 * Format: `${marker}\n${JSON payload}`.
 */
export const EVENT = {
  /** App context attached to the first user turn of a bag (grinder, scale). */
  context: '[context]',
  shotCompleted: '[event:shot_completed]',
  /** The barista's verdict on a shot against the one it was compared with (D126), with the next user turn. */
  shotRated: '[event:shot_rated]',
  /** The barista's TDS reading of a shot and the EY CafAI worked out from it (D167), with the next user turn. */
  shotMeasured: '[event:shot_measured]',
  /**
   * The taste given on a taste question kept open after the barista typed
   * something else (D275): read as the ask_user answer, with the next user
   * turn or on its own.
   */
  shotTasted: '[event:shot_tasted]',
  /** Undo, which CafAI no longer has (D-QAU-1): only in chats stored before, which the coach still reads. */
  undo: '[event:undo]',
  bagResumed: '[event:bag_resumed]',
} as const;

/** Template ids, fixed for the conversation protocol (docs/briefs/ENGINE_PROTOCOL.md). */
export const TEMPLATE_IDS = ['blooming-espresso', 'd-flow', 'londonium', 'allonge', 'gentle-and-sweet'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];
