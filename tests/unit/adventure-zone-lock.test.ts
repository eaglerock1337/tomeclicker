import { describe, it, expect } from 'vitest';
import { Game } from '#lib/game.ts';
import { loadZones, loadZonesFromData } from '#lib/config/zones.ts';
import zonesYaml from '#lib/config/zones.yaml';

// zones.yaml's openZones (operator, 2026-12-17): zone 2 stays shut until gear
// v1 ships, whatever the player has beaten
describe('zones.yaml openZones lock', () => {
	it('ships with only zone 1 open', () => {
		expect(loadZones().rules.openZones).toBe(1);
	});

	it('keeps zone 2 locked even with every zone-1 area beaten many times', () => {
		const game = new Game();
		const state = game.adventure.serialize();
		const completions: Record<string, number> = {};
		for (let a = 1; a <= 5; a++) completions[`zone-1/area-${a}`] = 100;
		game.adventure.load({ ...state, areaCompletions: completions });
		expect(game.adventure.isUnlocked('zone-1/area-5')).toBe(true);
		expect(game.adventure.isUnlocked('zone-2/area-1')).toBe(false);
	});

	it('is optional, and rejects a zero or fractional value', () => {
		const raw = structuredClone(zonesYaml) as { rules: Record<string, unknown> };
		const withLock = (openZones: unknown) => ({ ...raw, rules: { ...raw.rules, openZones } });
		expect(loadZonesFromData(withLock(undefined)).rules.openZones).toBeUndefined();
		expect(loadZonesFromData(withLock(2)).rules.openZones).toBe(2);
		expect(() => loadZonesFromData(withLock(0))).toThrow(/openZones/);
		expect(() => loadZonesFromData(withLock(1.5))).toThrow(/openZones/);
	});
});
