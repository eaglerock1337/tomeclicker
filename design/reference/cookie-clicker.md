# Cookie Clicker

- **Source**: https://cookieclicker.wiki.gg/wiki/Ascension. The wiki's
  Heavenly Chips and Prestige pages redirect there, and it also covers the
  heavenly upgrade tree.
- **Read**: 2026-12-14, by a fetch agent. Facts below are quoted or
  paraphrased from that page unless marked otherwise.
  - Not reachable: `/wiki/Heavenly_Upgrades` (HTTP 404).
- Closed source, web. Borrow the ideas only.

## Prestige and heavenly chips (from the wiki)

- **Prestige from cookies baked**: each ascension grants "the difference
  between the old prestige and (x/1trillion)^(1/3) where x is the amount of
  cookies baked all time". It's the cube root of all-time cookies, in
  trillions.
- **Passive bonus**: "A prestige level grants a +1% boost to CpS. This
  stacks additively for every prestige level." The page doesn't say
  whether an upgrade has to unlock it.
- **Heavenly chips**: earned 1:1 with prestige levels on ascension, and
  "the currency used to buy Heavenly Upgrades". So there are two tracks:
  prestige levels are never spent and keep the passive bonus, while chips
  are spent. The page doesn't say clearly whether unspent chips carry over.

## The heavenly upgrade tree (from the wiki)

- Each upgrade has an unlock condition naming its parent upgrade, so the
  upgrades form chains. Some nodes need two parents (Synergies Vol. I needs
  Dominions and Satan).
- Costs in chips, verbatim from the page:

  | Upgrade                     | Cost               | Needs             | Effect                                                       |
  | --------------------------- | ------------------ | ----------------- | ------------------------------------------------------------ |
  | Twin Gates of Transcendence | 1                  | Legacy            | Produces at 5% of CpS while the game is closed, up to 1 hour |
  | Persistent memory           | 500                | Legacy            | "Subsequent research will be 10 times as fast."              |
  | Permanent upgrade slot I    | 100                | Legacy            | Makes one chosen upgrade's effect permanent                  |
  | Permanent upgrade slot II–V | 20K, 3M, 400M, 50B | the previous slot | The same, one more slot each                                 |

  Legacy's and Heavenly cookies' costs came only from a summary of the page,
  not its text, so they're left out.

- **Kept on ascension**: "The upgrades purchased here will never be
  deleted". The page doesn't list what resets (cookies, buildings).

## The ascend screen (from the wiki)

- Opened from the Legacy button under Info. Challenge Mode can be turned on
  before reincarnating.
- The page describes **no preview** of the prestige or chips an ascension
  would give. 0012 §6 lists Cookie Clicker among games with a before/after
  preview; that claim isn't backed by this page.

## Patterns relevant to TomeClicker

| Cookie Clicker                            | TomeClicker                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------ |
| Prestige levels (kept) and chips (spent)  | All-time KP (passive bonus) and spendable KP (0012 §3)                               |
| +1% CpS per prestige level, additive      | All-time KP's steady passive multiplier (0012 §9); §12 proposed +1% per KP, additive |
| Cube root of all-time cookies             | 0012 §8 proposed a square root for overflow; §22 has the curve                       |
| Parent-gated upgrade chains               | The KP trees (0012 §4, §25)                                                          |
| Permanent upgrade slots, very steep costs | Idea: a late KP node that keeps one run upgrade across retreats                      |
| Twin Gates: a capped offline trickle      | Idea for offline progress (ROADMAP Later): a KP node raises its cap                  |
