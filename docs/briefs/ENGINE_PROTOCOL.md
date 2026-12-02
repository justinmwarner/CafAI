# Coach conversation protocol (engine <-> model)

The coach engine (`src/app/engine`, written by the integrator) talks to the
model through `runConversation()` (`src/llm/runner.ts`). This file fixes the
exact turn conventions so the scripted fake model in `mock/anthropic/` and the
real engine agree. Tool names and input schemas: `src/coach/contract.ts`.

## Every request

- `system`: `buildSystemPrompt(TEMPLATES, {temperatureUnit, funFacts})` from
  `src/coach/prompt.ts`, byte-identical across turns (cacheable): one prompt
  per temperature unit (D175) and fun facts mode (D198; `off` and `list`
  share the plain one, `coach` and `web` add the "Fun facts" section).
- `tools`: the contract tools, in `TOOL` declaration order (`share_fun_fact`
  only in the `coach` and `web` modes), strict schemas,
  `tool_choice: {type: "auto"}`. In the `web` mode Anthropic's web search
  server tool follows them on every request of a run,
  `{"type":"web_search_20250305","name":"web_search","max_uses":1}` (D203),
  until a request is refused for it (rule 11).
- `messages`: the bag's append-only transcript. Assistant turns are replayed
  exactly as received, thinking blocks and signatures included.

## Template ids and lever ids (fixed)

| Template id | Levers |
|---|---|
| `blooming-espresso` | `temp`, `yield`, `bloom`, `piExit`, `flow` |
| `d-flow` | `temp`, `yield`, `soak`, `soakWeight`, `pourFlow`, `pourPmax` |
| `londonium` | `temp`, `yield`, `soak`, `peak`, `declineEnd` |
| `allonge` | `temp`, `yield`, `flow`, `maxPressure` |
| `gentle-and-sweet` | `temp`, `yield`, `peak`, `declineEnd`, `hold` |

Bounds, granularity and max change per iteration:
`docs/verified/03-profiles.md` section 9.

## User turns the engine sends

All JSON payloads are compact `JSON.stringify` output.

1. **Bag intake** (first user turn of a bag). A new bag's chat opens with the
   card "Which coffee is it?" (6.1: a photo of the bag, Type the details, then
   the batches of Decaid's bean library, D279), then a local placeholder
   message asking for origin, roast, process and notes; neither is sent. The
   card is up at once, saying it is looking in Decaid's beans; its rows fill
   in when `GET /api/v1/beans` and `GET /api/v1/bean-batches` (every batch in
   one request) answer. The first user turn is sent as:
   `[{type:"text", text:<words>}, {type:"text", text:"[context]\n" + JSON}]`
   where JSON = `{"grinder":<grinder>,"scaleConnected":boolean,"doseG":number|null,"bag":<bag>|null,"roast":string|null,"today":"YYYY-MM-DD"}`.
   `<words>` is what the user typed; or, for a batch picked on the card,
   `"The user picked <name> by <roaster> from Decaid's bean library: <details>."`;
   or, for a photo of the bag the user confirmed (6.8),
   `"The user confirmed these details read from a photo of the bag: <name> by <roaster>; <details>."`
   (`<details>`: origin, process, "<level> roast", "roasted YYYY-MM-DD",
   "tasting notes: ..." when known, apart by semicolons). `<bag>` is set in
   those two cases only, with the details CafAI already saved on the bag:
   `{"name":string,"roaster":string|null,"origin":string|null,"roastLevel":string|null,"process":string|null,"notes":string|null,"roastDate":string|null}`;
   the coach need not call `save_bag_details` then. `roast` is
   `"Roasted YYYY-MM-DD (<n> days ago)"` (`"(today)"` on the roast day), with
   `"; <m> days in the freezer not counted"` inside the brackets when the
   bag's batch spent days frozen (`freezeDate` to `unfreezeDate`, or to
   today while not thawed), or null when the roast date is unknown. The
   freezer dates are read again for each turn that carries `roast`
   (`GET /api/v1/bean-batches?includeArchived=true`), so a batch frozen or
   thawed in Decaid after the pick counts; while Decaid cannot be read they
   are the bean card's, as picked. A roast,
   freeze or thaw date is the day it is written with, whatever zone its
   timestamp carries. `today` is the date on the device's calendar, so the
   coach can turn "roasted 28 September" or "3 days ago" into a date; it is in
   the turn, not the system prompt, which holds no dates.
   `doseG` is Decaid's dose (`context.targetDoseWeight`) when CafAI coaches
   from it (12-25 g, D57), else null (none set, or outside that range).
   `<grinder>` =
   `{"name":string|null,"setting":string|null,"finer":"lower"|"higher","settingType":"numeric"|"preset"|null,"step":number|null,"values":string[]|null,"linked":boolean}`:
   `name` and `setting` as last saved in Settings; `finer`, always sent, is
   which way is finer on that grinder (D241): "higher" when the barista set
   Settings > Grinder > Finer is to Higher numbers for it, linked or typed,
   else "lower", CafAI's assumption (D62); `settingType`, `step` (a
   numeric dial's `settingSmallStep`) and `values` (a preset grinder's
   `settingValues`, finest first whichever way its numbers run) describe the
   grinder linked from Decaid's grinder library (D62). They are null when no grinder is linked or Decaid
   has no data for it (`step` is always null on a preset grinder, `values`
   on a numeric one). `linked` is true when Settings links a grinder from
   Decaid's library, also when Decaid no longer lists it or has no step data
   for it: then `step` and `values` are null and the coach gives directions
   only (no setting), as Settings tells the user. The engine reads the
   linked grinder at start, after `refresh()`, with every shot (when it
   starts and when it finishes) and when the page comes back into view.
