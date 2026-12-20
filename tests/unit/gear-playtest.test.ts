import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GameBuilder } from '../helpers/gameFactory.ts';

it.each([
	['01-fresh', 0, 0, 0],
	['02-first-kill', 1, 0, 0],
	['03-locked-story-v26', 1, 0, 0],
	['04-weapon', 0, 1, 1],
	['05-weapon-shield', 0, 2, 2],
	['06-full-wardrobe', 0, 10, 7]
] as const)(
	'imports the %s playtest save and starts Flatbush',
	(file, pending, owned, equipped) => {
		const game = new GameBuilder().build();
		const raw = readFileSync(`playtest/gear/${file}.json`, 'utf8');
		expect(game.importSave(raw).success).toBe(true);
		expect(game.showAdventure()).toBe(true);
		expect(game.adventure.getAvailableGearPickupCount()).toBe(pending);
		const gear = game.adventure.getOwnedGear();
		expect(gear).toHaveLength(owned);
		expect(gear.filter((g) => g.equippedSlot)).toHaveLength(equipped);
		if (pending) {
			const [entry] = game.adventure.getDiscoveredBestiary();
			expect(entry.storyAvailable).toBe(file === '02-first-kill');
			expect(game.claimBestiaryGear(entry.key)).toBeDefined();
			expect(game.claimBestiaryGear(entry.key)).toBeUndefined();
		}
		expect(game.startAdventure('zone-1/area-1')).toBe(true);
	}
);
