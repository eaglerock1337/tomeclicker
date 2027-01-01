import {
	combatantFromStats,
	type Combatant,
	type PhysicalStats,
	type Regen
} from '#lib/adventure/combat.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import {
	gearRulesFor,
	type EquipmentSlot,
	type GearConfig,
	type GearItem
} from '#lib/config/gear.ts';
import { ARMOR_SLOTS } from '#lib/config/zones.ts';

export interface EquippedGear {
	item: GearItem;
	/** Item level: the refine, +1 to maxLevel (0024 §1) */
	level: number;
	/** Item mastery, startLevel to maxLevel. Refine caps what it pays. Default: a new item's */
	mastery?: number;
	/**
	 * The slot the piece is worn in. The adventure manager always sets it (its
	 * loadout is the truth, 0023). Without it a hand piece takes the slot
	 * fitGear gives it.
	 */
	slot?: EquipmentSlot;
	/** What its slot adds to its main stats (slot-bonus.ts), 0.15 for +15%. Default: none */
	slotBonus?: number;
}

export interface GearBonuses {
	flat: Combatant;
	percent: Combatant;
	/** From worn jewelry (0027 §2) */
	regen?: Regen;
	/** Base chance to dodge, from worn jewelry (0030). Gear's adds to it in `buildPlayerCombatant` */
	dodge?: number;
}

const combatStats = ['maxHp', 'attack', 'defense', 'speed'] as const;

/** Main-stat multiplier at a refine level: linear, x1 at +1 to statScaleAtMax at +maxLevel (0024 §4). */
export function levelScale(
	level: number,
	config: Pick<GearConfig, 'maxLevel' | 'statScaleAtMax'>
): number {
	return 1 + ((config.statScaleAtMax - 1) * (level - 1)) / (config.maxLevel - 1);
}

/** Share of its full special an item pays: its mastery, capped by its refine (0024 §1). */
export function specialShare(level: number, mastery: number, config: GearConfig): number {
	return Math.min(mastery, level) / config.maxLevel;
}

/**
 * The five-piece bonus to every combat stat, from the lowest refine of the worn set.
 * All five have to come from one zone; other worn pieces are ignored.
 */
export function armorSetBonus(
	worn: readonly Pick<EquippedGear, 'item' | 'level'>[],
	config: GearConfig
): number {
	const armor = worn.filter(({ item }) => ARMOR_SLOTS.some((slot) => slot === item.slot));
	const [first] = armor;
	if (armor.length < ARMOR_SLOTS.length || armor.some(({ item }) => item.zone !== first.item.zone))
		return 0;
	const { armorSetPercentPerStat } = gearRulesFor(config, first.item.zone);
	return (armorSetPercentPerStat * Math.min(...armor.map(({ level }) => level))) / config.maxLevel;
}

/** The mastery after `level`: a new item fills to 1 first, wherever it starts. */
function nextMastery(level: number): number {
	return level < 1 ? 1 : level + 1;
}

/**
 * Mastery EXP from mastery `level` to the next. The first full step's price is
 * shared between reaching 1 and reaching 2, so both come quickly and every later
 * level costs the same total EXP (0024 §1).
 */
export function masteryCost(level: number, { mastery }: GearConfig): number {
	const { tierExp, costGrowth, firstLevelShare } = mastery;
	const cost = tierExp * (1 + costGrowth * Math.max(1, level));
	if (level < 1) return cost * firstLevelShare;
	return level === 1 ? cost * (1 - firstLevelShare) : cost;
}

/**
 * Mastery level banked EXP is worth, startLevel to maxLevel, with the EXP into that
 * level. Ignores refine. A save from before 2.11 can hold EXP past the
 * cap; it counts as soon as a refine makes room (0024 §4).
 */
export function masteryFromExp(exp: number, config: GearConfig): { level: number; into: number } {
	let level = config.mastery.startLevel;
	// Sums up in trainMastery's order: subtracting instead rounds differently, and would
	// leave an item that stopped exactly at its cap one level short for good
	let spent = 0;
	while (level < config.maxLevel) {
		const next = spent + masteryCost(level, config);
		if (exp < next) break;
		spent = next;
		level = nextMastery(level);
	}
	return { level, into: exp - spent };
}

