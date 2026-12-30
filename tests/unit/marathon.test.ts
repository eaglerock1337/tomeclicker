import { describe, expect, it } from 'vitest';
import { ROAMING_BOSS_ID, areaLineup, withMarathons, worldAreas } from '#lib/adventure/areas.ts';
import { resolveFight } from '#lib/adventure/combat.ts';
import { dodgeText } from '#lib/utils/gear-display.ts';
import { jewelryDodge, jewelryRegen } from '#lib/adventure/jewelry.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear } from '#lib/config/gear.ts';
import { loadJewelry } from '#lib/config/jewelry.ts';
import { loadZones } from '#lib/config/zones.ts';
import {
	AdventureManager,
	emptyAdventureState,
	type AdventureState,
	type AdventureStopReason
} from '#lib/managers/adventure-manager.ts';
import { GameStateSchema } from '#lib/managers/save-schema.ts';
import { createSeededRng } from '#lib/utils/rng.ts';
import { Game } from '#lib/game.ts';

// Zone marathons (0027 §1-§2)
const adventure = loadAdventure();
const world = loadZones();
const need = world.rules.areaUnlockCompletions;
const MARATHON = 'zone-1/marathon';
const A1 = 'zone-1/area-1';
const A5 = 'zone-1/area-5';
const AMULET = 'zone-1/amulet';
const { fights, name } = world.zones[0].marathon!;

/** Through JSON and the save schema, as a reload would */
const throughSave = (state: AdventureState): AdventureState =>
	GameStateSchema.parse({ adventure: JSON.parse(JSON.stringify(state)) }).adventure;

function harness(state: Partial<AdventureState> = {}, level = 200, unlockWins = 0, zones = world) {
	const stops: AdventureStopReason[] = [];
	const manager = new AdventureManager(zones, adventure, {
		getStats: () => ({ strength: level, agility: level, willpower: level, endurance: level }),
		getCharacterExp: () => 1e12,
		spendCharacterExp: () => {},
		addCharacterExp: () => {},
		addStatExp: () => {},
		getCharExpMultiplier: () => 1,
		getStatExpMultiplier: () => 1,
		getKnowledgeEffects: () => ({ ap: 1, combat: 1, unlockWins, autoFarm: 0 }),
		onStopped: (reason) => stops.push(reason),
		shouldRepeat: () => true,
		rng: createSeededRng(7)
	});
	manager.load({ ...emptyAdventureState(), ...state });
	return { manager, stops };
}

const ready = (wins = need): Partial<AdventureState> => ({
	areaCompletions: {
		...Object.fromEntries([1, 2, 3, 4].map((a) => [`zone-1/area-${a}`, need])),
		[A5]: wins
	}
});

const finish = (manager: AdventureManager) => {
	for (let i = 0; i < 100_000 && manager.isRunning(); i++) manager.advance(5);
};

describe('a marathon re-saved by an older build', () => {
	it('keeps its length and enemies though that build dropped `fights`', () => {
		const { manager } = harness(ready());
		manager.start(MARATHON);
		manager.advance(20);
		const saved = throughSave(manager.serialize());
		delete saved.run!.fights;
		const reloaded = harness(saved).manager;
		expect(reloaded.getRunStatus()).toEqual(manager.getRunStatus());
		expect(reloaded.getRunStatus()!.fights).toBe(fights);
	});
});

describe('when the marathon opens', () => {
	it('needs the boss area’s wins, holding the other areas until it is won', () => {
		const short = harness(ready(need - 1)).manager;
		expect(short.getMarathon('zone-1')).toMatchObject({ won: false, available: false });
		expect(short.canStart(MARATHON)).toBe(false);
		expect(short.canStart(A1)).toBe(true);

		const { manager } = harness(ready());
		expect(manager.getMarathon('zone-1')).toMatchObject({ won: false, available: true });
		expect(manager.getMarathon('zone-1')!.area).toMatchObject({ key: MARATHON, name });
		expect(manager.canStart(MARATHON)).toBe(true);
		expect(manager.isUnlocked(A1)).toBe(true);
		expect(manager.isHeld(A1)).toBe(true);
		expect(manager.canStart(A1)).toBe(false);
		expect(manager.isHeld(A5)).toBe(false);
		expect(manager.canStart(A5)).toBe(true);
		expect(manager.isZoneOpen('zone-2')).toBe(false);
	});

	it('takes fewer wins with the upgrades that lower an area’s', () => {
		expect(harness(ready(need - 2), 200, 2).manager.canStart(MARATHON)).toBe(true);
		expect(harness(ready(need - 3), 200, 2).manager.canStart(MARATHON)).toBe(false);
	});

	it('has none in a zone without the data', () => {
		const without = structuredClone(world);
		delete without.zones[1].marathon;
		expect(harness({}, 200, 0, without).manager.getMarathon('zone-2')).toBeNull();
	});
});

