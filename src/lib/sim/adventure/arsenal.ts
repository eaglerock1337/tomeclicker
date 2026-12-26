/**
 * The sim player's inventory over time (0024): drops, first-kill pickups,
 * refining, mastery, jewelry and which pieces are worn. Every item rule is the
 * game's own (adventure/gear.ts, jewelry.ts, loot.ts); the policies live here.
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
	masteryCost,
	masteryFromExp,
	masteryGain,
	trainMastery,
	type EquippedGear,
	type ItemRecord
} from '#lib/adventure/gear.ts';
import { jewelryLevel, jewelryTotals, type EconomyBonuses } from '#lib/adventure/jewelry.ts';
import { rollRunLoot } from '#lib/adventure/loot.ts';
import { bonusType, slotBonus, slotTotals, type SlotTotals } from '#lib/adventure/slot-bonus.ts';
import { ROAMING_BOSS_ID } from '#lib/adventure/areas.ts';
import { PHYSICAL_STATS, type Enemy } from '#lib/adventure/rewards.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { EquipmentSlot, GearItem } from '#lib/config/gear.ts';
import { ARMOR_SLOTS } from '#lib/config/zones.ts';
import {
	ECONOMY_STATS,
	JEWELRY_SLOTS,
	isJewelry,
	type JewelryItem,
	type JewelrySlot
} from '#lib/config/jewelry.ts';
import type { GearProgressionConfig, SimGear } from '#lib/sim/adventure/gear-config.ts';
import type { Rng } from '#lib/utils/rng.ts';

const HAND_SLOTS = ['main-hand', 'off-hand'] as const;

export const itemKey = (item: GearItem): string => `${item.zone}/${item.id}`;
const enemyOf = (item: GearItem): string => `${item.zone}/${item.enemyId}`;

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
	/** Boss key to the piece its first kill gives */
	private readonly pickups = new Map<string, JewelryItem>();
	/** Item keys and jewelry ids owned but not found again since the retreat (0024 §2) */
	private readonly locked = new Set<string>();
	/** Item key to its best-ever mastery EXP */
	private readonly best = new Map<string, number>();
	/** Enemies whose first kill of the run has already brought an item back */
	private readonly returned = new Set<string>();
	private firstKillsReturn = false;
	private readonly byKey: Map<string, GearItem>;
	private loadout: Loadout;
	/** Moves whenever anything a combat block or the loadout depends on does */
	version = 0;

	constructor(
		readonly gear: SimGear,
		readonly rules: GearProgressionConfig,
		private readonly adventure: AdventureConfig,
		/** Picks which of an enemy's items its pickup is */
		private readonly rng: Rng,
		/** Mastery EXP multiplier while below the best-ever mastery (0024 §2) */
		private readonly catchUp = 1
	) {
		this.byKey = new Map(gear.config.items.map((item) => [itemKey(item), item]));
		for (const item of gear.config.items) {
			const pool = this.pools.get(enemyOf(item)) ?? [];
			pool.push(item);
			this.pools.set(enemyOf(item), pool);
		}
		for (const item of rules.jewelry.items.filter((item) => item.firstKill)) {
			const boss = item.source === 'roaming-boss' ? ROAMING_BOSS_ID : 'boss';
			this.pickups.set(`${item.zone}/${boss}`, item);
		}
		this.loadout = this.emptyLoadout();
	}

	private emptyLoadout(): Loadout {
		const empty = (slot: JewelrySlot) =>
			Array.from<JewelryItem | undefined>({ length: this.rules.jewelry.slots[slot] });
		return {
			hands: {},
			armor: {},
			jewelry: { amulet: empty('amulet'), ring: empty('ring'), charm: empty('charm') }
		};
	}

	/**
	 * A retreat (0024 §2): refine is kept, half the mastery levels are, and every
	 * piece is locked until it drops again. Pickups stay claimed.
	 * @param firstKillsReturn - each enemy's first kill of the run unlocks one of its items
	 */
	retreat(masteryKept: number, firstKillsReturn = false): void {
		for (const [key, record] of this.items) {
			const rules = this.rulesFor(this.item(key));
			this.best.set(key, Math.max(this.best.get(key) ?? 0, record.itemExp));
			const { level } = masteryFromExp(record.itemExp, rules);
			const kept = Math.max(1, Math.floor(level * masteryKept));
			let itemExp = 0;
			for (let at = rules.mastery.startLevel; at < kept; at = at < 1 ? 1 : at + 1) {
				itemExp += masteryCost(at, rules);
			}
			// The floor of 1 never lifts a piece above what it had earned
			record.itemExp = Math.min(record.itemExp, itemExp);
			this.locked.add(key);
		}
		for (const id of this.jewelry.keys()) this.locked.add(id);
		this.returned.clear();
		this.firstKillsReturn = firstKillsReturn;
		this.loadout = this.emptyLoadout();
		this.version++;
	}

	private rulesFor(item: GearItem) {
		return this.gear.byZone.get(item.zone)!;
	}

	/** An owned item as it counts now, or undefined. */
	owned(item: GearItem) {
		const key = itemKey(item);
		const record = this.locked.has(key) ? undefined : this.items.get(key);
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
		this.locked.delete(key);
		const record = addItemCopy(this.items.get(key), rules);
		const { level, held } = itemProgress(record, rules);
		this.items.set(key, { ...record, level: level + held });
		this.version++;
	}

	private addJewelry(item: JewelryItem): void {
		this.locked.delete(item.id);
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
		// Drops follow what was worn on the way out
		const { dropChance } = this.economy();
		for (const enemy of kills) this.train(enemy);
		if (run.won) {
			const sources = kills.map(({ id }) => ({
				id,
				gear: this.pools.get(`${zoneId}/${id}`) ?? []
			}));
			const { config } = this.gear;
			const { jewelry } = this.rules;
			for (const item of rollRunLoot(seed, sources, true, dropChance, zoneId, config, jewelry)) {
				if (isJewelry(item)) this.addJewelry(item);
				else this.addCopy(item);
			}
		}
		for (const { id } of kills) {
			const key = `${zoneId}/${id}`;
			const piece = this.pickups.get(key);
			if (piece && !this.claimed.has(key)) {
				this.claimed.add(key);
				this.addJewelry(piece);
			}
			const pool = this.pools.get(key);
			if (this.firstKillsReturn && pool && !this.returned.has(key)) {
				this.returned.add(key);
				const back = pool.find((item) => this.locked.has(itemKey(item)));
				if (back) this.addCopy(back);
			}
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
			// Faster until it is back at its best-ever mastery (0024 §2)
			const catchUp = record.itemExp < (this.best.get(key) ?? 0) ? this.catchUp : 1;
			const gain = masteryGain(base, before.level, rules) * multiplier * catchUp;
			record.itemExp = trainMastery(record.itemExp, gain, before.level, rules);
			if (itemProgress(record, rules).mastery !== before.mastery) this.version++;
		}
	}

	/** The item levels found of each type, pieces locked by a retreat included (0024 §4). */
	private slotTotals(): SlotTotals {
		return slotTotals([
			...[...this.items].map(([key, record]) => {
				const item = this.item(key);
				return { item, level: itemProgress(record, this.rulesFor(item)).level };
			}),
			...this.rules.jewelry.items.flatMap((item) => {
				const drops = this.jewelry.get(item.id);
				return drops ? [{ item, level: jewelryLevel(drops, this.rules.jewelry) }] : [];
			})
		]);
	}

	/** The worn gear with its slots, refines, mastery and slot bonuses. */
	worn(loadout: Loadout = this.loadout): EquippedGear[] {
		const totals = this.slotTotals();
		return [...Object.entries(loadout.hands), ...Object.entries(loadout.armor)].map(
			([key, item]) => {
				const slot = key as EquipmentSlot;
				const { level, mastery } = this.owned(item)!;
				const bonus = slotBonus(totals[bonusType(item)] ?? 0, this.rulesFor(item));
				return { item, level, mastery, slot, slotBonus: bonus };
			}
		);
	}

	wornJewelry(loadout: Loadout = this.loadout) {
		const totals = this.slotTotals();
		return JEWELRY_SLOTS.flatMap((slot) => {
			const bonus = slotBonus(totals[slot] ?? 0, this.rules.jewelry);
			return loadout.jewelry[slot].flatMap((item) =>
				item
					? [
							{
								item,
								level: jewelryLevel(this.jewelry.get(item.id)!, this.rules.jewelry),
								slotBonus: bonus
							}
						]
					: []
			);
		});
	}

	private jewelryTotals(loadout: Loadout = this.loadout) {
		return jewelryTotals(this.wornJewelry(loadout), this.rules.jewelry);
	}

	economy(): EconomyBonuses {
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
		const owned = this.gear.config.items.filter((item) => this.owned(item));
		const jewelry = this.rules.jewelry.items.filter(
			({ id }) => this.jewelry.has(id) && !this.locked.has(id)
		);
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
