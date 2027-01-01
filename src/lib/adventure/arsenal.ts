/**
 * What the player owns and wears (design 0024): copies, levels and mastery,
 * jewelry, the loadout and what it all adds up to. The adventure manager holds
 * the saved state and the run; this works on the state's item fields.
 */

import { ARMOR_SLOTS, type ZonesConfig } from '#lib/config/zones.ts';
import {
	gearRulesFor,
	type EquipmentSlot,
	type GearConfig,
	type GearItem
} from '#lib/config/gear.ts';
import {
	JEWELRY_SLOTS,
	WORN_JEWELRY_SLOTS,
	fitsJewelrySlot,
	isCharm,
	isJewelry,
	loadJewelry,
	type JewelryConfig,
	type JewelryItem,
	type WornJewelrySlot
} from '#lib/config/jewelry.ts';
import { ROAMING_BOSS_ID, enemyKey } from '#lib/adventure/areas.ts';
import {
	addItemCopy,
	catchUpGain,
	gearBonuses,
	itemProgress,
	masteryGain,
	retreatMastery,
	trainMastery,
	type EquippedGear,
	type GearBonuses
} from '#lib/adventure/gear.ts';
import { jewelryLevel, jewelryTotals } from '#lib/adventure/jewelry.ts';
import {
	bonusType,
	slotBonus,
	slotTotals,
	type BonusType,
	type SlotTotals
} from '#lib/adventure/slot-bonus.ts';
import type { Rng } from '#lib/utils/rng.ts';
/** One item the player has found (2.4, 0017). */
export interface SavedItem {
	/** Copies found, ever. Those past `level` are held duplicates, up to maxLevel (0024 §1) */
	drops: number;
	/** Item level: the refine, +1 to maxLevel */
	level: number;
	/** Mastery EXP. Before 2.11 it could pass what the refine lets it pay */
	itemExp: number;
	/** Found on a run and not looked at yet (2.11). Absent: seen */
	unseen?: boolean;
	/** Owned, but not found again this run (2.13, 0024 §2). Absent: not locked */
	locked?: boolean;
	/** Best-ever mastery EXP (2.13, 0024 §2). Absent: itemExp is the best */
	bestMasteryExp?: number;
	/** Fields a newer build wrote: kept and written back (unknown-value policy) */
	[field: string]: unknown;
}

const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = ['main-hand', 'off-hand', ...ARMOR_SLOTS];

export interface OwnedGear {
	key: string;
	item: GearItem;
	/** Item level: the refine, shown as +N */
	level: number;
	drops: number;
	/** Duplicates waiting to be refined */
	held: number;
	/** Item mastery as it counts now: what the EXP is worth, capped by the refine */
	mastery: number;
	/** Mastery EXP past `mastery`: progress to the next level, or left from before 2.11 at the cap */
	masteryInto: number;
	equippedSlot: EquipmentSlot | null;
	/** Where it can be worn */
	slots: EquipmentSlot[];
	/** Found on a run and not looked at yet: the green "new" cue */
	unseen: boolean;
	/** Not found again since the retreat: it can't be worn (0024 §2) */
	locked: boolean;
}

export interface OwnedJewelry {
	key: string;
	item: JewelryItem;
	/** Its drop count, up to maxLevel (0024 §5) */
	level: number;
	drops: number;
	/** Always null for a charm, which needs no slot */
	equippedSlot: WornJewelrySlot | null;
	/** Where it can be worn, of the slots open so far. None for a charm (0024 §6) */
	slots: WornJewelrySlot[];
	unseen: boolean;
	locked: boolean;
}

/** Anything the arsenal holds. `isJewelry(owned.item)` tells the two apart. */
export type OwnedItem = OwnedGear | OwnedJewelry;

export function isOwnedJewelry(owned: OwnedItem): owned is OwnedJewelry {
	return isJewelry(owned.item);
}

/** Copies are waiting to be spent on a level. Jewelry levels up by dropping, so never */
export function canLevelUpItem(item: OwnedItem): boolean {
	return !isOwnedJewelry(item) && item.held > 0;
}

/** Something to do with this item now: the green cue on its zone in the arsenal (0003) */
export function isItemReady(item: OwnedItem): boolean {
	return item.unseen || canLevelUpItem(item);
}

/** Every slot of the loadout. */
export type LoadoutSlot = EquipmentSlot | WornJewelrySlot;

const isJewelrySlot = (slot: LoadoutSlot): slot is WornJewelrySlot =>
	(WORN_JEWELRY_SLOTS as readonly string[]).includes(slot);