describe('the run', () => {
	const areas = withMarathons(world, worldAreas(world));
	const marathon = areas.find((a) => a.key === MARATHON)!;
	const [legs, boss] = [marathon.marathon!.legs, marathon.roamingBoss];

	it.each([fights, 52, 5])('splits %i fights over the areas in order', (length) => {
		const lineup = areaLineup(marathon, length)(createSeededRng(1));
		expect(lineup).toHaveLength(length);
		expect(lineup.at(-1)).toBe(boss);
		expect(lineup.filter((e) => e.id === ROAMING_BOSS_ID)).toHaveLength(1);
		let from = 0;
		legs.forEach((leg, i) => {
			const to = Math.floor(((i + 1) * length) / legs.length);
			const own = lineup.slice(from, i === legs.length - 1 ? to - 1 : to);
			expect(own.every((e) => leg.spawns.some((s) => s.value === e))).toBe(true);
			expect(to - from).toBeGreaterThanOrEqual(Math.floor(length / legs.length));
			from = to;
		});
	});

	it('opens zone 2 once won, gives the areas back and never repeats', () => {
		const { manager, stops } = harness(ready());
		expect(manager.start(MARATHON)).toBe(true);
		expect(manager.serialize().run).toMatchObject({ area: MARATHON, fights });
		expect(manager.getRunStatus()!.fights).toBe(fights);
		finish(manager);
		expect(stops).toEqual(['finished']);
		expect(manager.getMarathon('zone-1')).toMatchObject({ won: true, available: false });
		expect(manager.serialize().marathonsWon).toEqual(['zone-1']);
		expect(manager.getSelectedArea()).toBe(A5);
		expect(manager.canStart(MARATHON)).toBe(false);
		expect(manager.canStart(A1)).toBe(true);
		expect(manager.canStart('zone-2/area-1')).toBe(true);
		expect(manager.getDefeats(`zone-1/${ROAMING_BOSS_ID}`)).toBe(1);
		expect(manager.getAp()).toBeGreaterThan(0);
	});

	it('is not won by a defeat', () => {
		const { manager, stops } = harness(ready(), 12);
		manager.start(MARATHON);
		finish(manager);
		expect(stops).toEqual(['death']);
		expect(manager.getMarathon('zone-1')).toMatchObject({ won: false, available: true });
	});

	it('resumes after a reload as it was, keeping its own length', () => {
		const { manager } = harness(ready());
		manager.start(MARATHON);
		manager.advance(300);
		const saved = throughSave(manager.serialize());
		const reloaded = harness(saved).manager;
		expect(reloaded.getRunStatus()).toEqual(manager.getRunStatus());
		finish(manager);
		finish(reloaded);
		expect(reloaded.serialize()).toEqual(manager.serialize());
	});

	it('is won once, ever: after a retreat the wins open zone 2 directly', () => {
		const { manager } = harness({ marathonsWon: ['zone-1'] });
		manager.resetJourney();
		expect(manager.serialize()).toMatchObject({ marathonsWon: ['zone-1'] });
		expect(manager.isZoneOpen('zone-2')).toBe(false);
		manager.load({ ...manager.serialize(), ...ready() });
		expect(manager.isZoneOpen('zone-2')).toBe(true);
		expect(manager.canStart(MARATHON)).toBe(false);
		expect(manager.isHeld(A1)).toBe(false);
	});
});

