# Early Adventure scaling and playtests

These are the original §11–18 of [0006](../decisions/0006-combat-ap-equipment.md).
Later decisions in 0017, 0018, 0021 and 0022 take precedence over these trials.

### 11. Scaling-pass anchors (operator, 2026-12-14)

The targets gamey-boi's scaling pass (ROADMAP §3) works back from.

- **The stretch from the adventure unlock to the first retreat: about 1 h for
  a very active player, 2–3 h for most players** (the 10-minute check-in).
  This refines 0012 §26's "a few hours".
- **Run 1 ends short of clearing zone 1, or just dipping into zone 2.** Boss
  KP mostly comes after the first retreat (0012 §29). Tunable.
- **Levels get significantly harder each time, and each zone is a much
  bigger jump that should feel punishing.** Moving up a zone needs the
  previous zone's gear and more levels. About ×10 per zone (§8b) is a
  ballpark; the sim may change it.
- **Zones 5 and 10 are like the others**, except for their special bosses
  (0005 §5); they may be harder or scale up more.
- **Agility matters for attack speed**: more Agility, more attacks.
  Rescaling §9a's speed thresholds or Agility's speed per level is fine.
  **Agility also shortens the prepare and recover phases** (§14).
- **A run starts slow and gets faster**: about 3–5 minutes for a 12-fight
  run (with travel) at the start of zone 1, falling to about a minute once
  the player is strong there (at least about 75 s with §14's fixed phases,
  which the operator accepts; tunable down).
- **12 fights per run for now**; later runs or zones may add enemies. **Basic
  stat blocks for enemies for now.**
- **Act I numbers (studying, Second Wind) may change too** if the targets
  need it, as long as the balance is checked with the sim.
- Numbers from the pass are proposals until the operator accepts them.

### 12. Answers to gamey-boi's round 1 (operator, 2026-12-14)

From the operator's answers to `design/drafts/adventure-scaling.md` (round 1,
otherwise still a proposal).

- **Active lever: Concentration.** Clicking in the adventure view during a
  run powers Concentration, a buff that multiplies the player's combat
  stats; the faster the clicking, the bigger the multiplier, and upgrades
  raise it further. This is how a very active player reaches about 1 h
  (§11) while v1 combat stays otherwise idle. (Not "Focus", which focus runs
  use.)
  - **Hold baseline**: press-and-hold (the "lazy" tap and hold, 5 clicks/s,
    a rate that may become upgradable) still needs someone at the machine: a
    decent bonus, about ×1.2 at base and up to about ×1.5. **Tapping faster
    than the hold rate gives more still**, and upgrades raise that ceiling.
    There is no separate autoclicker.
  - **Sizing left to gamey-boi**: reward active play of any kind, holding as
    a solid baseline, and the fastest clickers further. The ×1.2–1.5 figures
    are a guide, not fixed.
  - **Shape: momentum.** Clicking fills a multiplier bar, and the faster the
    clicking, the higher it fills. The bar drains, so holding a higher
    multiplier takes a higher sustained click rate. Balance around 5
    clicks/s as the baseline; above it, returns diminish (a softening curve,
    not a hard cap).
- **Idle is the primary way to play**: a fully idle player still progresses;
  being active stretches which areas and bosses the player can beat. The
  zone 1 boss reachable on run 1 stands for now; beating it early as an
  active push could become an achievement later.
- **Discipline multiplies adventure's character-EXP payback, and the entry
  cost scales with it.** (§16 later moved entry scaling to area victories.)
- **The decaying boss bonus multiplies adventure stat EXP and AP** (§9a).
- **What multiplies adventure stat EXP**: mostly AP upgrades, plus some KP
  upgrades (and Second Wind, §10). The studying % upgrades don't apply.
- **Offline split**: AP upgrades buy the share and KP upgrades the duration.
- **The AP tree's shape is deferred** to a later session.
- **The 10-minute check-in pace (about 1.7–2.2 h to the first retreat) looks
  about right.**

### 13. Answers to gamey-boi's round 3 (operator, 2026-12-14)