/** Pieces a zone has: 1 amulet, 2 rings, 2 charms (0024 §3) */
const JEWELRY_PER_ZONE = 5;

/** One zone's row in the arsenal (0024 §3). */
export interface ArsenalZone {
	id: string;
	number: number;
	/** "???" until the zone opens */
	name: string;
	/** Each item that exists in the zone, in catalog order; null until it is found */
	armor: (OwnedGear | null)[];
	hands: (OwnedGear | null)[];
	jewelry: (OwnedJewelry | null)[];
}

export function gearKey(item: GearItem): string {
	return `${item.zone}/${item.id}`;
}

/** Enemy key → the items it can drop. */
export function gearPools(gear: GearConfig): Map<string, GearItem[]> {
	const pools = new Map<string, GearItem[]>();
	for (const item of gear.items) {
		const key = enemyKey(item.zone, item.enemyId);
		pools.set(key, [...(pools.get(key) ?? []), item]);
	}
	return pools;
}

function fitsSlot(item: GearItem, slot: LoadoutSlot): boolean {
	return (
		item.slot === slot ||
		(item.slot === 'either-hand' && (slot === 'main-hand' || slot === 'off-hand'))
	);
}

/** The parts of the adventure save the arsenal reads and writes. */
export interface ArsenalState {
	items: Record<string, SavedItem>;
	loadout: Record<string, string>;
	gearPickupClaims: Record<string, boolean>;
	defeats: Record<string, number>;
	seenSlots: string[];
}

export class Arsenal {
	readonly jewelry: JewelryConfig;
	readonly gearByEnemy: ReadonlyMap<string, GearItem[]>;
	private readonly gearByKey: ReadonlyMap<string, GearItem>;
	private readonly jewelryByKey: ReadonlyMap<string, JewelryItem>;
	/** Boss key → the piece its first kill gives */
	private readonly jewelryPickups = new Map<string, JewelryItem>();

	constructor(
		private readonly world: ZonesConfig,
		private readonly gear: GearConfig,
		private readonly deps: {
			/** Read each time: a load replaces the whole state */
			getState(): ArsenalState;
			/** Read each time: the simulator swaps in a seeded one */
			getRng(): Rng;
		}
	) {
		this.gearByKey = new Map(gear.items.map((item) => [gearKey(item), item]));
		this.gearByEnemy = gearPools(gear);
		this.jewelry = loadJewelry(world);
		this.jewelryByKey = new Map(this.jewelry.items.map((item) => [item.id, item]));
		for (const item of this.jewelry.items.filter((item) => item.firstKill)) {
			const boss = item.source === 'roaming-boss' ? ROAMING_BOSS_ID : 'boss';
			this.jewelryPickups.set(enemyKey(item.zone, boss), item);
		}
	}

	private get state(): ArsenalState {
		return this.deps.getState();
	}

	/**
	 * Every owned item but a charm locks until it drops again, and is taken off;
	 * gear also loses part of its mastery (0024 §2, §6). Unknown items stay as they are.
	 */
	lockItems(): void {
		for (const item of this.gear.items) {
			const saved = this.state.items[gearKey(item)];
			if (!saved?.drops) continue;
			saved.locked = true;
			const best = Math.max(saved.bestMasteryExp ?? 0, saved.itemExp);
			saved.itemExp = retreatMastery(saved.itemExp, gearRulesFor(this.gear, item.zone));
			if (best > saved.itemExp) saved.bestMasteryExp = best;
		}
		for (const { id, slot } of this.jewelry.items) {
			const saved = this.state.items[id];
			if (!isCharm({ slot }) && saved?.drops) saved.locked = true;
		}
		for (const slot of [...EQUIPMENT_SLOTS, ...WORN_JEWELRY_SLOTS]) {
			delete this.state.loadout[slot];
		}
	}

	/** How many owned items haven't been found again since the last retreat */
	lockedCount(): number {
		return Object.values(this.state.items).filter((item) => item.locked).length;
	}

	canClaimBestiaryGear(key: string): boolean {
		return (
			(this.gearByEnemy.has(key) || this.jewelryPickups.has(key)) &&
			(this.state.defeats[key] ?? 0) > 0 &&
			!this.state.gearPickupClaims[key]
		);
	}

	getAvailableGearPickupCount(): number {
		let count = 0;
		for (const key of [...this.gearByEnemy.keys(), ...this.jewelryPickups.keys()]) {
			if (this.canClaimBestiaryGear(key)) count++;
		}
		return count;
	}

