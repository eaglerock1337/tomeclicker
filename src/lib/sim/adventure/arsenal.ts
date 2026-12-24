/**
 * The sim player's inventory over time (0024): drops, first-kill pickups,
 * refining, mastery, jewelry and which pieces are worn. Item rules are the
 * game's own (adventure/gear.ts, adventure/loot.ts); jewelry is not built yet,
 * so its rules live here.
 */

import {
	actionChances,
	damage,
	followUpChance,
	type Combatant,
	type PhysicalStats
} from '#lib/adventure/combat.ts';
import {
	ALL_RULES,
	addItemCopy,
	buildPlayerCombatant,
	itemProgress,
	levelScale,
	masteryGain,
	type EquippedGear,
	type GearBonuses,
	type ItemRecord
} from '#lib/adventure/gear.ts';
import { rollLoot } from '#lib/adventure/loot.ts';
import { PHYSICAL_STATS, type Enemy } from '#lib/adventure/rewards.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { EquipmentSlot, GearItem } from '#lib/config/gear.ts';
import { ARMOR_SLOTS } from '#lib/config/zones.ts';
import {
	ECONOMY_STATS,
	JEWELRY_SLOTS,
	type EconomyStat,
	type GearProgressionConfig,
	type JewelryItem,
	type JewelrySlot,
	type SimGear
} from '#lib/sim/adventure/gear-config.ts';
import { createSeededRng, type Rng } from '#lib/utils/rng.ts';

/** Keeps jewelry's own rolls off the stream rollLoot draws from the same run seed. */
const JEWELRY_SEED_SALT = 0x6a65776c;
const HAND_SLOTS = ['main-hand', 'off-hand'] as const;
const combatStats = ['maxHp', 'attack', 'defense', 'speed'] as const;

export const itemKey = (item: GearItem): string => `${item.zone}/${item.id}`;
const enemyOf = (item: GearItem): string => `${item.zone}/${item.enemyId}`;
const isJewelry = (item: GearItem | JewelryItem): item is JewelryItem => 'chancePerKill' in item;

/** A jewelry piece's level is its drop count, up to the cap (0006 §7). */
export function jewelryLevel(drops: number, { maxLevel }: { maxLevel: number }): number {
	return Math.min(maxLevel, drops);
}

/** What one piece gives at a level: main stats linear, specials on the curve (0024 §5). */
export function jewelryBonus(
	item: JewelryItem,
	level: number,
	rules: Pick<GearProgressionConfig['jewelry'], 'maxLevel' | 'statScaleAtMax' | 'specialExponent'>
) {
	const scale = levelScale(level, rules);
	const share = (level / rules.maxLevel) ** rules.specialExponent;
	const stats = (of: (stat: (typeof combatStats)[number]) => number) =>
		Object.fromEntries(combatStats.map((stat) => [stat, of(stat)])) as unknown as Combatant;
	return {
		flat: stats((s) => share * (item.special?.flat?.[s] ?? 0)),
		percent: stats(
			(s) => scale * (item.base?.[s] ?? 0) + share * (item.special?.percent?.[s] ?? 0)
		),
		economy: Object.fromEntries(
			ECONOMY_STATS.map((s) => [s, share * (item.special?.economy?.[s] ?? 0)])
		) as Record<EconomyStat, number>
	};
}

/**
 * A cheap analytic stand-in for how strong a combat block is against a typical
 * enemy: log of (share of its HP dealt per round / share of ours taken). Mean
 * actions, offhand and follow-ups counted; damage ranges, overkill and turn
 * order not. Only ever compares loadouts, never decides a fight.
 */
export function combatPower(player: Combatant, enemy: Combatant, adventure: AdventureConfig) {
	const { combat } = adventure;
	const actions = (own: number, other: number) => {
		const { second, third } = actionChances(own, other, combat);
		return 1 + second + second * third;
	};
	const mine = actions(player.speed, enemy.speed);
	const theirs = actions(enemy.speed, player.speed);
	let dealt = mine * damage(player.attack, enemy.defense, combat);
	let taken = theirs * damage(enemy.attack, player.defense, combat);
	const off = player.offhand;
	if (off?.type === 'shield') {
		taken *= 1 - off.deflectChance - off.blockChance * off.blockShare;
	} else if (off) {
		taken *= 1 - off.parryChance * off.parryShare;
		if (off.followUps !== false) {
			dealt +=
				Math.max(0, mine - theirs) *
				followUpChance(off.followUpBase, player.speed, enemy.speed, combat) *
				damage(off.followUpAttack, enemy.defense, combat);
		}
	}
	return Math.log(dealt / enemy.maxHp) - Math.log(taken / player.maxHp);
}

