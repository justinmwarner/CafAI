# Changelog

What changed in each CafAI release, newest first. The version is
`package.json`'s; a release is the tag `v<version>`, which the release
workflow checks against it. Settings > About shows the version you run.

## Unreleased

## 0.1.8 (2026-12-03)

### Settings and History

- **The monthly budget reads a decimal comma.** "7,5" was taken as $75; it
  is now 7.5, rounded to $8 as before. "1,000" is still a thousand. An
  amount CafAI cannot read, or could read two ways, such as "1.000", leaves
  the budget as it was and says so.
- **The drinks' fields take a decimal comma and Enter.** "1,2" in a flow is
  1.2, and Enter sends what you typed. A value CafAI cannot read is not
  sent, and the field says so.
- **Closing the Export dialog goes back to the Export button.** With a
  keyboard or a screen reader, you were sent to the top of the page, from
  Settings and from History.
- **Saving or forgetting the API key keeps your place.** With a keyboard,
  Enter in the key's field, Save key and Forget key leave you in the field
  instead of at the top of the page.

### The machine and the phone

- **The keyboard keeps its place around the machine.** A Tab in the second
  after a run goes into the machine row instead of past it to Decaid
  settings. Next step and the alert's Connect keep the focus while they
  work, and when they go it moves to the machine row instead of the top of
  the page.
- **The phone's current tab is ringed.** It was marked by a faint wash and a
  change of hue only; now its icon's pill has a ring that reads in bright
  light, in every tint, and without colour.
- **A scale lost during a shot says so where its weight was.** Weight reads
  "Scale lost" at once ("No scale" in a shot that never had one), and nothing
  moves the graph while the machine runs: the line with Connect scale comes
  once the run is over. While Connect scale waits, that line says why.
- **A machine lost during a shot leaves the shot where it is.** Its alert
  shows over the view's heading instead of pushing the timer and the graph
  down, until the machine is back or you leave the view.
- **Turning the tablet or phone during a shot keeps the alert's room
  right.** The room kept for a strip under the top bar now fits its new
  lines, so it neither covers the timer nor leaves a gap.
- **Escape stops what the machine is running.** From any screen, as Stop
  does, unless the Escape is for something else: it closes a dialog, a menu
  or a tooltip first, and is never taken from a text field such as the
  chat's.
- **The keyboard keeps its place on the machine's buttons.** Enter on
  Espresso, Steam, Flush or Hot water leaves you on Stop, and Sleep on Wake;
  before, every one of them left you nowhere on the page. Holding a key down
  sends one command, and when a run ends no key press starts another by
  accident.
- **Stop is one Tab away when a shot takes the screen.** From a keyboard, a
  shot or a drink started at the machine puts you on the machine's buttons,
  so Tab is Stop; before, it was the third Tab stop, after Next step.

### Which recipe is on the machine

- **The Shot screen names the recipe on the machine.** Its heading reads
  "Live shot · Kiambu AA v4" (and "Last shot · …" after), and the previous
  shot under the curves says which version it ran on ("Previous shot · v3").
- **A new bag says which recipe is still on the machine.** Under "No
  profile yet", "Kiambu AA v4 is still on the machine".
- **History marks Active only the version on the machine.** Another bag's
  version in use reads "Current", so two bags are never both Active.
- **The Shot screen shows the brew temperature.** A Temperature readout, the
  water as it enters the coffee, with the profile's target, in °C or °F as
  you chose.

### The top bar

- **Sleep is in the top bar, on every screen.** It ends the machine's row,
  set a little apart from Hot water, and turns into Wake in the same place
  while the machine sleeps. It was only on the Machine card in the chat,
  whose foot a phone on its side showed only after a scroll. Like the card's,
  it waits while anything runs, and for a second after a run or after it
  turns, so a double tap does not undo itself.
- **The machine's buttons show their words wherever they fit.** A phone on
  its side has Espresso, Steam, Flush, Hot water and Sleep in words, as a
  tablet does. Where only icons fit (an upright phone, a tablet narrower
  than 960 px) each icon shows its name on a hover or a keyboard's focus.
  To make the room on Decent's 962 px tablet, Coach, Shot, History and
  Settings show their icons alone under 1140 px, named the same way.