	claimBestiaryGear(enemy: string): OwnedItem | undefined {
		if (!this.canClaimBestiaryGear(enemy)) return;
		this.state.gearPickupClaims[enemy] = true;
		const piece = this.jewelryPickups.get(enemy);
		if (piece) {
			this.addJewelry(piece);
			return this.ownedJewelry(piece);
		}
		const pool = this.gearByEnemy.get(enemy)!;
		const item = pool[Math.floor(this.deps.getRng().next('drops') * pool.length)];
		const key = gearKey(item);
		this.addCopy(key);
		return this.ownedGear(key);
	}

	/**
	 * One more copy of an item: the first is the item at +1, later ones are held to
	 * refine. The first since a retreat unlocks it and refines it at once (0024 §2).
	 */
	private addCopy(key: string): void {
		const rules = gearRulesFor(this.gear, this.gearByKey.get(key)!.zone);
		const item = addItemCopy(this.state.items[key], rules);
		if (item.locked) {
			delete item.locked;
			item.level = Math.min(this.gear.maxLevel, item.level + 1);
		}
		this.state.items[key] = item;
	}

	/** One more drop of a piece: its level is the count. */
	private addJewelry({ id }: JewelryItem): void {
		const drops = (this.state.items[id]?.drops ?? 0) + 1;
		const level = jewelryLevel(drops, this.jewelry);
		const itemExp = this.state.items[id]?.itemExp ?? 0;
		// The spread keeps a newer build's fields
		this.state.items[id] = { ...this.state.items[id], drops, level, itemExp };
		delete this.state.items[id].locked;
	}

	/** Takes home what a run dropped; the names, for the journey log. */
	takeHome(loot: readonly (GearItem | JewelryItem)[]): string[] {
		for (const item of loot) {
			const key = isJewelry(item) ? item.id : gearKey(item);
			const isNew = !this.state.items[key]?.drops;
			if (isJewelry(item)) this.addJewelry(item);
			else this.addCopy(key);
			// A bestiary pickup shows its item on the spot; one found on a run needs a cue
			if (isNew) this.state.items[key].unseen = true;
		}
		return loot.map((item) => item.name);
	}

	/**
	 * Every equipped item earns the kill's full base stat EXP as mastery EXP
	 * (0024 §1, §4), before the stat EXP multipliers, so those never double it.
	 * Only the mastery EXP special raises it. An item at the cap its level sets
	 * earns nothing until it levels up.
	 */
	trainEquipped(baseStatExp: number): void {
		const exp = baseStatExp * (1 + this.wornJewelry().economy.masteryExp);
		for (const { key, item, level, equippedSlot } of this.getOwnedGear()) {
			if (!equippedSlot) continue;
			const saved = this.state.items[key];
			const gain = catchUpGain(
				saved.itemExp,
				masteryGain(exp, level, this.gear),
				saved.bestMasteryExp ?? 0,
				this.gear.mastery.catchUp
			);
			const rules = gearRulesFor(this.gear, item.zone);
			saved.itemExp = trainMastery(saved.itemExp, gain, level, rules);
		}
	}

	/** Refines an item with every duplicate held (0024 §1). False if there are none. */
	refineGear(key: string): boolean {
		const owned = this.ownedGear(key);
		if (!owned?.held) return false;
		this.state.items[key].level = owned.level + owned.held;
		return true;
	}

	private ownedGear(key: string): OwnedGear | undefined {
		const item = this.gearByKey.get(key);
		const saved = this.state.items[key];
		if (!item || !saved?.drops) return;
		// An older build can wear a locked item: it doesn't count here
		const locked = saved.locked === true;
		const equippedSlot = EQUIPMENT_SLOTS.find(
			(slot) => !locked && this.state.loadout[slot] === key && fitsSlot(item, slot)
		);
		return {
			key,
			item,
			drops: saved.drops,
			...itemProgress(saved, gearRulesFor(this.gear, item.zone)),
			equippedSlot: equippedSlot ?? null,
			slots: EQUIPMENT_SLOTS.filter((slot) => fitsSlot(item, slot)),
			unseen: saved.unseen === true,
			locked
		};
	}

	getOwnedGear(): OwnedGear[] {
		return this.gear.items.flatMap((item) => {
			const owned = this.ownedGear(gearKey(item));
			return owned ? [owned] : [];
		});
	}

	private ownedJewelry(item: JewelryItem): OwnedJewelry | undefined {
		const drops = this.state.items[item.id]?.drops;
		if (!drops) return;
		const locked = this.state.items[item.id].locked === true;
		const slots = WORN_JEWELRY_SLOTS.filter(
			(slot) => fitsJewelrySlot(item, slot) && this.isSlotOpen(slot)
		);
		return {
			key: item.id,
			item,
			drops,
			level: jewelryLevel(drops, this.jewelry),
			equippedSlot: slots.find((slot) => !locked && this.state.loadout[slot] === item.id) ?? null,
			slots,
			unseen: this.state.items[item.id].unseen === true,
			locked
		};
	}