From the operator's answers to round 3's open questions in
`design/drafts/adventure-scaling.md` (R3.5; the rest of round 3 is still a
proposal).

- **The "very active player" (§11's 1 h anchor) taps about 10/s.** The
  holder sits between that and the check-ins (round 3: about 83–90 min).
- **Run 1's depth for active players** (a holder at zone-2/area-1, a fast
  tapper at zone-2/area-2 or 3, braked by the area chain) **is fine**.
- **Clicks count up to 15/s.** Faster input is ignored. The multiplier curve
  has no cap; the limit binds only on scripts.
- **Hold and taps don't stack.** A hold counts as one tap every 200 ms, as
  on Practice now.
- **The hold rate becomes upgradable later.** Whether an upgrade speeds up
  Concentration's hold, Practice's hold or both is deferred to balancing.
- **KP:** B(n)'s growth (×1.6 a retreat, from run 3) is fine, open to
  balancing. **A boss's first defeat pays KP that can be spent at once and
  takes effect in the same run:** a one-off shot in the arm, once per boss,
  and the only way to gain KP mid-run. All other KP comes from retreating,
  and only after the retreat (0012 §9 and §29).
- **Renown counts from a fixed area 5** (the zone-1 boss), at round 3's
  +11.5% per area capped at area 50 (0012 §22, draft §13).
- **The journey gate** (0012 §28): journey AP ≥ 1,000 and journey EXP ≥ 1e13
  for the first retreat, then ×10 AP and ×1,000 EXP per retreat.

### 14. Adventure v1 playtest round 1 (operator, 2026-12-15)

From the operator's first look at PR #71's adventure view.