interface Loadout {
	hands: Partial<Record<(typeof HAND_SLOTS)[number], GearItem>>;
	armor: Partial<Record<(typeof ARMOR_SLOTS)[number], GearItem>>;
	jewelry: Record<JewelrySlot, (JewelryItem | undefined)[]>;
}

const copyLoadout = (l: Loadout): Loadout => ({
	hands: { ...l.hands },
	armor: { ...l.armor },
	jewelry: { amulet: [...l.jewelry.amulet], ring: [...l.jewelry.ring], charm: [...l.jewelry.charm] }
});

export class Arsenal {
	readonly items = new Map<string, ItemRecord>();
	/** Jewelry id to drops */
	readonly jewelry = new Map<string, number>();
	/** Enemy keys killed at least once, whose pickup is taken (once a lifetime) */
	private readonly claimed = new Set<string>();
	private readonly pools = new Map<string, GearItem[]>();
	private readonly byKey: Map<string, GearItem>;
	private loadout: Loadout;
	/** Moves whenever anything a combat block or the loadout depends on does */
	version = 0;

	constructor(
		readonly gear: SimGear,
		readonly rules: GearProgressionConfig,
		private readonly adventure: AdventureConfig,
		/** Picks which of an enemy's items its pickup is */
		private readonly rng: Rng
	) {
		this.byKey = new Map(gear.config.items.map((item) => [itemKey(item), item]));
		for (const item of gear.config.items) {
			const pool = this.pools.get(enemyOf(item)) ?? [];
			pool.push(item);
			this.pools.set(enemyOf(item), pool);
		}
		const empty = (slot: JewelrySlot) =>
			Array.from<JewelryItem | undefined>({ length: rules.jewelry.slots[slot] });
		this.loadout = {
			hands: {},
			armor: {},
			jewelry: { amulet: empty('amulet'), ring: empty('ring'), charm: empty('charm') }
		};
	}

	private rulesFor(item: GearItem) {
		return this.gear.byZone.get(item.zone)!;
	}

	/** An owned item as it counts now, or undefined. */
	owned(item: GearItem) {
		const record = this.items.get(itemKey(item));
		return record && itemProgress(record, this.rulesFor(item));
	}

	ownedItems() {
		return this.gear.config.items.flatMap((item) => {
			const state = this.owned(item);
			return state ? [{ item, ...state }] : [];
		});
	}

	/** One copy, refined at once (the sim's policy: never hold a duplicate). */
	addCopy(item: GearItem): void {
		const key = itemKey(item);
		const rules = this.rulesFor(item);
		const record = addItemCopy(this.items.get(key), rules);
		const { level, held } = itemProgress(record, rules);
		this.items.set(key, { ...record, level: level + held });
		this.version++;
	}

	private addJewelry(item: JewelryItem): void {
		this.jewelry.set(item.id, (this.jewelry.get(item.id) ?? 0) + 1);
		this.version++;
	}

	/**
	 * A finished run: mastery for every worn item from every kill (kept on a
	 * defeat), drops and chest only on a win (a defeat forfeits them), then any
	 * first-kill pickup, which a defeat keeps too.
	 * @param enemies - the run's lineup; only the first `fightsWon` fell
	 */
	collect(
		seed: number,
		zoneId: string,
		enemies: readonly (Enemy & { id: string })[],
		run: { won: boolean; fightsWon: number }
	): void {
		const kills = enemies.slice(0, run.fightsWon);
		// Drops are multiplied by what was worn on the way out
		const dropChance = 1 + this.economy().dropChance;
		for (const enemy of kills) this.train(enemy);
		if (run.won) this.loot(seed, zoneId, kills, dropChance);
		for (const { id } of kills) {
			const key = `${zoneId}/${id}`;
			const pool = this.pools.get(key);
			if (!pool || this.claimed.has(key)) continue;
			this.claimed.add(key);
			this.addCopy(pool[Math.floor(this.rng.next('drops') * pool.length)]);
		}
	}