	/** A slot some boss opens stays open from its first defeat on, through retreats */
	isSlotOpen(slot: WornJewelrySlot): boolean {
		const zone = this.jewelry.slotAfterBoss[slot];
		return !zone || (this.state.defeats[enemyKey(zone, 'boss')] ?? 0) > 0;
	}

	/** Slots opened during play and not looked at yet: the blue "new" cue (0024 §3) */
	getNewSlots(): WornJewelrySlot[] {
		return WORN_JEWELRY_SLOTS.filter(
			(slot) =>
				this.jewelry.slotAfterBoss[slot] &&
				this.isSlotOpen(slot) &&
				!this.state.seenSlots.includes(slot)
		);
	}

	/** The player tapped a new slot or wore something in it. False if it wasn't new. */
	markSlotSeen(slot: LoadoutSlot): boolean {
		if (!isJewelrySlot(slot) || !this.getNewSlots().includes(slot)) return false;
		this.state.seenSlots.push(slot);
		return true;
	}

	getOwnedJewelry(): OwnedJewelry[] {
		return this.jewelry.items.flatMap((item) => this.ownedJewelry(item) ?? []);
	}

	/** What the worn jewelry and every charm add up to, economy specials included. */
	wornJewelry() {
		const totals = this.slotTotals();
		return jewelryTotals(
			this.getOwnedJewelry()
				.filter((owned) => owned.equippedSlot || isCharm(owned.item))
				.map(({ item, level }) => ({
					item,
					level,
					slotBonus: slotBonus(totals[bonusType(item)] ?? 0, this.jewelry)
				})),
			this.jewelry
		);
	}

	/** The item levels found of each type and not in `loadout`, read straight from the saved items. */
	private slotTotals(loadout = this.state.loadout): SlotTotals {
		const { items } = this.state;
		const wornKeys = new Set(Object.values(loadout));
		return slotTotals([
			...this.gear.items.flatMap((item) => {
				const key = gearKey(item);
				const saved = items[key];
				if (!saved?.drops) return [];
				return [{ item, level: itemProgress(saved, this.gear).level, worn: wornKeys.has(key) }];
			}),
			...this.jewelry.items.flatMap((item) => {
				const drops = items[item.id]?.drops;
				if (!drops) return [];
				return [{ item, level: jewelryLevel(drops, this.jewelry), worn: wornKeys.has(item.id) }];
			})
		]);
	}

	/**
	 * What the slot bonus adds to one item: as worn, or as it would be once equipped
	 * where `equipGear` puts it by default, so the two compare.
	 */
	getItemSlotBonus(key: string): number {
		const item = this.gearByKey.get(key) ?? this.jewelryByKey.get(key);
		if (!item || isCharm(item)) return 0;
		const { loadout } = this.state;
		const worn = Object.values(loadout).includes(key);
		const totals = this.slotTotals(worn ? loadout : { ...loadout, [this.defaultSlot(item)]: key });
		return slotBonus(totals[bonusType(item)] ?? 0, isJewelry(item) ? this.jewelry : this.gear);
	}

	/** Where an item not worn goes when no slot is asked for: a free one that fits, or the first. */
	private defaultSlot(item: GearItem | JewelryItem): LoadoutSlot {
		const { loadout } = this.state;
		if (isJewelry(item)) {
			const slots = WORN_JEWELRY_SLOTS.filter(
				(slot) => fitsJewelrySlot(item, slot) && this.isSlotOpen(slot)
			);
			return slots.find((slot) => !loadout[slot]) ?? slots[0];
		}
		if (item.slot !== 'either-hand') return item.slot;
		return loadout['main-hand'] && !loadout['off-hand'] ? 'off-hand' : 'main-hand';
	}

	/**
	 * An item type's total and the bonus it gives the one worn (0024 §4).
	 * @param added - levels not yet there, for a preview
	 */
	getSlotBonus(type: BonusType, added = 0): { total: number; bonus: number } {
		const total = (this.slotTotals()[type] ?? 0) + added;
		const rules = (JEWELRY_SLOTS as readonly string[]).includes(type) ? this.jewelry : this.gear;
		return { total, bonus: slotBonus(total, rules) };
	}

