import { describe, it, expect } from 'vitest';
import {
	loadAdventure,
	loadAdventureFromData,
	loadApUpgrades,
	loadApUpgradesFromData
} from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';

// The data behind AP upgrades (0018) and the bestiary (0007): gamey-boi's
// zone-1 draft (design/drafts/ap-upgrades-and-bestiary.md §2-§3, §6, §8)
const config = loadApUpgrades();

describe('ap-upgrades.yaml (0018, draft §2-§3, §8)', () => {
	it('loads the rebalanced grid: four full columns and four scalers', () => {
		const cells = Object.entries(config.cells);
		expect(cells).toHaveLength(16);
		const at = (column: string, row: number) =>
			cells.find(([, c]) => c.column === column && c.row === row)?.[0];
		// Playtest 1 (0018 round 4): prepare/recover steps first, auto-retry
		// low in supplies so only shortcuts waits on it, shortcuts at the foot
		expect(at('supplies', 1)).toBe('light-pack');
		expect(config.cells['light-pack'].effect).toEqual({ phaseFactor: 0.95 });
		expect(at('supplies', 3)).toBe('auto-retry');
		expect(at('supplies', 4)).toBe('shortcuts');
		expect(config.cells['shortcuts'].costs[0]).toBeGreaterThanOrEqual(500);
		// Field guide is on hold, D2 restless is a later QoL unlock (0018)
		// 0018 "training row 4" (operator, 2026-12-25)
		expect(at('training', 4)).toBe('auto-farm');
		expect(config.cells['auto-farm'].costs).toHaveLength(2);
		expect(at('passive', 2)).toBe('haggling');
		expect(at('passive', 3)).toBe('deep-study');
		expect(Object.keys(config.scalers)).toEqual([
			'supply-lines',
			'disciplines-echo',
			'bounty',
			'defeat-recovery',
			'fresh-perspective'
		]);
		expect(config.grid.exclusive).toEqual({ rows: [3, 4], columns: ['active', 'passive'] });
	});

	it('keeps AP gains small: hard lessons ×2 at most, seasoned ×1.5 (0018 round 4)', () => {
		const lessons = config.cells['hard-lessons'];
		expect(1 + lessons.effect.statExpAdd! * lessons.costs.length).toBe(2);
		expect(config.cells['seasoned'].effect.statExpFactor).toBe(1.5);
	});

	it('rejects a typo in an effect key, two cells in one slot, and an id shared with a scaler', () => {
		const typo = structuredClone(config) as unknown as Record<string, Record<string, unknown>>;
		(typo.cells['packed-lunch'] as Record<string, unknown>).effect = { entryFactr: 0.85 };
		expect(() => loadApUpgradesFromData(typo)).toThrow(/cells\.packed-lunch\.effect/);

		const clash = structuredClone(config);
		clash.cells['packed-lunch'].row = 1;
		expect(() => loadApUpgradesFromData(clash)).toThrow(/two cells at supplies\/1/);

		const shared = structuredClone(config);
		shared.scalers['auto-retry'] = shared.scalers['bounty'];
		expect(() => loadApUpgradesFromData(shared)).toThrow(/also names a cell/);
	});

	it('rejects a gate naming a cell that does not exist', () => {
		const bad = structuredClone(config);
		bad.scalers['bounty'].opens = { cell: 'no-such-cell' };
		expect(() => loadApUpgradesFromData(bad)).toThrow(/unknown cell/);
	});

	it('rejects a cell or scaler with no effect, and half of the echo’s share', () => {
		const empty = structuredClone(config);
		empty.cells['seasoned'].effect = {};
		expect(() => loadApUpgradesFromData(empty)).toThrow(/a cell needs an effect/);

		const half = structuredClone(config);
		half.scalers['disciplines-echo'].effect = { shareCap: 0.25 };
		expect(() => loadApUpgradesFromData(half)).toThrow(/shareCap and shareDecay go together/);

		const none = structuredClone(config);
		none.scalers['bounty'].effect = {};
		expect(() => loadApUpgradesFromData(none)).toThrow(/a scaler needs an effect/);
	});
});

describe('the bestiary and entry scaling config', () => {
	it('rejects thresholds that don’t match the tier shares or don’t rise', () => {
		const raw = structuredClone(loadAdventure()) as unknown as Record<
			string,
			Record<string, unknown>
		>;
		const thresholds = raw.bestiary.thresholds as Record<string, number[]>;
		thresholds.boss = [1, 5];
		expect(() => loadAdventureFromData(raw)).toThrow(/bestiary\.thresholds\.boss/);
		thresholds.boss = [1, 5, 5];
		expect(() => loadAdventureFromData(raw)).toThrow(/thresholds must rise/);
	});

	// Content-free on purpose: the story text is the operator's, so this checks only
	// that every enemy has one. Never pin story wording in a test
	it('loads the entry scaling and a story for every enemy', () => {
		const world = loadZones();
		expect(world.rules.entryScaling).toEqual({ perVictory: 0.1, exponent: 1 });
		for (const zone of world.zones) {
			for (const enemy of [...Object.values(zone.enemies), zone.boss, zone.roamingBoss]) {
				expect(typeof enemy.story).toBe('string');
				expect(enemy.story.trim()).not.toBe('');
			}
		}
	});
});