- **The top bar says what the machine is doing.** "Ready", "Heating" with
  "Ready in about 3 min" under it, "Sleeping", "Pulling a shot", in words
  you can read from a step back, on every screen; on an upright phone, on a
  line of its own under the buttons.
- **The top bar fits a 320 px phone.** On the narrowest phones Exit ran off
  the screen's edge. There the bar now closes up: the cup goes, the edges
  and gaps narrow, and Decaid settings and Exit are the size of the
  machine's buttons, each still a full finger's width.

### The coach's chat

- **Send answers at once in a long chat.** In a chat of fifty messages and
  a few shot cards, the box emptied about a quarter of a second after the
  tap on a desktop, and over a second on a slow tablet; now it takes about
  a sixth of that, and typing there is about twice as quick. The coach's
  cards no longer redraw while it replies.
- **The keyboard keeps its place in the chat.** After Use this, a taste
  answer, Confirm or Type the details, the focus moves on to the card (or
  the bag's Name) instead of being lost. A tap moves nothing.
- **The way back to the latest message no longer covers the chat.** The
  floating arrow sat on a card's words or a field on a phone; it is now
  "Latest" (or "2 new") in the row above the message box.
- **An unsent message is still there** after a visit to Settings, History or
  Care, and each bag keeps its own.
- **A long bag name ends in an ellipsis** beside the coach instead of being
  cut mid-letter, and the profile's name makes room for it first.
- **The bag picker shows a ring** when a keyboard reaches it, as every other
  control does.

### Going back to an earlier version

- **Ask the coach to go back.** "Back to v2" or "the recipe from yesterday"
  gets a change card with that version's recipe; Confirm saves it as a new
  version and loads it, so History keeps every step and you can move on
  from it, or go back again, the same way. Undo is gone from the bag header
  and the change card: it could not bring a version back once you left it.
- **A change you said Not now to can be asked for again.** The card says
  so, and the coach offers the same change again.

### Development

- **The Chromium 91 check passes again.** The mock build asked for the
  DEBUG flag before its own Decaid was there to answer.

## 0.1.7 (2026-11-13)

### A start that hangs after the iPad slept

- **CafAI starts after the iPad wakes.** On an iPad, CafAI could stay on
  "Starting CafAI…" ("still opening the coach's chat") after the iPad had
  slept, and Try again did not help. When Decaid comes back after ten
  minutes away, it loads CafAI again in the same view. The page from before
  could keep a read of CafAI's storage open there, and the new page waited
  behind it to save which bag is open. A page that is put away now ends what
  it has open first. The first time the iPad wakes after this update, the
  page from before it can still hold the storage once. If CafAI stops there,
  tap **Exit to Decaid** and open CafAI again.
- **A DEBUG flag to see such a problem on the tablet itself.** It is off
  unless someone turns it on from a computer on the same network
  (docs/DEBUG.md). While it is on, CafAI sends what its start waits on to
  CafAI Bridge on that computer, and the start screen shows a **Send debug
  report** button. Nothing changes while it is off.
- **CafAI Bridge keeps those reports** in `debug-reports.jsonl`, next to its
  log.

### Decaid

- **Checked against Decaid 0.9.2.** CafAI now knows what Decaid 0.9.2
  sends, and About says it was verified with 0.9.2. On an older Decaid,
  such as the App Store's 0.9.0, About adds a note to update Decaid if
  something does not work.

## 0.1.6 (2026-11-07)

### The new bag screen

- **Adding a new coffee comes first.** "Which coffee is it?" now leads
  with **Photo of the bag** and **Type the details**; the coffees already
  in Decaid's bean library come under them, headed "Already in Decaid's
  beans". Before, the library's coffees came first and the way to add a
  new one was a quiet "Something else" under them, so New bag read like
  "change bag". **Type the details** opens a card to fill in, so a bag no
  longer has to be described in a chat message (you still can). What you
  type there stays if you go to another screen or bag, or the app reloads.
  On a phone on its side, the card's two buttons come right under its title,
  so both are in view.
- **More of the label, and a place for your own notes.** A bag now keeps
  its **producer or farm** ("Produced by El Paraíso"), its **variety**,
  its **altitude** and **Other details**: anything else on the bag (a lot,
  the harvest, a fermentation) or in your head. A photo of the bag reads
  them too, the coach takes them into account, and the producer, the
  variety and the altitude go to Decaid's bean library with the rest (and
  come from it when you pick a coffee there). A variety such as "Red &
  Yellow Catuaí" or "SL28/34" stays one variety, and an altitude given in
  feet, or in metres and feet, reaches Decaid in metres.