	/** The player opened or equipped an item: its "new" cue goes. False if it had none. */
	markItemSeen(key: string): boolean {
		const saved = this.state.items[key];
		if (!saved?.unseen) return false;
		// Absent is the seen state, so seen items save exactly as before 2.11
		delete saved.unseen;
		return true;
	}

	/** Items for the arsenal's badge: found and not looked at, and with copies to level up with */
	getArsenalCues(): { unseen: number; levelUps: number; newSlots: number } {
		const items = [...this.getOwnedGear(), ...this.getOwnedJewelry()];
		return {
			unseen: items.filter((item) => item.unseen).length,
			levelUps: items.filter(canLevelUpItem).length,
			newSlots: this.getNewSlots().length
		};
	}

	/**
	 * Every item by zone, unfound ones as null so nothing leaks (0024 §3). A zone is left out
	 * until it opens, so nothing says more are coming (operator, 2026-12-27); one with
	 * something found stays, whatever is open.
	 */
	getArsenal(isZoneOpen: (zoneId: string) => boolean): ArsenalZone[] {
		const all = this.world.zones.map((zone, index) => {
			const cells = (kind: 'armor' | 'hand') =>
				Object.keys(zone.enemies).map(
					(enemyId) => this.ownedGear(`${zone.id}/${enemyId}/${kind}`) ?? null
				);
			return {
				id: zone.id,
				number: index + 1,
				name: zone.name,
				armor: cells('armor'),
				hands: cells('hand'),
				jewelry: this.jewelryRow(zone.id)
			};
		});
		return all.filter(
			(zone) => isZoneOpen(zone.id) || [...zone.armor, ...zone.hands, ...zone.jewelry].some(Boolean)
		);
	}

	/** A zone's five pieces. One this build has no numbers for yet is an unfound one. */
	private jewelryRow(zoneId: string): (OwnedJewelry | null)[] {
		const known = this.jewelry.items.filter((item) => item.zone === zoneId);
		return Array.from({ length: JEWELRY_PER_ZONE }, (_, i) =>
			known[i] ? (this.ownedJewelry(known[i]) ?? null) : null
		);
	}

	equipGear(key: string, slot?: LoadoutSlot): boolean {
		const piece = this.jewelryByKey.get(key);
		if (piece) {
			const worn = this.ownedJewelry(piece);
			if (!worn || worn.locked) return false;
			const { slots, equippedSlot } = worn;
			const target = slot ?? equippedSlot ?? this.defaultSlot(piece);
			if (!slots.some((s) => s === target)) return false;
			// One of each: moving a ring empties the slot it was in
			if (equippedSlot) delete this.state.loadout[equippedSlot];
			this.state.loadout[target] = key;
			this.markItemSeen(key);
			this.markSlotSeen(target);
			return true;
		}
		const owned = this.ownedGear(key);
		if (!owned || owned.locked) return false;
		const target = slot ?? owned.equippedSlot ?? this.defaultSlot(owned.item);
		if (!fitsSlot(owned.item, target)) return false;
		for (const other of EQUIPMENT_SLOTS) {
			if (other !== target && this.state.loadout[other] === key) delete this.state.loadout[other];
		}
		this.state.loadout[target] = key;
		this.markItemSeen(key);
		return true;
	}

	unequipGear(slot: LoadoutSlot): boolean {
		const key = this.state.loadout[slot];
		if (isJewelrySlot(slot)) {
			if (!this.jewelryByKey.has(key)) return false;
			delete this.state.loadout[slot];
			return true;
		}
		if (!this.ownedGear(key) || !EQUIPMENT_SLOTS.includes(slot)) return false;
		delete this.state.loadout[slot];
		return true;
	}

	/** The worn pieces with the slots the loadout puts them in (0023: not fitGear's order) */
	getEquipped(): EquippedGear[] {
		const totals = this.slotTotals();
		return this.getOwnedGear().flatMap(({ item, level, mastery, equippedSlot }) =>
			equippedSlot
				? [
						{
							item,
							level,
							mastery,
							slot: equippedSlot,
							slotBonus: slotBonus(totals[bonusType(item)] ?? 0, this.gear)
						}
					]
				: []
		);
	}

	/** What everything worn adds, jewelry included. */
	getGearBonuses(): GearBonuses {
		const { flat, percent } = gearBonuses(this.getEquipped(), this.gear);
		const { bonuses } = this.wornJewelry();
		for (const stat of ['maxHp', 'attack', 'defense', 'speed'] as const) {
			flat[stat] += bonuses.flat[stat];
			percent[stat] += bonuses.percent[stat];
		}
		return { flat, percent };
	}
}