	private train(enemy: Enemy): void {
		const base = PHYSICAL_STATS.reduce((sum, s) => sum + (enemy.rewards.statExp[s] ?? 0), 0);
		const multiplier = 1 + this.economy().masteryExp;
		for (const { item } of this.worn()) {
			const key = itemKey(item);
			const rules = this.rulesFor(item);
			const record = this.items.get(key)!;
			const before = itemProgress(record, rules);
			record.itemExp += masteryGain(base, before.level, rules) * multiplier;
			if (itemProgress(record, rules).mastery !== before.mastery) this.version++;
		}
	}

	private loot(
		seed: number,
		zoneId: string,
		kills: readonly { id: string }[],
		multiplier: number
	): void {
		const { jewelry } = this.rules;
		const fromBoss = jewelry.items.filter((i) => i.zone === zoneId && i.source === 'boss');
		const inChest = fromBoss.filter((i) => i.chest !== false);
		const pools = kills.map(({ id }): (GearItem | JewelryItem)[] =>
			id === 'boss'
				? jewelry.bossInChest
					? inChest
					: []
				: (this.pools.get(`${zoneId}/${id}`) ?? [])
		);
		const { config } = this.gear;
		// The boss's own jewelry rolls below, so it gets no gear-style roll here
		const chances = kills.map(({ id }) =>
			id === 'boss' ? 0 : Math.min(1, config.drops.chancePerKill * multiplier)
		);
		for (const item of rollLoot(seed, pools, true, config, chances)) {
			if (isJewelry(item)) this.addJewelry(item);
			else this.addCopy(item);
		}
		const rng = createSeededRng((seed ^ JEWELRY_SEED_SALT) >>> 0);
		const fromAny = jewelry.items.filter((i) => i.zone === zoneId && i.source === 'any');
		for (const { id } of kills) {
			for (const item of id === 'boss' ? [...fromBoss, ...fromAny] : fromAny) {
				// Drop chance specials never help jewelry, so a charm can't feed itself (0024 kit §3)
				const roll = rng.next('drops') < item.chancePerKill;
				if (roll || (item.firstKill && !this.jewelry.has(item.id))) this.addJewelry(item);
			}
		}
	}

	/** The worn gear with its slots, refines and mastery. */
	worn(loadout: Loadout = this.loadout): EquippedGear[] {
		return [...Object.entries(loadout.hands), ...Object.entries(loadout.armor)].map(
			([slot, item]) => {
				const { level, mastery } = this.owned(item)!;
				return { item, level, mastery, slot: slot as EquipmentSlot };
			}
		);
	}

	wornJewelry(loadout: Loadout = this.loadout) {
		return JEWELRY_SLOTS.flatMap((slot) =>
			loadout.jewelry[slot].flatMap((item) =>
				item ? [{ item, level: jewelryLevel(this.jewelry.get(item.id)!, this.rules.jewelry) }] : []
			)
		);
	}

	private jewelryTotals(loadout: Loadout = this.loadout) {
		const bonuses: GearBonuses = {
			flat: { maxHp: 0, attack: 0, defense: 0, speed: 0 },
			percent: { maxHp: 0, attack: 0, defense: 0, speed: 0 }
		};
		const economy: Record<EconomyStat, number> = { dropChance: 0, masteryExp: 0, statExp: 0 };
		for (const { item, level } of this.wornJewelry(loadout)) {
			const bonus = jewelryBonus(item, level, this.rules.jewelry);
			for (const stat of combatStats) {
				bonuses.flat[stat] += bonus.flat[stat];
				bonuses.percent[stat] += bonus.percent[stat];
			}
			for (const stat of ECONOMY_STATS) economy[stat] += bonus.economy[stat];
		}
		return { bonuses, economy };
	}

	economy(): Record<EconomyStat, number> {
		return this.jewelryTotals().economy;
	}

	combatant(stats: PhysicalStats, loadout: Loadout = this.loadout): Combatant {
		return buildPlayerCombatant(
			stats,
			this.worn(loadout),
			this.gear.config,
			this.adventure,
			ALL_RULES,
			this.jewelryTotals(loadout).bonuses
		);
	}