- **A correction changes only what you correct.** When you tell the coach
  a detail of the bag was wrong, it changes that detail alone. Before, each
  correction rewrote every detail, so one the coach did not repeat (your
  Other details, say) could be lost.
- **The new bag screen keeps its place.** While a bag has no starting
  profile yet, Espresso, Steam, Flush or Hot water no longer switch the
  screen away from it. A line at the top says what is running, with a
  button to open it (Open the shot, Open Steam...) and one to dismiss it.
  The screen ignores taps for a moment as the line comes and goes, so a tap
  meant for one coffee cannot land on the next.
- **The coach is quiet until the bag has a profile.** A shot pulled while
  a bag is being set up (a tap on Espresso by mistake) no longer gets
  "That shot stopped before it poured: nothing to taste." or "Pick a
  starting profile first" in the chat, and the Shot view no longer says
  it is reading a shot that nobody reads: it hands the screen back to the
  coach at once. A profile picked while such a shot runs does not bring the
  coach back to that shot.
- With your own API key, the coach's requests stay within a limit Anthropic
  sets on tool definitions, which the bag's new details would have passed.
- A photo whose reading leaves out the roast level or the roast date is no
  longer refused as unreadable.

### The coach

- **A slow reply says what it waits on.** After 10 seconds of "Thinking…"
  a second line says what the coach's reply is waiting for: "Waiting for
  Anthropic.", or, with Claude on your computer, "Claude Code is starting
  on your computer.", "Claude is busy right now. Trying again (3 of 10).",
  "Claude Code went quiet. Starting it again." After 45 seconds the row
  reads "Taking longer than usual…" and offers **Stop**, which ends the
  wait and keeps your message for **Retry**.
- **Claude on your computer waits longer, and mends a stuck start.** CafAI
  Bridge gave up on a reply after 90 seconds of silence and said to update
  Claude Code, whatever the cause. Now it starts a Claude Code that stays
  silent for 90 seconds again once, by itself; it waits up to 5 minutes
  while Claude Code is retrying Claude's servers; and when it gives up it
  says why: Claude overloaded, the computer offline, or Claude Code silent
  even after a restart. Its log says what Claude Code last did. Restart the
  bridge after updating CafAI's folder to get this (`npm run bridge -- stop`,
  then `start`).

## 0.1.5 (2026-11-05)

### The coach