/** What the player has of one item: copies found ever, the refine and the banked mastery EXP. */
export interface ItemRecord {
	drops: number;
	level: number;
	itemExp: number;
}

/**
 * One more copy of an item: the first is the item at +1, later ones are held to
 * refine, and a copy past +maxLevel pays mastery EXP at once (0024 §1).
 */
export function addItemCopy<T extends ItemRecord>(saved: T | undefined, config: GearConfig): T {
	const drops = (saved?.drops ?? 0) + 1;
	const { maxLevel, mastery } = config;
	const surplus = drops > maxLevel ? mastery.surplusCopyShare * mastery.tierExp : 0;
	// The spread keeps whatever else the caller's record carries (a save's unknown fields)
	return {
		...saved,
		drops,
		level: Math.max(1, saved?.level ?? 0),
		itemExp: (saved?.itemExp ?? 0) + surplus
	} as T;
}

/**
 * A record read under the rules: the refine in range, the duplicates waiting,
 * the mastery the refine lets it pay and the EXP past that.
 */
export function itemProgress(saved: ItemRecord, config: GearConfig) {
	const level = Math.min(config.maxLevel, Math.max(1, saved.level));
	const earned = masteryFromExp(saved.itemExp, config);
	const mastery = Math.min(level, earned.level);
	// Levels earned past the cap go back into the bank
	let masteryInto = earned.into;
	for (let at = mastery; at < earned.level; at = nextMastery(at)) {
		masteryInto += masteryCost(at, config);
	}
	return {
		level,
		held: Math.max(0, Math.min(saved.drops, config.maxLevel) - level),
		mastery,
		masteryInto
	};
}

/** Mastery EXP one kill gives a worn item: its base stat EXP, a little more per refine (0024 §4). */
export function masteryGain(baseStatExp: number, level: number, config: GearConfig): number {
	return baseStatExp * (1 + config.mastery.expPerRefine * (level - 1));
}

/** Mastery EXP it takes to reach mastery `level` from a new item. */
function masteryExpFor(level: number, config: GearConfig): number {
	let exp = 0;
	for (let at = config.mastery.startLevel; at < level; at = nextMastery(at)) {
		exp += masteryCost(at, config);
	}
	return exp;
}

/**
 * Mastery EXP a retreat leaves (0024 §2): that of the kept share of the levels
 * the banked EXP is worth, at least level 1, and never more than there was.
 */
export function retreatMastery(itemExp: number, config: GearConfig): number {
	const { level } = masteryFromExp(itemExp, config);
	const kept = Math.max(1, Math.floor(level * config.mastery.retreatKept));
	return Math.min(itemExp, masteryExpFor(kept, config));
}

/** `gain` is worth `catchUp` times as much up to the best-ever EXP, and itself past it (0024 §2). */
export function catchUpGain(itemExp: number, gain: number, best: number, catchUp: number): number {
	const room = best - itemExp;
	if (room <= 0) return gain;
	return gain * catchUp <= room ? gain * catchUp : room + gain - room / catchUp;
}

/**
 * Mastery EXP after training by `gain`: it stops at what the refine lets the item
 * pay, so an item earns nothing more until it levels up (operator, 2026-12-25).
 * EXP already past that point, banked under the old rule, is kept.
 */
export function trainMastery(
	itemExp: number,
	gain: number,
	level: number,
	config: GearConfig
): number {
	const cap = masteryExpFor(level, config);
	return Math.max(itemExp, Math.min(itemExp + gain, cap));
}

function emptyBonuses(): Combatant {
	return { maxHp: 0, attack: 0, defense: 0, speed: 0 };
}

/** Fit fixed slots first so a flexible weapon cannot block another item. */
export function fitGear<T extends { slot: GearItem['slot'] }>(
	items: readonly T[]
): Partial<Record<EquipmentSlot, T>> | undefined {
	const equipped: Partial<Record<EquipmentSlot, T>> = {};
	const flexible: T[] = [];
	for (const item of items) {
		if (item.slot === 'either-hand') {
			flexible.push(item);
		} else {
			if (equipped[item.slot]) return undefined;
			equipped[item.slot] = item;
		}
	}
	for (const item of flexible) {
		if (!equipped['main-hand']) equipped['main-hand'] = item;
		else if (!equipped['off-hand']) equipped['off-hand'] = item;
		else return undefined;
	}
	return equipped;
}

