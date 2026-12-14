# 0010: Save profiles and backups

- **Status**: Draft (later). Save details in Settings shipped in 0.13.0; profiles and backups are not built
- **Date**: 2026-12-12
- **Scope**: the storage layout (profile keys), a backup scheduler, a
  Settings → Saves UI, and possibly a backup folder on disk. Builds on
  [0009](0009-save-migrations.md).

## Context

0009 versions the save and keeps a pre-migration copy, which is the
minimum needed to ship migrations. The operator also wants (2026-12-12):

- **Profiles**: several independent saves. AD has 3 slots. In
  IndexedDB, the player can have as many as they want.
- **Scheduled backups**: daily, keeping the last 10, so the player gets
  good backups for free.
- **Backups on disk**: the player chooses their own save folder, then turns
  on automatic backups into it.
- **An in-game nudge** to set up backups (§6).
- A UI for all of this, at some point.

## Goals / Non-goals

- Goal: the player gets daily backups without doing anything.
- Goal: profiles and backups fit the browser's storage limits with room to
  grow, since adventure state will enlarge the save.
- Non-goal: cloud sync.

## Prior art

- AD: 3 save slots in the browser, plus manual export and import.

## Decision (proposed)

### 1. Storage budget

- **`localStorage`** holds about 5 MiB per origin (MDN, "Storage quotas
  and eviction criteria"). The ~4 KB limit applies to **cookies**, not
  `localStorage`.
- **A fresh save is about 8.8 KB** (measured 2026-12-12). A late-game save
  with adventure state might reach tens of KB. That is an estimate, to be
  measured as adventure lands.
- **5 profiles** × 10 backups × ~50 KB comes to about 2.5 MB. That's within
  `localStorage`, but too close for comfort as saves grow, and a quota error
  would make the live save fail too.

Slim saves (0009 §7) bring a save down to roughly 1–2 KB today. That is
an estimate, to be measured after the 1.0 → 2.0 migration.

**Proposal (operator, 2026-12-12): profiles and backups both move to
IndexedDB.**

- IndexedDB uses the same origin quota pool as other storage, but the
  browser grants it far more than `localStorage`'s fixed ~5 MiB (MDN, same
  page). That makes unlimited profiles realistic.
- Writes are async, so they never stall the game loop. Loading becomes
  async too, which means a small change to startup.
- Moving from `localStorage` to IndexedDB **doesn't add eviction risk**.
  Both are "best-effort" by default, and an eviction deletes all of an
  origin's data at once (MDN).

### 1a. Persistent storage (operator, 2026-12-12)

