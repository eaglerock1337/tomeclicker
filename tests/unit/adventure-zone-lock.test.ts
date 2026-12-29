import { describe, it, expect } from 'vitest';
import { Game } from '#lib/game.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureDeps
} from '#lib/managers/adventure-manager.ts';
import { loadZones, loadZonesFromData } from '#lib/config/zones.ts';
import zonesYaml from '#lib/config/zones.yaml';

// zones.yaml's openZones: a zone past it stays shut, whatever the player has beaten
describe('zones.yaml openZones lock', () => {
	const allWon = Object.fromEntries([1, 2, 3, 4, 5].map((a) => [`zone-1/area-${a}`, 100]));

	it('ships with zone 2 open once the zone 1 boss is beaten', () => {
		const game = new Game();
		const state = game.adventure.serialize();
		game.adventure.load({ ...state, areaCompletions: { ...allWon, 'zone-1/area-5': 0 } });
		expect(game.adventure.isZoneOpen('zone-2')).toBe(false);
		game.adventure.load({ ...state, areaCompletions: { ...allWon, 'zone-1/area-5': 1 } });
		expect(game.adventure.isZoneOpen('zone-2')).toBe(true);
	});

	it('keeps a zone past the lock shut even with every area before it beaten many times', () => {
		const world = loadZones();
		const manager = new AdventureManager(
			{ ...world, rules: { ...world.rules, openZones: 1 } },
			loadAdventure(),
			{} as AdventureDeps
		);
		manager.load({ ...emptyAdventureState(), areaCompletions: allWon });
		expect(manager.isUnlocked('zone-1/area-5')).toBe(true);
		expect(manager.isUnlocked('zone-2/area-1')).toBe(false);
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