const HAND_SLOTS: readonly GearItem['slot'][] = ['main-hand', 'off-hand', 'either-hand'];

/** The pieces in the main hand and the off hand, by where they are worn (0023). */
export function handsOf(loadout: readonly EquippedGear[]): {
	main?: EquippedGear;
	off?: EquippedGear;
} {
	const hands = loadout.filter(({ item }) => HAND_SLOTS.includes(item.slot));
	const fitted = fitGear(hands.map(({ item }) => item)) ?? {};
	const placed: { main?: EquippedGear; off?: EquippedGear } = {};
	for (const entry of hands) {
		const slot =
			entry.slot ??
			(fitted['main-hand'] === entry.item
				? 'main-hand'
				: fitted['off-hand'] === entry.item
					? 'off-hand'
					: undefined);
		if (slot === 'main-hand') placed.main = entry;
		else if (slot === 'off-hand') placed.off = entry;
	}
	return placed;
}

/** An off-hand weapon: its attack feeds follow-ups only, not the wearer's main hits (0023). */
function isOffhandWeapon(entry: EquippedGear, off: EquippedGear | undefined): boolean {
	return entry === off && entry.item.followUpBase !== undefined;
}

export function gearBonuses(loadout: readonly EquippedGear[], config: GearConfig): GearBonuses {
	if (
		new Set(loadout.map(({ item }) => `${item.zone}/${item.id}`)).size !== loadout.length ||
		!fitGear(loadout.map(({ item }) => item))
	) {
		throw new RangeError('gear loadout has duplicate pieces or occupied slots');
	}
	const flat = emptyBonuses();
	const percent = emptyBonuses();
	const { off } = handsOf(loadout);
	for (const entry of loadout) {
		const { item, level, mastery = config.mastery.startLevel } = entry;
		if (!Number.isInteger(level) || level < 1 || level > config.maxLevel) {
			throw new RangeError(`invalid gear level ${level} for ${item.id}`);
		}
		// Main stats only: neither the special nor the set bonus takes the slot's bonus
		const scale = levelScale(level, config) * (1 + (entry.slotBonus ?? 0));
		const share = specialShare(level, mastery, config);
		for (const stat of combatStats) {
			// An off-hand weapon's base attack is not the wearer's own (0023): it goes to
			// the follow-up. Its special and percent bonuses still apply
			const base = stat === 'attack' && isOffhandWeapon(entry, off) ? 0 : (item.base[stat] ?? 0);
			flat[stat] += scale * base + share * (item.special.flat?.[stat] ?? 0);
			percent[stat] += share * (item.special.percent?.[stat] ?? 0);
		}
	}
	const set = armorSetBonus(loadout, config);
	for (const stat of combatStats) percent[stat] += set;
	return { flat, percent };
}

/** The points worn specials add to a chance. Any piece can carry one, not only the off hand. */
function chanceBonus(
	loadout: readonly EquippedGear[],
	stat: 'blockChance' | 'followUpChance' | 'dodgeChance',
	config: GearConfig
): number {
	return loadout.reduce(
		(sum, { item, level, mastery = config.mastery.startLevel }) =>
			sum + specialShare(level, mastery, config) * (item.special[stat] ?? 0),
		0
	);
}

export function applyGear(player: Combatant, bonuses: GearBonuses): Combatant {
	const result = { ...player };
	for (const stat of combatStats) {
		result[stat] = (player[stat] + bonuses.flat[stat]) * (1 + bonuses.percent[stat]);
	}
	return result;
}

/**
 * A player with no gear under the 0023 rules: the default kind's speed,
 * attack and range. What an estimate from stats alone fights with.
 */
export function unarmedCombatant(stats: PhysicalStats, adventure: AdventureConfig): Combatant {
	const kind = adventure.combat.weaponKinds[adventure.combat.defaultKind];
	const player = combatantFromStats(stats, adventure.combat);
	return {
		...player,
		speed: player.speed * kind.speed,
		attack: player.attack * kind.damage,
		damageRange: kind.range
	};
}