- **Ask the coach anything after a shot.** A question or a request typed
  while the coach is asking how the shot tasted ("why did you lower the
  temperature?", "what could we try for the rest of the bag") is answered
  as one. The taste question stays open on its card, with a note saying
  so, until you tap or type how it tasted, and the coach no longer asks it
  again after every message. Before, whatever you typed was kept as the
  shot's taste and the card closed. Words that read as the taste ("a bit
  sour, thin at the end") still count as the taste, as if typed under Other.

### Starting

- **A start that hangs no longer stays on "Starting CafAI…".** When the
  tablet comes back from sleep, Decaid reloads CafAI, and a start that
  never finished left that screen with no way on but Exit to Decaid. Now,
  after 8 seconds, the screen says the start is slow and what it waits on,
  with a **Try again** button; after 20 seconds CafAI starts over once by
  itself. The "CafAI could not start" screen has Try again too, and each
  stage of the start is logged with its time in the WebView's console,
  which Decaid keeps, so a stuck stage can be found.

## 0.1.4 (2026-10-25)

### Settings

- **Settings, regrouped.** Settings was one long column of eleven cards;
  it is now seven groups: Coach, Grinder, Drinks, Machine, Display, Data and
  privacy, About. On a tablet the list of groups sits beside the one you
  chose; on a phone the list opens a group's page. Each group says in the
  list how it stands ("Niche Zero · 14", "Backed up 5 min ago"), with a dot
  when something needs you, and a search finds any setting by its words.
  Everything applies as you change it: the Coach card's Save button is gone.
  Each drink's machine settings and its screen are in one card.
- **The 12-hour clock.** Settings > Display > Units > Clock: every time CafAI
  shows, and the wake time you set, in 12-hour time if you like.
- **Hide the TDS cell.** Settings > Display > Shot cards > Show TDS and
  extraction, for anyone without a refractometer.
- **Export from Settings**, in Data and privacy > Your data, as well as from
  History.
- **What's new and Report a problem** in About: this version's notes, and a
  GitHub issue started with your versions filled in.

### Usage sharing

- **Usage sharing reaches Clarity.** Clarity collected nothing from
  0.1.3: CafAI is a web page, but 0.1.3's Clarity project had been made
  for a mobile app, and Clarity's web code collects nothing for one.
  Releases now name a website project. What is shared, and how to turn it
  off, are unchanged.

### The coach

- **What the coach costs.** Settings > Coach > Usage and cost shows the
  coach's tokens and an estimated cost: this month, today, last month and
  all time, a bar a day, and what it went on (replies, replies after shots,
  bag photos, web searches), at Anthropic's prices, every device on your
  Decaid adding to the same count. A monthly budget warns in the chat at
  80 % and 100 %, and can pause the coach until you raise it or the month
  turns. With the coach on your computer, the card shows your Claude plan's
  use instead, and what the same replies would cost on the API.
- **How the coach replies**: Quicker, Balanced or Thorough, in Settings >
  Coach > Model and replies.
- **Sonnet 5.5 and Haiku 5.5** take Sonnet 5's and Haiku 4.5's places in the
  model list; Haiku 5.5 costs a fortieth of Opus 5.5.
- **Which way is finer.** Settings > Grinder > Finer is: for a grinder whose
  numbers run the other way, the coach turns the dial that way. A grinder's
  list of settings that are numbers goes by it too, whatever order the list
  was typed in: from the lowest number on Lower numbers, from the highest on
  Higher numbers.
- **Where the coach runs survives a Decaid update.** On an iPad, each
  update of Decaid gives CafAI a fresh browser storage; your bags and
  settings came back from Decaid's backup, but Claude on my computer, with
  CafAI Bridge's address and code, was gone. CafAI now keeps a copy of them
  in Decaid and puts them back by itself. **Settings > Coach > Where the
  coach runs > Keep the address and code in Decaid** is on by default;
  turned off, or with the coach back on the Anthropic API key, the copy is
  deleted. Any device on your network can read Decaid's store, as the
  switch says.

### Screensavers

- **When it starts and how dim it goes.** Settings > Display >
  Screensaver > Starts after (1 to 15 minutes) and Dims the screen to (10 to
  60 %).
- **Nicer screensavers.** Each is drawn lit now, not flat. The Bouncing
  Portafilter is a portafilter logo glowing in its roast, crossing to the
  next at each wall. Beanfield's beans are lit roasted beans rolling out of
  a roaster's warm glow, the yellow no longer lemony. Rising Steam is a
  porcelain cup of coffee with its steam lit from behind. Lava Latte is a
  glass of coffee lit from below like a lava lamp. Nightstand shows the
  date and fades to its new place each minute.
- **Brew Rain is coffee now.** Water falls from a group head's shower
  screen as coffee's own symbols and words, turning from water to amber on
  the way down, into a cup of crema that ripples where it lands. No
  Japanese characters any more, so no font is needed for them.
- **Espresso Pipes**, after the 3D Pipes: copper, brass and chrome pipes
  grow under a studio's light, with a pressure gauge, a valve wheel or an
  espresso cup now and then. It needs WebGL; where the device cannot start
  it, Settings greys it out.
- **Latte Art**: the cup from above, and an unseen pitcher pouring a heart,
  a tulip, a rosetta and a swan in turn.
- A screensaver that cannot run on a device gives way to Nightstand, as
  before, and now says so in Decaid's log.

## 0.1.3 (2026-10-23)

### Usage sharing

- CafAI shares how it is used with its developer through Microsoft
  Clarity: the screens you open, where you tap and scroll, and
  steps such as a shot read or a change confirmed, with all text hidden; no
  field you type in (the API key, the pairing code, what you write to the
  coach, a bag's details) reaches Clarity at all. Where the device's time
  zone or language points to Europe,
  or its time zone says nothing, a card on the coach screen asks first,
  "Help improve CafAI?", and nothing loads before **Yes, share**; elsewhere
  a notice says so, with **OK** and **Turn off**. **Settings > About > Share
  usage with CafAI's developer** changes the answer on each device.
  Microsoft may use the data, including for advertising; the README's
  Privacy section says what is shared. Dev builds, a fork's build, the demo
  and mock mode never load Clarity.

### The coach

- Fun facts: once you have kept a recipe, a shot that runs like the last
  one gets a fun fact in a quiet card of its own, between the coach's line
  and the taste question, instead of only "it ran the same". The coach
  shares one about your bag when it is sure of it (the roaster, the region,
  the process, the variety, where the notes on the bag come from), and
  otherwise CafAI picks one from its own list of 340 researched facts,
  each checked against the page it came from (the bag's first, then
  roasting, growing, fermenting, espresso science, history, milk and latte
  art, and cleaning), shown with its site. A fact never says what your cup
  tastes like, and names a flavour only when your bag's notes do. Facts told
  are kept on the device so they do not come back soon. **Settings > Coach >
  Fun facts**: Off, CafAI's facts, CafAI's and the coach's (the default), or
  with a web search too, where the coach may look the roaster, farm or
  producer up, once per fact, at about one US cent a search plus the pages
  it reads (through CafAI Bridge, Claude Code searches on your plan
  instead). Ask the coach for a fun fact any time.

### The everyday skin

- Steam, hot water and flush draw a new scene in their dial, which you
  pick for each drink in **Settings > Drink screens**: steam's **Wand and
  spray** (the pitcher from the side, steam jetting from the wand's tip and
  rolling the milk, which grows as it takes air), **Whirlpool** (the milk
  turning, seen from above) or **Rosetta** (a rosetta pouring in as it
  steams); hot water's **Pour** or **From above**; the flush's **Shower** or
  **Screen** (the shower screen from below); or each drink's **Simple**
  scene, as before. A scene moves as hard as the machine works (the flow,
  and for steam the pressure, against what is set; a sputtering wand
  sputters), its steam or vapour follows the heater or the temperature set,
  and its colour, with the ring's, runs from cold to warm: as the milk
  heats, by the hot water's temperature, or as the group reaches its
  target. Under reduced motion each reading draws one still frame.
- A drink's view now goes back by itself once the drink is done: Go back
  counts down from 10 s and returns to where you were; **Stay**, or a tap
  on the view, keeps it. Settings > Drink screens turns it off, or sets the
  time (5 to 60 s), for each drink.
- Screensavers: on the Decent tablet, once the machine is asleep and nobody
  has touched the screen for a minute, a screensaver covers CafAI, classic
  ones redrawn with coffee: Nightstand (a bedside clock with the next wake
  time, the bag and the last shot), Bouncing Portafilter, Beanfield, Rising
  Steam, Lava Latte and Brew Rain, a different one each day unless you pick
  one in **Settings > Screensaver**, where Preview shows it now and the
  switch turns it off. The screen stays on, dimmed, for 30 minutes, then
  goes dark as it did before; a tap clears it and wakes the machine, and
  never reaches what is under it. Always dark, and a still picture under
  reduced motion. Espresso Pipes and Latte Art are to come.
- A shot's card draws the shot its question asks about faintly under its
  own curves (your previous shot, or for a bag's first shot your last shot
  of another coffee), as a pale band in the same colours, with a third key
  that names it in full: beside the curves when the name fits there, and
  on a line under them when it does not ("Last shot of Huila Pink
  Bourbon") or the card is a phone's, upright. The Shot view draws the
  bag's previous shot under a shot while it pulls, and the shot its card
  asks about once it is done, named over the plot with its time and yield.
  So a grind or a profile change shows on the curve. A shot in the chat is
  drawn from its card, with no request; another coffee's is read from
  Decaid once; one Decaid no longer has is left out, quietly. A card's
  curves now start at the pour, as its times do.
- A shot's card takes a TDS from your refractometer: tap **TDS · Add**
  among its numbers and type the reading (a comma works too). CafAI works
  out the extraction yield (EY) from the card's own dose and yield, shows
  both on the card and in History, and writes them to the shot's record in
  Decaid, so Visualizer gets them. A card with no yield (no scale) or no
  dose keeps the TDS alone, and so does Decaid's record: an EY another app
  left there goes, as it was worked out from another TDS. The coach hears
  the reading with your next tap or message, even one typed after it
  suggested a change, and is told what TDS and EY are and how far to trust
  them: a number about extraction, never a taste. Change or remove a
  reading the same way.
- °F: with Settings > Appearance > Temperatures on °F, every temperature
  reads in °F (the stats card, the drinks' views and settings, the change
  card, History and the cleaning guide) and the coach speaks °F (1 °C
  hotter is 1.8 °F hotter), while Decaid and your profiles keep °C. A
  steam, hot water or flush temperature set in °F is kept as the nearest
  whole °C, so it reads back as you set it.
- Machine care reminds you, quietly: each step beyond Daily shows when it
  was last done, with **Mark done** (and **Undo**), and the stats card has
  one line for the step most overdue, "Weekly clean due: 41 shots since the
  last", which opens it. The weekly clean and Rinza count the shots and
  steams Decaid recorded since; the descale goes by your water, in Decent's
  bands, and the intake filter by its kind, both set in Settings > Machine
  care with a switch for the line. A Clean or Descale CafAI sees the
  machine run counts too. The counts go by Decaid's own clock, so a phone in
  another time zone counts as the tablet does, and old shots brought into
  Decaid (de1app's history) are not taken for shots pulled. The last times
  are kept in Decaid's backup and the export.
- A run of a cleaning or calibration profile, such as Decent's Forward
  Flush x5 for the weekly clean, run from streamline while CafAI is open,
  no longer sets off "Looking for that shot in Decaid…", a warning that
  Decaid has not saved it and a Retry that stays: Decaid keeps no record of
  such a run, and CafAI now says nothing of it.
- A taste CafAI cannot add to the shot's record in Decaid (a record it
  cannot read) no longer loses the verdict and the TDS waiting with it:
  they still go, and the chat names only the taste.
- A shot stopped before it poured, or in its first 2 s of pour (Espresso,
  then Stop at once), is no longer a shot to taste: no card, no "How did it
  taste?", and the next shot is compared with the last one that counted.
  The chat says "That shot stopped before it poured: nothing to taste." and
  the Shot view gives the screen back at once; Decaid keeps no record of a
  run stopped in preheat, so CafAI no longer looks for one and warns that
  it is missing. After a shot cut off by the machine disconnecting, Retry's
  warning says so again, rather than that the shot finished; a shot Decaid
  stopped is never said to be cut off, and while Decaid can't be reached
  the warning says just that.
- When Decaid goes away while the machine is connected (a Wi-Fi drop on a
  phone, Decaid closed or restarting), CafAI now says "Can't reach Decaid.
  Trying again…" after 2.5 s, as it did only for a machine already
  disconnected, and holds the starts, Sleep, Wake, Tare and Next step until
  Decaid answers; Stop stays. A tablet that loses its power or its Wi-Fi
  says nothing as it goes, so there it takes about 20 s more. The alert
  comes before an error Decaid reported earlier, which could otherwise hide
  why every button is held. Before, the buttons stayed live and nothing
  said why they did nothing. When Decaid is back, CafAI reads the machine
  again, so a machine that went away meanwhile shows its own alert at once.
- Settings > Sleep and wake: "A wake time keeps the machine awake until
  09:16." now follows Decaid after every change you make there. Deleting
  or changing the wake time, or turning a wake time off, no longer leaves
  the old time showing until you leave Settings and come back.

### Decaid

- CafAI reads Decaid's steam records for the care counts, and writes a
  shot's `drinkTds` and `drinkEy`. A count asks Decaid's newest shot and
  steam (`GET /api/v1/shots/latest`, `/api/v1/steams/latest`, which read no
  measurements) and its totals only after a new one
  (`/api/v1/shots?limit=1`, `/api/v1/steams/ids`). The mock Decaid answers
  both as Decaid does, keeps steam records and saves no shot for a cleaning
  profile, and the contract checks cover them.

## 0.1.2 (2026-10-15)

### The everyday skin

- Steam, hot water and flush take the screen while they run, as a shot
  does, whether they started from CafAI, the group head or Decaid: a dial
  fills toward the time or volume set, with steam rising from milk, water
  filling or the shower screen pouring while the machine works (still under
  reduced motion); the machine's readings (steam temperature, pressure and
  flow; hot water's flow, the scale and the time; the flush's water, flow
  and group temperature) and a trace of the run; and the drink's settings,
  held while it runs and yours to change the moment it stops. The view stays
  with its result, and **Go back** returns to where you were.
- Settings > Machine care: Decent's cleaning routine, one at a time (Daily,
  Weekly, Monthly, As needed), each step with what to do, when, and its
  moment in Decent's video "How often/to clean DE1". The video plays in
  place in a browser and on Decent's tablets; elsewhere in Decaid each
  moment opens YouTube at that time. Nothing loads from YouTube until you
  tap, and the steps themselves work offline. While the video is open, a
  drink you start leaves the guide on screen.
- Settings > Sleep and wake: Decaid's idle sleep (on or off, and after how
  many minutes) and its wake times, each a time, its days and how long the
  machine stays on after, with when the next one wakes the machine. Decaid
  keeps them and wakes the machine while it runs, CafAI open or not.