2. **Template picked**: one user message with the held auto-tool results of
   that turn (e.g. `save_bag_details`) followed by
   `{type:"tool_result", tool_use_id:<propose_templates id>, content:JSON}`
   with JSON = `{"picked":"<templateId>","version":1,"title":"<Bag> v1","yieldG":number,"doseG":number|null,"uploaded":true|false,"onMachine":true|false|null,"loadError":string|null,"note":string|null}`.
   `onMachine` is true once the machine holds v1 (Decaid's barrier confirmed
   it, or an older Decaid without the barrier with the machine connected);
   false only while the machine is not connected (saved; Decaid loads it on
   connect); null otherwise: the load failed (`uploaded` false, see `note`)
   or the connected machine has not confirmed it. `loadError` is the reason
   the machine did not confirm the version although it is connected
   (Decaid's barrier failed, D55; the banner offers Retry), else null.
   `yieldG` is where v1 stops (its `target_weight` and the workflow's
   `targetYield`): the template's start ratio times the dose CafAI read from
   Decaid at the pick, or times 18 g when that dose is unknown or outside
   12-25 g (D57). `doseG` is the dose used when it is known, else null.
   v1 is posted to Decaid's library with the template's bundled default as
   `parentId` (D59); when Decaid answers 400 for it, v1 is posted again
   without a parent.
3. **Shot completed**: a text block
   `"[event:shot_completed]\n" + JSON` with JSON =
   `{"shotRef":"latest","shotId":string,"version":number,"templateId":string,"levers":{"<leverId>":number,...},"doseG":number|null,"targetYieldG":number|null,"grinder":<grinder>,"roast":string|null,"today":"YYYY-MM-DD","summary":<ShotSummary without "series">}`.
   `grinder` (fields as in rule 1) is what the user last saved (Settings or
   a confirmed grind move); it supersedes the intake context. `roast` reads
   as in rule 1, the age counted to the day of the shot, and `today` is that
   day on the device's calendar, so a roast date said in words after the
   shot counts from it rather than from the intake.
   When the shot is due a fun fact in the `coach` or `web` mode (rule 11),
   `"funFact":{"told":[string],"web":boolean}` follows the summary: `told`
   the labels of the 40 facts told most recently on this device, any bag's,
   CafAI's or the coach's, newest first; `web` true in the web mode. No
   `funFact` otherwise.
   If UI tool calls are still pending, their tool_results come first in the
   same message (rule 7).
4. **Feedback**: tool_result for `ask_user` with JSON
   `{"selected":["<option>",...],"other":string|null}`.
5. **Adjustment decision**: tool_result for `propose_adjustment` with JSON
   `{"applied":true,"variable":"profile"|"grind"|"dose"|"none"|"version","version":number|null,"title":string|null,"onMachine":boolean|null,"loadError":string|null}`
   (`onMachine` and `loadError` as in rule 2, for the new version;
   `onMachine` is also null when no profile changed: grind, dose, none)
   or `{"applied":false,"reason":"The user declined."}`
   or `{"applied":false,"error":"<upload error sentence>"}`.
5b. **Grinder offer** (D125): tool_result for `offer_grinder` with JSON
   `{"added":true,"alreadyInDecaid":boolean,"grinder":<grinder>}` once the
   user tapped Add and CafAI linked the grinder (added to Decaid's grinder
   library, or the one Decaid already had: `alreadyInDecaid`), `grinder` as
   in rule 1 and linked from then on, or
   `{"added":false,"reason":"The user chose not to add it."}` for Not now.
   A failed Add sends nothing: the card says why and waits for another tap.
6. **Undo** (only in chats stored before CafAI dropped Undo, D-QAU-1): text
   `"[event:undo]\n" + JSON` with JSON
   `{"from":number,"to":number,"title":"<Bag> v<to>"}`. Going back is now a
   `propose_adjustment` with `variable:"version"` and `value` the version's
   number (D-QAU-2): confirmed, it saves that version's recipe as a new
   version, and its result is rule 5's with `"variable":"version"`.
7. **Free text while UI calls are pending**: a tool_result for each pending
   call with JSON `{"answered":false,"note":"The user typed a message instead."}`,
   then the user's text block.
7a. **Free text while the taste question is pending** (D79, D275): text
   that reads as the taste (anything but 7b) answers the question as the
   same words under Other would: a tool_result for the `ask_user` with
   `{"selected":[],"other":<text>}`, no text block; the app keeps it as the
   shot's taste. Every other pending call is answered as in rule 7.
7b. **A question or a request typed while the taste question is pending**
   (D275): text with a question mark, or opening with an asking word
   ("why", "how", "can", "should"), a request ("change", "show", "try",
   "let's", "I want") or a put-off ("not now", "later"; the list is
   `asksInstead` in src/app/engine/shotNotes.ts). The `ask_user` gets
   `{"answered":false,"note":"The user typed a message instead, not the
   taste: answer it. The taste question stays open on their screen, so do
   not ask it again; their taste comes as [event:shot_tasted] when they
   give it."}`, every other pending call rule 7's result, then the text
   block. The card stays open (`keptOpen`), and the phase stays
   `awaiting_feedback`, until the taste is given (rule 12), the coach asks
   the taste again, or another shot ends (then it is set aside, "a new shot
   came in").
8. **Plain free text** otherwise: one text block. Typed while a taste
   question is kept open (7b), text that reads as the taste is rule 12
   instead.
9. **Verdict** (D126): a text block `"[event:shot_rated]\n" + JSON` with JSON
   `{"shotId":string,"verdict":"much worse"|"worse"|"about the same"|"better"|"much better","comparedWith":<baseline>}`,
   `<baseline>` being `{"kind":"previous","shotId":string}` (the shot before
   it in the bag's chat), `{"kind":"otherCoffee","shotId":string,"coffee":string|null}`
   (a bag's first shot: the last shot of another bag) or `{"kind":"usual"}`
   (the very first shot: the coffee the user usually enjoys). A verdict is
   given on the shot card after the shot's own event has gone, so it never
   makes a turn of its own: it rides in the next user turn the engine sends
   (any of rules 1-8), after the tool_results and before everything else.
   It is sent once; a changed verdict is sent again, and the newest one for
   a shot counts. The engine finds what to send by comparing the cards with
   the verdicts the transcript already holds.
10. **Measured** (D167): a text block `"[event:shot_measured]\n" + JSON`
   with JSON
   `{"shotId":string,"tdsPct":number|null,"eyPct":number|null,"doseG":number|null,"yieldG":number|null}`:
   the TDS the user typed on the shot's card (to 0.01 %), and the EY CafAI
   worked out from it as `tdsPct x yieldG / doseG`, the card's own dose and
   yield (to 0.1 %; null without either). `tdsPct` null means the user
   removed the reading. Like a verdict it rides in the next user turn the
   engine sends (any of rules 1-8), after the tool_results and the verdicts
   and before everything else; it is sent once, again when it changes, and
   as removed only when a reading was sent. A shot's own event whose
   summary already carried a reading (`summary.tdsPct`, `summary.eyPct`:
   its record came with one) counts as sent. A summary carries the reading
   once there is one (`get_shot_summary`, `compare_shots`, `get_bag_history`).
11. **Fun fact** (D197-D203): a shot is due one when the bag's latest
   decided shot (its iteration neither `pending` nor `superseded`) was kept
   (`kept`) on the version the new shot ran, and the new shot ran like the
   latest earlier shot on that version: pour time within 3 s, yield within
   1.5 g, peak pressure within 1 bar, first drop within 3 s (each compared
   when both shots have it), the same stop reason when both have one, and
   no channeling flag the earlier shot did not raise. Settings' Fun facts
   (`Settings.funFacts`, read as `coach` until someone chooses) says who
   shares it: `off`, nobody, and nothing of facts happens at all; `list`,
   CafAI alone: the coach hears nothing of facts (no `share_fun_fact`, no
   prompt section, no `funFact`); `coach` and `web`, the coach first, told
   with the shot event (rule 3). After the model run that answers the shot,
   when the coach shared none, CafAI shows one of its own list
   (`src/coach/facts/facts.json`, picked for the bag by
   `src/coach/facts/pick.ts`), after the coach's words and before the run's
   cards, so above the taste question. A run that fails keeps the fact due
   for its Retry; the next shot replaces it. Every fact shown, CafAI's (its
   id) or the coach's (`"coach:"` and its label), goes on the told list in
   the device's own storage (`cafai.facts.told`), never mirrored or
   exported. In the `web` mode, a request refused for its web search (a 400
   that names it: an organisation whose admin turned web search off) is sent
   again at once without it, with the `coach` mode's prompt and tools; the
   chat says once "Web search is not available for your Anthropic account,
   so the coach shares what it knows." and no request carries it again until
   CafAI is reloaded. Its `server_tool_use` and `web_search_tool_result`
   blocks stay in the assistant turn and are replayed unchanged, as every
   block is. A search the coach calls beside a client tool waits for that
   tool's result, which must then come in a user message of tool results
   alone: the runner answers any card in that turn at once (`Not shown: a web
   search was still waiting beside this call...`, never shown to the
   barista), and holds the turn and those results until the turn that ran
   the search comes, so they are stored together or not at all. A stored
   transcript that still ends on such a search (a reload between appends)
   is answered the same way on open, with Retry, and the next request
   carries the web search tool whatever the mode.

Auto tools (`save_bag_details`, `get_shot_summary`, `get_shot_series`,
`get_phase_stats`, `compare_shots`, `get_bag_history`, `get_recent_setups`,
`share_fun_fact`) are executed by the runner immediately; their results are
JSON objects.
`save_bag_details` takes `roastDate` (`"YYYY-MM-DD"` or null) with the other
details and answers `{"saved":true}`; a call stored before `roastDate` (or
D278's details) existed, or one that leaves a detail out, reads as null for
it. A call changes only what it says (D278): null keeps a detail as saved and
an empty text removes one, so a correction sends the name and what changes
(the tool description says so); the details card the barista confirms
replaces every detail. It is the one tool sent without `strict`
(`LOOSE_TOOLS`), so the strict ones stay within the API's 16 parameters with
union types per request. `get_recent_setups` (no
input, read-only, 6.5) answers
`{"available":true,"setups":[{"kind","sameBatch","profileTitle","grindSetting","doseG","yieldG","rpm","basket","date"}],"equipment":[string],"baskets":[string]}`
from DYE2 (its `recent-favs` endpoint while it is loaded, else its KV keys),
or `{"available":false}` without DYE2. The setups are those of the bag's
batch and of its bean's earlier batches (archived ones included, from
`GET /api/v1/bean-batches?includeArchived=true`), or, unlinked, of its name
and roaster; at most 10, the recent ones first as DYE2 lists them, then the
favourites and recipes. `kind` is `"recent"` (DYE2 saw it used lately),
`"favourite"` or `"recipe"` (the user saved it); `sameBatch` is true for the
bag's batch, false for an earlier one, null when unknown; `date` is the day
DYE2 captured it, on the device's calendar. `share_fun_fact` (D201) takes
`{"topic","about","fact","source"}` (a fact topic, a label of at most 80
characters, the fact in at most 280, and the page it came from or null).
CafAI shows the fact in an assistant message of its own (`{kind:"fact"}`
with the call's id as `requestId`, the page's site only in the `web` mode),
puts it on the told list and answers `{"shown":true}`, in the run that
answers a shot due a fact, or in one that answers something the barista
typed (they may have asked for one). Any other call is answered with
`is_error` and `Not shown: a fun fact goes once with a shot whose event
carries "funFact", or when the barista asks for one.` (one fact per shot,
D197). A fresh call whose fact foretells or describes the barista's cup
("should taste", "this cup", "your coffee tastes"...) is answered with
`is_error` and the reason (`src/coach/facts/wording.ts`); a second call in
the same model run with `is_error` and `One fun fact per reply.`, not
shown. A call found unanswered after a reload is answered `{"shown":true}`
when the chat holds its fact, else
`{"shown":false,"note":"CafAI reloaded before answering this call; the fact is not shown again."}`;
it is never shown again.
Outside the `coach` and `web` modes it is not offered, and the runner
answers it as any unknown tool. Invalid tool input (schema or coach bounds)
is answered with `is_error: true` and the validation sentences, so the
model can retry.
12. **Tasted late** (D275): a text block `"[event:shot_tasted]\n" + JSON`
   with JSON `{"shotId":string,"selected":[string,...],"other":string|null}`,
   the fields of an `ask_user` answer, for the shot whose taste question
   was kept open (7b): the barista tapped the card (a turn of its own, every
   other pending call answered "Not answered.") or typed the taste (rule 7
   for the other pending calls). The app keeps it as the shot's taste as it
   would an answer. The coach reads it as the `ask_user` answer and goes
   on as after one (the query tools, then `propose_adjustment`). It never
   comes for a shot whose taste question was answered or set aside; a card
   kept open with no shot still waiting for its taste sends the words as
   rule 8 text instead.

## The bag photo request (6.8)

Not part of a conversation: one request with the photo, sent once (never
retried by the client) to the coach's model, nothing stored or replayed.
`{model, max_tokens: 4096, stream: true, output_config: {effort: "low"}, messages: [{role:"user", content:[{type:"image", source:{type:"base64", media_type:"image/jpeg", data:<base64>}}, {type:"text", text:<EXTRACT_BAG_PROMPT>}]}]}`,
no `system`, no `tools`, and no `cache_control`: it never repeats, so
nothing is written to the prompt cache (`src/llm/extractBag.ts`). The
answer is one JSON object
`{"name","roaster","origin","process","roastLevel","roastDate","notes"}`,
each null when the bag does not show it; CafAI reads it leniently and the
user confirms it before anything is saved.

## Scripted fake model (mock/anthropic/scenario.ts)

Decide from the LAST user message (first matching rule wins). Map each
tool_result to its tool name through the previous assistant turn's tool_use
ids. Every reply starts with a `thinking` block (empty text, deterministic
signature), streams text in small deltas, and streams tool inputs as several
`input_json_delta` pieces. Every payload field above is accepted; the ones a
rule does not name (e.g. `yieldG`, `doseG`) leave its reply unchanged.

The texts below are the default, terse voice, which the tests rely on. The
demo (D76) passes `voice: 'demo'` (mock/anthropic/demoVoice.ts): fuller
coaching prose, and in rule 2 a short text before `propose_adjustment`, with
every tool call unchanged. That text quotes the latest shot's peak as its
shot card shows it: the `[event:shot_completed]` summary's `peakPressureBar`
(one decimal) and `peakPressureAtS` counted from the start of the pour, as
the card counts every time: minus the summary's `pourStartS`, never below 0,
in whole seconds (a summary without `pourStartS` keeps its time; a peak at
0 s gets no time). Without them, the top of the pressure series just read,
with no time (a series rounded to 1 Hz can tie along a plateau). It also
paces the stream like the real model
(`firstEventDelayMs`, `eventDelayMs`, `jitterMs`, `sentencePauseMs` in
mock/anthropic/handlers.ts).

0. A request with an `image` block (the bag photo request above) -> text:
   the canned bag `BAG_PHOTO_ANSWER` as JSON (Kiambu AA by Square Mile,
   Kenya, Kiambu, washed, light, roasted 2026-09-28, blackcurrant,
   grapefruit, brown sugar). End turn.
0b. Not a rule of its own (D170): when the last user message carries
   `[event:shot_measured]` blocks, the reply the rules below decide starts
   with one line per reading, before its own text (or as its only text, in
   front of its tool calls): "Noted: TDS {tdsPct} %, EY {eyPct} %." (TDS to
   two decimals, EY to one), "Noted: TDS {tdsPct} %, no EY." without an EY,
   "Noted: no TDS reading for that shot." for a removed one. The decision
   and the tool calls are what they would be without it.
1. tool_result for `propose_adjustment` with `is_error` (CafAI rejected it)
   -> text "That one is outside what this profile allows. Here is another
   change." + a new `propose_adjustment`: the grind move below, or
   `{variable:"none"}` when the rejected one was already a grind move. A
   rejected `variable:"version"` (rule 3d) -> text "I cannot bring v{n}
   back: it is not an earlier version of this bag. Nothing changed." End
   turn.
   tool_result for `propose_adjustment`:
   `applied:true` -> text "Done. v{version} is on the machine. Pull another
   shot and tell me how it tastes." (with a `loadError`: "Saved v{version},
   but the machine has not confirmed it. Tap Retry above, then pull another
   shot."; else with `onMachine:false`: "Saved v{version}. Decaid loads it
   when the machine connects; pull another shot after that."; for
   grind/dose: "Make that change, then pull another shot."). Otherwise ->
   text "OK, we keep v{n} as it is. Tell me what you would like to try
   instead, or ask for this change again if you change your mind." End
   turn.
2. tool_result for a query tool (`get_shot_series`, `get_shot_summary`,
   `get_phase_stats`, `compare_shots`, `get_bag_history`) -> `propose_adjustment`
   chosen from the most recent taste answer (an `ask_user` answer, a typed
   taste being one with `selected` empty, user turn 7a, or one given late,
   user turn 12; lower-cased, the first match below wins)
   and the most recent `[event:shot_completed]` payload's `levers` and
   `summary`. A yield move only when that shot reached its yield: it stopped
   on weight (`summary.stopReason` `"targetWeight"`) or its `summary.yieldG`
   is within 1 g of `levers.yield`. A shot that stopped short of it (a
   Blooming shot that ran out of steps at about 41 g of its 50 g) never
   meets a stop 2 g sooner or later, so the grind moves instead:
   - contains "sour" -> `{variable:"profile", lever:"temp", value: levers.temp + 1}`
     (if that exceeds the template max: `yield` +2 when the shot reached its
     yield, else the grind move one step finer);
   - contains "bitter" -> temp -1;
   - contains "weak" or "watery" -> yield -2 when the shot reached its
     yield, else the grind move one step finer;
   - contains "strong" -> yield +2 when the shot reached its yield and the
     template's yield range has room, else the grind move one step coarser,
     `{variable:"grind", grind:{direction:"coarser", amount:1, setting}}`;
     never finer, which would make a strong cup stronger;
   - contains "balanced" -> `{variable:"none"}`;
   - otherwise -> `{variable:"grind", grind:{direction:"finer", amount:1, setting}}`,
     where setting comes from the latest grinder object (the latest shot
     event's or, before any shot, the intake context's): with a numeric
     `step`, the current setting minus that step, printed on the dial's grid
     the way CafAI's validator prints it (`"15"` with step 0.5 is `"14.5"`,
     `"14.25"` is `"13.75"`); with `values`, the entry before the current
     setting in the list; with neither, null for a linked grinder (`linked`
     true: directions only), else the current setting minus 1 when it is a
     plain number. null when none applies (no setting, a setting off the
     dial or not in the list, or a move below 0 or past the first entry).
     One step coarser is the same the other way: plus the step (`"14.5"`
     with step 0.5 is `"15.0"`), the entry after, or plus 1; null past the
     last entry.
   Fill summary/rationale/expectedEffect/tips with short plausible text.
3. tool_result for `ask_user` -> text "Thanks. Let me look at the pressure
   curve." + tool_use `get_shot_series` `{shot:"latest", metric:"pressure", fromS:null, toS:null}`.
3b. Text `[event:shot_tasted]` (user turn 12: the taste given late on a
   question kept open) -> rule 3's reply, and rule 2 then decides from its
   `selected` and `other` as from an answer.
3c. A question or a request typed past the taste question (user turn 7b:
   the last user message holds an `ask_user` result whose note says "not
   the taste", or typed text while such a question stays open: no
   `[event:shot_tasted]`, no new taste question and no shot since) -> text
   "Good question; the short answer is in the curves. The taste question
   stays open: answer it when you are ready." End turn. Text typed when no
   taste question is open (another question set aside, such as the puck, a
   change set aside, or nothing set aside) gets the rule 8 reply as before.
3d. Typed text, a template picked, that asks for an earlier version ("back
   to v1", "restore version 2", "v1 again"; D-QAU-2) -> text "Here is v{n}
   again. Confirm loads its recipe as a new version." + tool_use
   `propose_adjustment` `{variable:"version", lever:null, value:n,
   grind:null, summary:"Go back to v{n}", ...}`. Checked before rule 3c.
3e. Typed text, a template picked, that asks for a declined change after
   all ("after all", "go ahead", "changed my mind", "apply it"; D-QAU-3),
   with a `propose_adjustment` answered `applied:false` with a `reason`
   (Not now) earlier in the transcript -> text "Sure, here it is again." +
   that `propose_adjustment`'s input again, under a new id. Checked before
   rule 3c.
4. text starting `[event:shot_completed]` -> text "Got it: {durationS} s,
   {yieldG} g out." + tool_use `ask_user` `{question:"How did it taste?",
   options:["Sour / sharp","Bitter / harsh","Balanced, sweet","Weak / watery"],
   multiSelect:false}`.
4a. The same event with `funFact` (a fun fact due, D201): between the text
   and the `ask_user`, tool_use `share_fun_fact` with the first of CafAI's
   facts (`src/coach/facts/facts.json`, or `RespondOptions.facts`) that
   fits the bag by its origin (`src/coach/facts/match.ts`, its other keys
   read as CafAI reads them) and whose label is not in `told` (both read as
   the told list keys them, `coachKey`): `{topic, about, fact: <its text>,
   source: null}`, as its own. The bag is the latest `save_bag_details`
   input, else the intake context's `bag`. With none, no call: CafAI shows
   one of its own. It never searches the web.
5. tool_result for `propose_templates` -> text "Loaded {title}. Pull a shot
   when you are ready; I will read the curves." (`uploaded:false`: "I saved
   {title}, but it did not load on the machine. Tap Retry above, then pull a
   shot."; else with a `loadError`: "I saved {title}, but the machine has not
   confirmed it. Tap Retry above, then pull a shot."; else `onMachine:false`:
   "Saved {title}. Decaid loads it when the machine connects; pull a shot
   after that.") A result marked `answered:false` is no pick. End turn.
6. text starting `[event:undo]` (a chat stored before CafAI dropped Undo)
   -> text "Back on v{to}. Pull a shot when you are ready." End turn.
7. Plain user text, no `save_bag_details` call anywhere earlier in the
   transcript and no `bag` in the intake context -> text "Lovely. Here is
   where I would start." + tool_use `save_bag_details` (name = user text up
   to the first comma, trimmed, at most 40 chars; roastLevel from the words
   light / medium-light / medium / medium-dark / dark; process from washed /
   natural / honey / anaerobic; origin and notes null or simple guesses;
   roastDate null) + tool_use `propose_templates` with suggestions ranked by
   roast: light -> blooming-espresso high, allonge medium, d-flow low; dark
   -> londonium high, gentle-and-sweet medium, d-flow low; otherwise d-flow
   high, gentle-and-sweet medium, blooming-espresso medium, londonium low.
7a. The intake (the only message) carries a `bag` in its context block (a
   batch picked from Decaid's bean library, or a confirmed photo) -> the
   same text + tool_use `propose_templates` ranked for `bag.roastLevel`; no
   `save_bag_details`, the details are saved already.
7b. Plain user text, bag details saved (a `save_bag_details` call, or a `bag`
   in the intake context), but no `propose_templates` result that picked a
   template (the suggestions were set aside) -> text "Here are the starting
   profiles again. Tap one to begin." + tool_use `propose_templates` with
   the rule 7 ranking for the saved roast level (or the roast words of the
   bag description).
8. Anything else -> text "Got it. Pull a shot when you are ready, or tell me
   more about the coffee." End turn.

The fake also checks the request and answers HTTP 400 with an Anthropic-style
error body when the client breaks the protocol: missing or wrong headers,
`stream !== true`, `tool_choice` not `auto`, a client tool without
`strict: true` (Anthropic's web search server tool, a `type` starting
`web_search_` with a `name` and no `input_schema`, takes none), an
image that is not base64 JPEG, PNG, GIF or WebP data in a user message, a
tool_use not answered by a tool_result in the next user message, or an
assistant turn it remembers producing that was modified on replay (unknown
assistant turns, e.g. after a page reload, are not checked). API key
`sk-ant-invalid` -> 401; `sk-ant-overloaded` -> 529 overloaded_error.