/** Another source of healing: the chances add up, and every source heals the same share (0034 §5). */
export function addRegen(player: Combatant, { chance, share }: Regen): void {
	player.regen = { share, chance: (player.regen?.chance ?? 0) + chance };
}

/**
 * The player's combat block under the 0023 rules, from stats and the worn
 * pieces (with their real slots): kind of the main hand (default kind when
 * empty) sets speed, attack and damage range, and a light one is faster still with
 * a weapon in the off hand; the off hand gives a shield's
 * bands, or an offhand weapon's parry and follow-ups.
 *
 * Follow-up attack = (followUpStrengthShare x Strength attack + the item's
 * level-scaled attack with the slot bonus, halved by offhandShare for an
 * either-hand item)
 * x (1 + percent attack bonuses) x the main kind's damage multiplier. Flat
 * attack from other pieces and the main hand's own attack are not in it: stats
 * and the item only. The main kind's multiplier applies as it does to a main hit.
 *
 * `extra` is more of the gear source (the sim's jewelry): it adds to the gear's
 * own bonuses, flat with flat and percent with percent (0006 §19).
 */
export function buildPlayerCombatant(
	stats: PhysicalStats,
	loadout: readonly EquippedGear[],
	gear: GearConfig,
	adventure: AdventureConfig,
	extra?: GearBonuses
): Combatant {
	const combat = adventure.combat;
	const unarmed = combatantFromStats(stats, combat);
	const bonuses = gearBonuses(loadout, gear);
	if (extra) {
		for (const stat of combatStats) {
			bonuses.flat[stat] += extra.flat[stat];
			bonuses.percent[stat] += extra.percent[stat];
		}
	}
	const player = applyGear(unarmed, bonuses);
	if (extra?.regen) player.regen = extra.regen;
	const dodge = (extra?.dodge ?? 0) + chanceBonus(loadout, 'dodgeChance', gear);
	if (dodge) player.dodge = dodge;
	const { main, off } = handsOf(loadout);
	const kind = combat.weaponKinds[main?.item.kind ?? combat.defaultKind];
	const paired = off?.item.followUpBase !== undefined;
	player.speed *= paired ? (kind.pairedSpeed ?? kind.speed) : kind.speed;
	player.attack *= kind.damage;
	player.damageRange = kind.range;
	const elemental = main?.item.special.elemental;
	if (main && elemental) {
		// Trained like any special: a new weapon's chance is 0, and then nothing rolls
		const share = specialShare(main.level, main.mastery ?? gear.mastery.startLevel, gear);
		if (share > 0) player.elemental = { ...elemental, chance: share * elemental.chance };
	}
	if (!off) return player;
	if (off.item.followUpBase === undefined) {
		const { shield } = combat.offhand;
		player.offhand = {
			type: 'shield',
			...shield,
			blockChance: shield.blockChance + chanceBonus(loadout, 'blockChance', gear)
		};
		return player;
	}
	const { parryChance, parryShare, followUpStrengthShare } = combat.offhand.weapon;
	const itemAttack =
		levelScale(off.level, gear) *
		(1 + (off.slotBonus ?? 0)) *
		(off.item.base.attack ?? 0) *
		(off.item.slot === 'either-hand' ? gear.offhandShare : 1);
	player.offhand = {
		type: 'weapon',
		followUpBase: off.item.followUpBase + chanceBonus(loadout, 'followUpChance', gear),
		followUpAttack:
			(followUpStrengthShare * unarmed.attack + itemAttack) *
			(1 + bonuses.percent.attack) *
			kind.damage,
		parryChance,
		parryShare
	};
	return player;
}

/**
 * The block with its four stats times `factor` (knowledge, 0012 §30). An offhand
 * weapon's follow-up is an attack of its own, so it scales with them.
 */
export function scaleCombatant(player: Combatant, factor: number): Combatant {
	const { offhand } = player;
	return {
		...player,
		maxHp: player.maxHp * factor,
		attack: player.attack * factor,
		defense: player.defense * factor,
		speed: player.speed * factor,
		...(offhand?.type === 'weapon' && {
			offhand: { ...offhand, followUpAttack: offhand.followUpAttack * factor }
		})
	};
}