## 0.1.1 (2026-10-12)

### The coach

- A shot is rated in words against the shot before it, no longer with
  stars: Much worse, Worse, About the same, Better or Much better (a bag's
  first shot against your last shot of another coffee). The coach hears
  your verdict and is told it outranks the numbers; Decaid's `enjoyment`
  gets a running score from it. Stars given before stay as they were.
- The coach leaves the taste to you: it never says what a shot should taste
  like and explains a change by what it does at the machine. The change
  card's last line reads "What it changes" (it was "Expect"), and a
  proposal that promises a taste there goes back to the coach. While it
  asks how a shot tasted, **Taste words** above the composer offers neutral
  words for acidity, sweetness, bitterness, body and the finish, and **Need
  help?** explains how to taste.
- A grinder Decaid's grinder library lacks can be added, only on your tap:
  in Settings > Coach (**Add a grinder**), or on the coach's card when you
  name it in the chat. CafAI links it, so grind moves come in its own
  steps, and takes the one Decaid already has rather than add it twice.
  **Edit grinders in DYE2** opens DYE2's Grinders page.

### The everyday skin

- The tints are named for coffee: Lagoon, Ocean and Steel are now Cold
  Brew, Blueberry and Tamper, and a look saved under an old name keeps its
  tint.
- Settings > Steam, hot water and flush is laid out by drink, as the
  machine row draws them: one stepper per setting with its unit beside the
  value, Up and Down from a keyboard, and "Saving…" or a failure under the
  setting itself.