describe('a marathon that gets faster (0030)', () => {
	const rules = { gear: loadGear(), adventure };
	const zone = world.zones[1];
	const climb = zone.marathon!.speedClimb!;
	const areas = withMarathons(world, worldAreas(world, rules), rules);
	const marathon = areas.find((a) => a.key === 'zone-2/marathon')!;

	it('keeps every enemy at the zone’s first level and speeds them up evenly', () => {
		const n = zone.marathon!.fights;
		const lineup = areaLineup(marathon, n)(createSeededRng(3));
		expect(lineup).toHaveLength(n);
		expect(new Set(lineup.map((e) => e.level))).toEqual(new Set([zone.areas[0].level]));
		const own = new Map(
			[
				...marathon.marathon!.legs.flatMap((l) => l.spawns.map((s) => s.value)),
				marathon.roamingBoss
			].map((e) => [e.id, e])
		);
		const ratios = lineup.map((e) => e.speed / own.get(e.id)!.speed);
		expect(ratios[0]).toBeCloseTo(1);
		expect(ratios.at(-1)).toBeCloseTo(climb);
		expect(ratios[10] - ratios[9]).toBeCloseTo((climb - 1) / (n - 1));
		lineup.forEach((e) => expect(e.attack).toBe(own.get(e.id)!.attack));
	});

	it('leaves the areas themselves at their own levels', () => {
		const last = areas.find((a) => a.key === 'zone-2/area-5')!;
		expect(last.boss!.level).toBe(zone.areas[4].level);
	});

	it('needs the boss area’s wins, is won once and reloads as it was', () => {
		const wins = Object.fromEntries(
			world.zones.slice(0, 2).flatMap((z) => z.areas.map((a) => [`${z.id}/${a.id}`, need]))
		);
		const { manager } = harness({ areaCompletions: wins, marathonsWon: ['zone-1'] }, 900);
		expect(manager.isHeld('zone-2/area-1')).toBe(true);
		expect(manager.isHeld(A1)).toBe(false);
		expect(manager.start('zone-2/marathon')).toBe(true);
		manager.advance(60);
		const reloaded = harness(throughSave(manager.serialize()), 900).manager;
		expect(reloaded.getRunStatus()).toEqual(manager.getRunStatus());
		finish(manager);
		expect(manager.serialize().marathonsWon).toEqual(['zone-1', 'zone-2']);
		expect(manager.isHeld('zone-2/area-1')).toBe(false);
	});
});

describe('regen on the metrocard (0027 §2)', () => {
	const amulet = loadJewelry(world).items.find((i) => i.id === AMULET)!;

	it('starts under 10%, grows a little a level and stops at its cap', () => {
		expect(jewelryRegen(amulet, 1)!.chance).toBeLessThan(jewelryRegen(amulet, 4)!.chance);
		expect(jewelryRegen(amulet, 5)!.chance).toBeCloseTo(0.1);
		expect(jewelryRegen(amulet, 1000)!.chance).toBe(amulet.regen!.maxChance);
	});

	it('heals a share of max HP, and logs it', () => {
		const player = { maxHp: 100, attack: 1, defense: 0, speed: 1 };
		const enemy = { maxHp: 5, attack: 10, defense: 0, speed: 1 };
		const fight = (regen?: { chance: number; share: number }) =>
			resolveFight({ ...player, regen }, enemy, createSeededRng(1), adventure.combat);
		const plain = fight();
		const healed = fight({ chance: 1, share: 0.01 });
		// Full HP in round 1: nothing to heal. Every later round heals 1
		expect(healed.playerHp).toBeCloseTo(plain.playerHp + healed.rounds - 1);
		expect(healed.log.filter((e) => e.healed).map((e) => e.round)).not.toContain(1);
		expect(fight({ chance: 0, share: 0.01 }).log).toEqual(plain.log);
	});

	it('goes into a run with the worn amulet, and survives a reload', () => {
		const items = { [AMULET]: { drops: 5, level: 0, itemExp: 0 } };
		const { manager } = harness({ items, loadout: { amulet: AMULET } }, 12);
		expect(manager.start(A1)).toBe(true);
		const { regen } = manager.serialize().run!.player;
		expect(regen).toEqual({ chance: 0.1, share: 0.01 });
		expect(throughSave(manager.serialize()).run!.player.regen).toEqual(regen);
	});
});

describe('the police badge’s dodge (0030)', () => {
	const BADGE = 'zone-2/amulet';
	const badge = loadJewelry(world).items.find((i) => i.id === BADGE)!;

	it('grows a little a level and stops at its cap', () => {
		expect(jewelryDodge(badge, 2)).toBeGreaterThan(jewelryDodge(badge, 1));
		expect(jewelryDodge(badge, 1000)).toBe(badge.dodge!.maxChance);
		expect(dodgeText(badge, 1)).toMatch(/\d%/);
	});

	it('goes into a run with the worn amulet, and survives a reload', () => {
		const items = { [BADGE]: { drops: 3, level: 0, itemExp: 0 } };
		const { manager } = harness({ items, loadout: { amulet: BADGE } }, 12);
		expect(manager.start(A1)).toBe(true);
		const { dodge } = manager.serialize().run!.player;
		expect(dodge).toBe(jewelryDodge(badge, 3));
		expect(throughSave(manager.serialize()).run!.player.dodge).toBe(dodge);
	});
});

describe('a new game', () => {
	it('starts with no marathon won and can’t run one', () => {
		const game = new Game();
		expect(game.adventure.serialize()).toMatchObject({ marathonsWon: [] });
		expect(game.canStartAdventure(MARATHON)).toBe(false);
	});
});
