# 0010: Save profiles and backups

- **Status**: Draft (later; not needed for the first migration)
- **Date**: 2026-12-12
- **Scope**: the storage layout (profile keys), a backup scheduler, a
  Settings → Saves UI, and possibly a backup folder on disk. Builds on
  [0009](0009-save-migrations.md).

## Context

0009 versions the save and keeps a pre-migration copy, which is the
minimum needed to ship migrations. The operator also wants (2026-12-12):

- **Profiles**: several independent saves, the way AD has 3 slots, here
  perhaps 5, "however many we can realistically fit".
- **Scheduled backups**: daily, keeping the last 10, so the player gets
  good backups for free.
- **Backups on disk**: ideally in a folder the player can navigate to.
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

**Proposal**:

- Live profiles stay in `localStorage`, at 5 × ~50 KB, comfortable.
- Backups go to **IndexedDB**. It uses the same origin quota pool, but the
  browser grants it far more than `localStorage`'s fixed ~5 MiB (MDN, same
  page). Writes are async, so they never stall the game loop.

### 2. Profiles

- Storage keys: `tomeclicker_profile_{1..5}`, plus `tomeclicker_active_profile`.
- The existing `tomeclicker_save` becomes profile 1 on first load. That is a
  change of storage layout, not of save shape, so it needs no
  `saveVersion` bump. It does need a test.
- Each profile is a full 0009 envelope and migrates on its own.

### 3. Backup schedule and retention

- **When**: once per day of play, at the first autosave after 24 h since
  that profile's last backup. Also, as in 0009, before any migration.
- **How many**: 10 per profile.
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

| Option                                             | How it works                                                                   | Limits                                                                                                                                                                 |
| -------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **File System Access API** (`showDirectoryPicker`) | The player picks a folder once, and the game writes dated backup files into it | Chromium browsers only, not Firefox or Safari (MDN). It needs a click to grant access. Whether the grant persists across sessions without re-prompting needs verifying |
| **Download a file**                                | "Download backup" writes a JSON file to the Downloads folder                   | Works everywhere, but only manually. It can't run automatically each day                                                                                               |
| **Origin Private File System**                     | A sandboxed file system                                                        | Not visible to the player, so it's no better than IndexedDB for this                                                                                                   |

**Proposal**: backups in IndexedDB by default, which is automatic and
works everywhere. An opt-in "back up to a folder" in Chromium browsers
uses the File System Access API. A download button is available
everywhere.

### 5. UI

Settings → Saves:

- the profile list: switch, rename, delete
- each profile's backups, with Export and Restore
- the folder opt-in
- "delete backups"

Restoring an older-version backup runs it through 0009's migrations.

## Rollout & verification

To plan once 0009 ships. Tests: the retention rule as a pure function (the
operator's v1 → v2 walkthrough is the test case), the profile 1 layout
move, and quota-error handling.

## Open questions

- 5 profiles? Measure real late-game save sizes first.
- Daily by wall-clock time, or by time played?
- Does the File System Access permission persist across sessions in
  current Chrome? Verify before promising "automatic" folder backups.
- Retention with profiles: 10 per profile, or 10 shared?