- Settings > Log shows what CafAI sends to and gets from Decaid (REST calls
  and WebSocket frames) and the coach, raw: **Open log** lists it newest
  first, full screen, with filters, **Pause** and each entry's headers and
  body, and **Share**, **Email** and **Copy** send it with CafAI's and
  Decaid's versions. The API key and the bridge's pairing code are never in
  it.
- Settings shows the API key only while the coach runs on Anthropic; with
  Claude on your computer, only the bridge's address and code. What you
  saved for the other one stays saved.
- History's export: **Copy** works over plain http (a phone on the
  network), where it used to copy nothing.

### Decaid

- 25 fixes from the fresh-eyes review of the Decaid alignment (`197520d`):
  Decaid's plugins are read again until Decaid has loaded them; a field
  CafAI cannot read is unknown, never Decaid's default, and a list Decaid
  answers with null fails out loud; Connect follows Decaid's own choice of
  device; the drink settings show dashes until Decaid answers and need a
  DE1; a bag without a roast date never reuses an undated batch; a
  forgotten API key stays forgotten, and Decaid's copy catches up once
  Decaid is back.
- The drift watch also fails when a newer spec removes or retypes something
  CafAI uses, and files an issue when it could not look at every version or
  when files CafAI depends on changed.

### The repository

- A README for people who install CafAI: the status, screenshots, what you
  need, install, first run, privacy, troubleshooting, development, and
  "Influences and thanks".