Facts from MDN ("Storage quotas and eviction criteria", and
`StorageManager.persist()`, read from MDN's GitHub source on 2026-12-12):

- **Best-effort** data survives "as long as the origin is below its
  quota, the device has enough storage space, and the user doesn't choose
  to delete" it.
- **Under storage pressure**, browsers evict the least recently used
  origins first, but they skip origins granted persistence.
- **`navigator.storage.persist()`** asks for persistence. The browser
  decides whether to grant it:
  - Firefox shows the user a permission prompt.
  - Safari and Chromium browsers approve or deny automatically, based on
    the user's history with the site, with no prompt.
- **Safari's proactive eviction**: with cross-site tracking prevention on,
  if an origin has "no user interaction, such as click or tap, in the last
  seven days of browser use", its script-created data is deleted. The
  WebKit blog (checked 2026-12-14):
  - **A Home Screen install is exempt**: "Web applications added to the
    home screen are not part of Safari and thus have their own counter of
    days of use", and "We do not expect the first-party in such a web
    application to have its website data deleted"
    ([webkit.org/blog/10218](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)).
  - **`persist()` isn't documented as an exemption** from the 7-day cap.
    WebKit grants it "based on heuristics like whether the website is
    opened as a Home Screen Web App", and persistent mode excludes an
    origin from quota eviction
    ([webkit.org/blog/14403](https://webkit.org/blog/14403/updates-to-storage-policy/)).
    Neither post says it stops the 7-day deletion.
- Chrome's research says browser eviction is rare for regularly visited
  sites.

**Decision:**

- Call `persist()` when the game creates its first profile, and again when
  the player opts into backups.
- Show the result in Settings → Saves: "Storage: persistent" or "Storage:
  may be cleared by the browser". Add a short hint for the latter.
- Use `navigator.storage.estimate()` to show usage.
- Persistence is a request, not a guarantee. So the folder backups (§4)
  remain the real safety net, especially on Safari.

### 2. Profiles

- Profiles live in IndexedDB, with no fixed count. The active profile's id
  is in `localStorage`.
- The existing `tomeclicker_save` becomes the first profile on first load.
  That is a change of storage layout, not of save shape, so it needs no
  `saveVersion` bump. It does need a test.
- Each profile is a full 0009 envelope and migrates on its own.

### 3. Backup schedule and retention

- **When** (operator, 2026-12-12): **every hour of gameplay**, at the
  first autosave after each full hour of play time since that profile's
  last backup. Also, as in 0009, before any migration.
- **Play time** isn't tracked today. It becomes a new additive save field,
  `playTimeMs`: active play only, not offline time. It's useful beyond
  backups, for example in future stats.
- **Naming**: each backup is stamped with profile, save version, date and
  time, such as `My Run · v2.1 · 2026-12-12 14:03:27`. As a file, that's
  `tomeclicker_my-run_v2.1_2026-12-12_140327.json`.
- **How many**: 10 per profile (operator, 2026-12-12). At one backup per
  hour, that is a rolling window of the last ~10 hours of play, plus one
  copy of every older save version (below).
- **Which to delete** once full (operator, 2026-12-12): the oldest backup,
  unless it is the last remaining copy of its `saveVersion`. In that case,
  delete the oldest backup of a version that has more than one copy. So
  one copy of every save version is always kept. Example: ten v1 backups,
  then a migration to v2. Each daily v2 backup pushes out the oldest v1,
  until one v1 and nine v2s remain. From then on, the oldest v2 goes, and
  the v1 stays.
- The pre-migration copies from 0009 fold into this pool.

### 4. Backups on disk

The browser can't silently write to an arbitrary folder. The options:

| Option                                             | How it works                                                                   | Limits                                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| **File System Access API** (`showDirectoryPicker`) | The player picks a folder once, and the game writes dated backup files into it | Chromium browsers only, not Firefox or Safari (MDN). It needs a click to grant access. Persistence across sessions: see below |
| **Download a file**                                | "Download backup" writes a JSON file to the Downloads folder                   | Works everywhere, but only manually. It can't run automatically each day                                                      |
| **Origin Private File System**                     | A sandboxed file system                                                        | Not visible to the player, so it's no better than IndexedDB for this                                                          |

**Does the folder grant persist?** (Chrome docs, checked 2026-12-14,
[persistent permissions](https://developer.chrome.com/blog/persistent-permissions-for-the-file-system-access-api)):
since Chrome 122, an **installed app** keeps access once granted
("Installed apps will automatically persist permissions"). A site that
stored the folder handle in IndexedDB and calls `requestPermission()` on
a later visit gets an "Allow on every visit" prompt, which "allows the app
to have indefinite access unless access is revoked". Otherwise, "access
lasts until you close the last tab of the origin". So backups are fully
automatic for an installed app, or after one "Allow on every visit"
click; the game should check `queryPermission()` before each write.

**Proposal (operator, 2026-12-12)**: Settings → Saves gets "Choose save
folder". Once a folder is chosen, an **Automatic backups** toggle writes
each daily backup there as a dated JSON file, as well as to IndexedDB.
Browsers without the API keep the IndexedDB backups and the download
button.

### 5. UI

Settings → Saves:

- the profile list: switch, rename, delete
- each profile's backups, with Export and Restore
- the folder opt-in
- "delete backups"

Restoring an older-version backup runs it through 0009's migrations.

### 6. The in-game nudge (idea for later)

If the player hasn't set up backups by their **first retreat** (operator,
2026-12-12), a journal entry
from the character nudges them in the game's snarky voice. The gist: "I
just realized I have a lot of stuff I could lose. Maybe I should look into
backing it up." It links to Settings → Saves.

- Trigger: the first retreat, with no backup folder chosen and no export
  done.
- The text is the operator's. Story-boi can draft options.
- It uses the story system's triggers. Whether the nudge has fired is new
  saved state, an additive field (0009).

## Rollout & verification

To plan once 0009 ships. Tests:

- the retention rule as a pure function (the operator's v1 → v2
  walkthrough is the test case)
- the hourly trigger driven by `playTimeMs`
- the move of the current save into the first profile
- `QuotaExceededError` handling
- `persist()` granted, denied, and unsupported

## Open questions

- **Ten hours is a short history.** Should older backups also thin out
  instead of being deleted outright, for example keeping the hourly ones,
  then one per day, then one per week? AD keeps far more. The operator was
  undecided, so this stays at 10 for now.
- Resolved (Chrome docs, 2026-12-14): the folder grant persists for an
  installed app, or after "Allow on every visit" (§4).
- Resolved in part (WebKit blog, 2026-12-14): a Home Screen install is
  exempt from Safari's 7-day deletion. Whether `persist()` alone exempts a
  site isn't documented (§1a).
- The nudge's text.