	/**
	 * The loadout policy: the strongest pieces against `enemy` as they are now.
	 * Coordinate ascent from the current loadout, one slot at a time (plus each
	 * complete armor set as one move, so a set bonus can be reached), in catalog
	 * order, changing only on a strict gain. A slot is never left empty when an
	 * owned item fits it, since every worn item earns mastery. It does not wear a
	 * weaker item to train it.
	 */
	equip(stats: PhysicalStats, enemy: Combatant): void {
		const owned = this.gear.config.items.filter((item) => this.items.has(itemKey(item)));
		const jewelry = this.rules.jewelry.items.filter((item) => this.jewelry.has(item.id));
		const score = (l: Loadout) => {
			const { economy } = this.jewelryTotals(l);
			const filled = this.worn(l).length + this.wornJewelry(l).length;
			return {
				filled,
				power:
					combatPower(this.combatant(stats, l), enemy, this.adventure) +
					this.rules.policy.economyWeight * ECONOMY_STATS.reduce((sum, s) => sum + economy[s], 0)
			};
		};
		let best = copyLoadout(this.loadout);
		let bestScore = score(best);
		const attempt = (change: (l: Loadout) => void) => {
			const next = copyLoadout(best);
			change(next);
			const got = score(next);
			if (
				got.filled > bestScore.filled ||
				(got.filled === bestScore.filled && got.power > bestScore.power + 1e-9)
			) {
				best = next;
				bestScore = got;
				return true;
			}
			return false;
		};
		for (let pass = 0; pass < 4; pass++) {
			let changed = false;
			for (const item of owned) {
				for (const slot of HAND_SLOTS) {
					if (item.slot !== slot && item.slot !== 'either-hand') continue;
					changed =
						attempt((l) => {
							// An item is in one hand only
							for (const other of HAND_SLOTS) if (l.hands[other] === item) delete l.hands[other];
							l.hands[slot] = item;
						}) || changed;
				}
				const armor = ARMOR_SLOTS.find((slot) => slot === item.slot);
				if (armor) changed = attempt((l) => (l.armor[armor] = item)) || changed;
			}
			for (const zone of this.gear.byZone.keys()) {
				const set = owned.filter(
					(item) => item.zone === zone && ARMOR_SLOTS.some((s) => s === item.slot)
				);
				if (set.length !== ARMOR_SLOTS.length) continue;
				changed =
					attempt((l) => {
						for (const item of set) l.armor[item.slot as (typeof ARMOR_SLOTS)[number]] = item;
					}) || changed;
			}
			for (const item of jewelry) {
				for (let i = 0; i < best.jewelry[item.slot].length; i++) {
					// One of each item: never the same piece in two slots
					if (best.jewelry[item.slot].includes(item)) break;
					changed = attempt((l) => (l.jewelry[item.slot][i] = item)) || changed;
				}
			}
			if (!changed) break;
		}
		this.loadout = best;
	}

	/**
	 * Whether a zone's full set (every armor slot and two hand pieces that fit
	 * together) is owned, each piece passing `test`.
	 */
	hasSet(zone: string, test: (piece: { level: number; mastery: number }) => boolean): boolean {
		const good = this.ownedItems().filter((p) => p.item.zone === zone && test(p));
		const armor = ARMOR_SLOTS.every((slot) => good.some((p) => p.item.slot === slot));
		const hands = good.filter((p) => !ARMOR_SLOTS.some((s) => s === p.item.slot));
		return (
			armor &&
			hands.some(({ item: a }) =>
				hands.some(
					({ item: b }) =>
						a !== b && !(a.slot === b.slot && (a.slot === 'main-hand' || a.slot === 'off-hand'))
				)
			)
		);
	}

	item(key: string): GearItem {
		const item = this.byKey.get(key);
		if (!item) throw new Error(`unknown gear item ${key}`);
		return item;
	}

	/** Share of an enemy's gear still under `target` refine (unfound counts). */
	need(zoneId: string, enemyId: string, target: number): number {
		const pool = this.pools.get(`${zoneId}/${enemyId}`);
		if (!pool) return 0;
		return pool.filter((item) => (this.owned(item)?.level ?? 0) < target).length / pool.length;
	}
}