- NOTICE now credits decaid-mcp (CafAI's shot diagnostics and four test
  shots) and the code ported from Decaid (its profile hash, its profile
  reading and writing, and the mock's profiles); the 0.1.0 zip's NOTICE
  lacked them.
- New: CONTRIBUTING.md, SECURITY.md (GitHub's private vulnerability
  reporting), this changelog, issue forms for bugs and features, and a pull
  request template; `npm run screenshots` retakes the README's pictures.
  The bug form asks for the log from Settings > Log.

## 0.1.0 (first release)

The first public version: a complete skin for Decaid with an AI dial-in
coach. It has passed every check against Decaid 0.8.8's simulated machine
and scale, but has not yet been used on a real Decent machine (see the
README's Status).

### The coach

- A chat per bag: pick the coffee from Decaid's bean library, photograph the
  bag, or describe it, and the coach suggests two to five starting profiles
  from Decent's own (Blooming Espresso, D-Flow / default, Londonium, Rao
  Allongé, Gentle and Sweet).
- After each shot it reads the shot from Decaid, asks how it tasted, and
  proposes one change at a time within the profile's declared bounds, as a
  plain-language diff you confirm; every version is kept, with Undo.
- Grind moves from Decaid's grinder library; recorded setups from Decaid's
  DYE2 plugin; taste notes and stars written to the shot in Decaid (and so to
  Visualizer), with an **On Visualizer** link once the plugin has uploaded it.
- The coach runs on your Anthropic API key, or on your own Claude Pro or Max
  plan through CafAI Bridge (`npm run bridge`) on a Mac or Windows PC.

### The everyday skin

- Espresso, Steam, Flush and Hot water from the top bar, Stop in place of the
  one running; a live stats card in the chat; a big live shot graph that takes
  the screen while a shot runs.
- Tablet and phone layouts, down to the Chromium 91 WebView of older Decent
  tablets; Dark, Light or Auto in seven tints or any hue.
- Steam, hot water and flush presets in Settings; alerts with one-tap fixes
  (connect the machine or scale, let Decaid stop shots at the target weight).

### Decaid

- Checked against Decaid v0.8.8: a contract typecheck against Decaid's own
  REST and WebSocket specs, tests against a running Decaid (`npm run
  test:decaid`), and a daily drift watch for newer Decaid releases.
- CafAI's data is backed up to Decaid's key-value store and restored after a
  Decaid update; the API key is copied there only if you choose to.
- Settings > About shows your Decaid next to the one CafAI was verified with,
  and anything Decaid sent that CafAI did not expect, with a report to copy.
