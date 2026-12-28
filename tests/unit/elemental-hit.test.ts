import { cleanup, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveFight, type Combatant, type ElementalHit } from '#lib/adventure/combat.ts';
import { buildPlayerCombatant, scaleCombatant } from '#lib/adventure/gear.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadGear, loadGearFromData } from '#lib/config/gear.ts';
import gearYaml from '#lib/config/gear.yaml';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import type { Rng, RngStream } from '#lib/utils/rng.ts';
import { specialValues, valueText } from '#lib/utils/gear-display.ts';
import Arsenal from '#lib/views/arsenal.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory.ts';

// A weapon's chance of elemental damage (0024 §6)
const adventure = loadAdventure();
const oneRound = { ...adventure.combat, roundCap: 1 };
const gear = loadGear();
const battery = gear.items.find((item) => item.special.elemental)!;
const { elemental } = battery.special;

const shock: ElementalHit = { element: 'shock', chance: 0.5, share: 0.5 };
const fighter = (o: Partial<Combatant> = {}): Combatant => ({
	maxHp: 1000,
	attack: 10,
	defense: 0,
	speed: 1,
	damageRange: 0,
	...o
});
/** Fixed rolls per stream, and which streams were drawn. */
function scripted(rolls: Partial<Record<RngStream, number>>): Rng & { drawn: Set<RngStream> } {
	const drawn = new Set<RngStream>();
	return {
		drawn,
		next(stream) {
			drawn.add(stream);
			return rolls[stream] ?? 0.99;
		}
	};
}

describe('elemental damage in a fight', () => {
	it('adds its share to a hit when the roll is under the chance', () => {
		const rng = scripted({ 'elemental-player': 0.49 });
		const { log, enemyHp } = resolveFight(fighter({ elemental: shock }), fighter(), rng, oneRound);
		expect(log[0]).toMatchObject({ damage: 15, elemental: { element: 'shock', damage: 5 } });
		expect(enemyHp).toBe(985);
	});

	it('adds nothing past the chance, and never rolls for a fighter without it', () => {
		const rng = scripted({ 'elemental-player': 0.5 });
		const { log } = resolveFight(fighter({ elemental: shock }), fighter(), rng, oneRound);
		expect(log.map((entry) => entry.damage)).toEqual([10, 10]);
		expect(log.some((entry) => entry.elemental)).toBe(false);
		expect(rng.drawn.has('elemental-enemy')).toBe(false);
	});

	it('is cut by a block like the rest of the hit, and gone when deflected', () => {
		const shield = {
			type: 'shield',
			deflectChance: 0.2,
			blockChance: 0.3,
			blockShare: 0.5
		} as const;
		const against = (roll: number) =>
			resolveFight(
				fighter({ elemental: shock }),
				fighter({ offhand: shield }),
				scripted({ 'elemental-player': 0, 'defense-enemy': roll }),
				oneRound
			).log[0];
		expect(against(0.3)).toMatchObject({ damage: 7.5, elemental: { damage: 2.5 } });
		expect(against(0.1).damage).toBe(0);
		expect(against(0.1).elemental).toBeUndefined();
	});

	it('leaves follow-ups alone', () => {
		const offhand = {
			type: 'weapon',
			followUpBase: 1,
			followUpAttack: 4,
			parryChance: 0,
			parryShare: 0
		} as const;
		const { log } = resolveFight(
			fighter({ speed: 3, elemental: shock, offhand }),
			fighter(),
			scripted({ combat: 0, 'elemental-player': 0, 'followup-player': 0 }),
			oneRound
		);
		const followUps = log.filter((entry) => entry.followUp);
		expect(followUps.length).toBeGreaterThan(0);
		expect(followUps.every((entry) => !entry.elemental)).toBe(true);
	});
});

describe('the weapon that carries it', () => {
	const stats = { strength: 10, agility: 10, willpower: 10, endurance: 10 };
	const wearing = (level: number, mastery: number) =>
		buildPlayerCombatant(stats, [{ item: battery, level, mastery }], gear, adventure);

	it('trains its chance like any special, from nothing', () => {
		expect(wearing(100, 0).elemental).toBeUndefined();
		expect(wearing(100, 50).elemental!.chance).toBeCloseTo(elemental!.chance / 2);
		// The item's level caps it
		expect(wearing(20, 100).elemental!.chance).toBeCloseTo(elemental!.chance / 5);
		expect(wearing(100, 100).elemental).toEqual(elemental);
		expect(scaleCombatant(wearing(100, 100), 3).elemental).toEqual(elemental);
	});

	it('is only allowed on a main-hand weapon', () => {
		for (const [enemy, piece] of [
			['enemy-2', 'hand'],
			['enemy-1', 'armor']
		] as const) {
			const data = structuredClone(gearYaml) as {
				items: Record<string, Record<string, { special: unknown }>>;
			};
			data.items[enemy][piece].special = { elemental };
			expect(() => loadGearFromData(data)).toThrow('only a main-hand weapon');
		}
	});
});

describe('how the item shows it', () => {
	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it('lists the chance, and in the arsenal what a shock adds', async () => {
		const chance = valueText(elemental!.chance, true);
		expect(specialValues(battery)).toMatchObject([{ full: elemental!.chance, isPercent: true }]);
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		const key = `${battery.zone}/${battery.id}`;
		const game = new GameBuilder().withLevel(5).build();
		game.adventure.load({
			...emptyAdventureState(),
			items: { [key]: { drops: 100, level: 100, itemExp: 1e12 } },
			loadout: { 'main-hand': key }
		});
		render(PageHarness, { props: { game, page: Arsenal } });
		screen.getAllByRole('button', { name: new RegExp(battery.name) })[0].click();
		const details = await screen.findByRole('region', { name: 'item details' });
		expect(details.textContent).toContain(chance);
		expect(details.textContent).toContain('50%');
	});
});