- **Runs play out blow by blow.** The view shows the fight as it happens:
  both HP bars, which enemy of 12 it is and how many are beaten, each hit as
  it lands, and a count of each enemy type killed this run. It never shows a
  run's total time (a run is resolved when it starts; a timer would give the
  outcome away). Kill speed sets the pace: a strong player kills an enemy in
  2–3 hits. (Layout: §17; the log's pacing: §18.)
- **Each run has a prepare phase before it and a recover phase after it,
  about 30 s each** (placeholders, in `adventure.yaml`). Agility shortens
  both somewhat, and a mid-game upgrade (later; AP or KP) shortens or
  removes them.
- **No pause between enemies.** A death no longer returns the player to idle
  at once: it recovers for longer than a return (0021 §2, §6, which revises
  this).
- **Hits to kill**: at first a fight is a long exchange of small hits, and
  the player isn't killed at once either. A very strong player kills an
  enemy in one or two hits (one hit takes about half its HP). Gear is the
  main thing that moves the player between areas and zones: farm one gear
  set to reach the next.
- **No spoilers.** **Enemy names stay hidden until the player first meets
  them** (the bestiary's seen list, ahead of the bestiary itself, 0007).
  Only open zones are listed (§17).
- **Gear is the essential blocker between zones (2026-12-15).** Zone 2 can't
  be won on stats alone at v1's stat cap (scaling draft, round 5). The
  player needs zone-1 gear, levelled up somewhat with AP (not to full
  mastery), to reach zone 2. Until gear is in, the playtest is zone 1.
- **Later**: each enemy's own named attacks ("sword", "claw") in the log, as
  flavour; and a conversation on entry cost and balancing adventure against
  idling and the other systems.

### 15. Adventure v1 playtest round 2 (operator, 2026-12-15)

- **Character EXP is fuel, not income, at first.** This replaces §8b's "a
  well-played run is a net EXP gain" for the early game:
  - **A run costs character EXP to start.** Adventure turns EXP into stat
    EXP, AP and gear; Research and Practice keep it fuelled.
  - **AP upgrades make entry cheaper, and add a chance of getting some of
    the entry back.**
  - **KP upgrades make it profitable later on**: the §8b payback is
    something the player unlocks, not a v1 reward.
  - **Stat EXP from kills stays as it is** (§10).
  - The sizes, and what v1 pays before the AP tree exists, are for
    gamey-boi.
- **Drops, confirmed for v1** (§4 holds the rules): each kill has a small
  chance to drop that creature's item; the first kill of a creature
  guarantees one of its items, banked only on a safe return (a death
  carries the guarantee to the next run); the chest holds one item, rolled
  from the run's enemies weighted by kills, with upgrades raising it later;
  AP and stat EXP come on top.
- **Stopping a run is a way home.** Stopping mid-run starts the recover
  phase; once it finishes the player is home safe and keeps the items that
  dropped during the run, including a first-kill guaranteed item. The chest
  is forfeit: it is only for a completed run. A death still loses everything
  (§4) and, since 0021, recovers for longer than a return (§14). (Stop rules: §16, §17.)
- **Entry starts slow and tough** (operator, 2026-12-15): early runs are
  expensive against Research income, AP upgrades make them cheaper and
  easier, and rising costs push the player to retreat. gamey-boi sizes it
  against Research income.
- **The Retreat page comes later.** It no longer appears with adventure at
  level 5 ([0012](../decisions/0012-retreat-and-knowledge.md) §26); it waits for a later
  milestone (when: §16).
- **Upgrade cards keep their current number format** for now; the operator may
  standardize on three decimals later.
- **Travel reads as a journey**: a bar that fills left to right while
  preparing and drains back right to left while recovering, not a countdown.
- **The first death gets a chapter 2 journal entry**, the operator's to
  write, with a new story trigger. Saves don't record earlier deaths, so a
  player who already died on the preview sees it on their next death
  (accepted).
- **Number display**: large numbers condense with three digits after the
  decimal ("33.751 B"), with a short or long suffix ("33.751 billion") in
  Settings (the notation list: §16). Where the long form doesn't fit, as in
  the top bar on a phone, the short form is used. The top bar condenses EXP
  once the exact number gets too wide. A config preference, not the save.

### 16. Answers to gamey-boi's round 6 (operator, 2026-12-15)

Answers to [design/drafts/adventure-scaling-round-6.md](../drafts/adventure-scaling-round-6.md) §R6.7.

- **No AP slice in v1.** Zone 2 waits until AP upgrades start; the playtest
  stays in zone 1 until then. Round 6 found that without an AP sink no player
  reaches stats 25 in v1, so 0017's zone-2 target is tested then.
- **Entry: tough for idle, slightly easier for active.** Partly active play
  is still expected for the best pace; the gap tapers later.
- **Each area's entry scales with its victories** (operator, 2026-12-16,
  settling an open question, rather than Discipline), so EXP gain stays
  important; difficulty scales through stats and equipment.
- **Enemies' character EXP rewards are removed** (v1 runs pay none, §15).
- **Gear gives flat stat bonuses** that help most at first, not percentages:
  the first weapon (a baseball bat, say) adds +X attack and makes the zone
  easier. **Gear also has special properties, NGU Idle-style**, that start
  small and grow as the item levels ([reference](../reference/ngu-idle.md)).
- **Gear is curated, not an automatic upgrade.** A new item should start
  weaker than, or close to, the levelled item it would replace, and the
  loadout marks that it can become better. Example loop: find zone-2 gear
  while pushing with active help, then level it back in zone 1.
- **Item EXP is kept on a death.**
- **Runs stay idle when the bank runs dry**: no auto-restart once Research
  refills it; QoL upgrades can help later.
- **When the Retreat page appears is still open.** Candidates: the first
  zone-1 boss kill (round 6's pick), all stats at 20, the first defeat, or
  the first few defeats.
- **Stopping**:
  - stop is offered only during combat; a won run can't be stopped, and
    neither can preparing or the trip home;
  - the confirmation prompt is §17;
  - stopping early can become a strategy for farming first-kill guaranteed
    items; the operator will write it up in Notes later;
  - a Library action waits until the player is home (or for a spare idle
    slot, once multitasking is unlocked).
- **The first-death journal entry sits early in chapter 2**, right after
  adventure unlocks: losing is expected early.
- **The Library stays blocked while a run is out**, for now. **Number
  notation** is one list of four: short suffix, long suffix, scientific,
  engineering.
- **Tabled: randomness in combat stats.** Spread in attack and defense per
  blow or fight would vary fights but make win chances harder to predict
  (revisited in §17).

### 17. Adventure layout, round 3 (operator, 2026-12-16)

Notes ahead of the operator's mockups, which will settle details. This is the
current layout, replacing §14's panes and carousels and §16's pane order.

- **Laid out like the upgrades page, mirrored.** Wide screens: the fight and
  its details docked on the **left**, the list of places to fight on the
  right. Narrow screens stack them, top to bottom: the fight (the enemy, and
  the zone and area the run is in), the fight log as a panel to expand, then
  the list of zones and areas.
- **The fight pane stays clean**: HP bars, the travel bar and the stop
  button. The blow-by-blow lives in the details (the fight log).
- **Zones are collapsible headers**, like the upgrade categories, with the
  zone's name and description and its areas listed under it. **Only open
  zones are listed**: the list starts with zone 1 and grows as zones open; no
  "???" preview. Enemy names stay hidden until met (§14).
- **Each area is a tile**, like an upgrade card, with its description, entry
  cost and stats such as times beaten and win chance, and its own start
  button.
- **The log panel holds**, top to bottom: the enemies beaten this run ("Sewer
  Rat x3"), then the current fight's blow-by-blow. The past-fights list goes
  (later: §18's past-runs section).
- **Runs aren't cancelled by accident** (operator, 2026-12-16): while a run
  is going, every area's start button is greyed out (no restart). Stopping
  asks first, in a popup: the player keeps what they've earned so far but
  loses the run's progress in the area. The button reads "return home". A
  setting to turn the prompt off comes later.
- **Auto-retry, off by default** (operator, 2026-12-16): a toggle on the
  Adventure page. Off, a won run pays out (chest included) and stops there:
  the idle slot empties (the orange cue) and the player picks the next area.
  On, it repeats the area (§8a's auto-repeat). Turning it off mid-run lets
  that run finish first. A UI preference kept with the other settings (like
  tap to buy), not in the save. This replaces "runs auto-repeat while idle"
  as the default.
- **Later, maybe once quests are worked on** (operator, 2026-12-16):
  - **Varied combat**: spread in attack, plus blocking, dodging and similar,
    revisiting §16's tabled randomness. NGU Idle's manual moves (Parry and
    Block halve damage, Charge, buffs) are prior art
    ([ngu-idle.md](../reference/ngu-idle.md) "Combat").
  - **Enemy flavour lines**: moved up by §18; they go with §14's named
    attacks.

### 18. The feel, playtest round 3 (operator, 2026-12-17)

After playing the AP/Bestiary preview: the page works, but doesn't feel like
the game he wants. This sets the target; §17's layout stays unless a line
here changes it.

- **The target is ITRTG crossed with NGU Idle**: ITRTG for the feel of an
  idle action, NGU for how stats and gear are shown.
- **Numbers ticking in the main pane**; flavour belongs in the details.
- **Fixed-width font (JetBrains Mono) for anything about stats**: HP,
  damage, levels, costs, rates, estimates.
- **No unspent AP on the Adventure page.** The AP balance shows only on the
  AP page (0018).
- **No AP per kill in the fight log, and no chest in the text** (replacing
  the §17 "each with the AP it dropped" and §15's chest wording).
- **The top of the page shows the AP this run has earned so far**, potential
  until the run ends safely (AP is still paid only at the end of a won run).
- **Each area shows a rough estimate of the AP a full run earns.**
- **The fight log stays blow by blow, but much slower**: the blows come far
  too fast now. **Fight speed** rises with agility and with AP and KP
  upgrades (operator, 2026-12-17).
- **Enemies occasionally say something** in the blow-by-blow, NGU-style.
  These **come later**, as their own design doc and feature: said only
  occasionally, a few times a fight at most, depending on its length.
- **Past runs get their own section** in the details, apart from the fight
  log: the last few runs and how each ended.
- **Fight balance (same day)**: zone 1 area 3 is easy at stats 16–18 with no
  gear; gear must become necessary as the player progresses. Shortcuts
  belongs much later (about 500 AP); auto-retry after 25–50 won runs. See
  gamey-boi's rebalance draft.
