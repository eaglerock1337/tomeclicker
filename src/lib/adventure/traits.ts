/**
 * Enemy combat traits under the 0023 rules (design 0023 "Enemies"): an enemy
 * fights with the weapon kind, shield or offhand weapon its hand drop implies,
 * unless zones.yaml overrides it. Pure: the same builder serves the live run,
 * the win chance, the bestiary and the sims.
 */

import type { Combatant, Offhand, WeaponOffhand } from '#lib/adventure/combat.ts';
import type { AdventureConfig } from '#lib/config/config-loader.ts';
import type { GearItem } from '#lib/config/gear.ts';
import type { EnemyTraits, StatBlock } from '#lib/config/zones.ts';

/** The rules with the weapon kinds' former damage, for runs from before KIND_RULES. */
export function preKindRules(adventure: AdventureConfig): AdventureConfig {
	const { weaponKinds: kinds } = adventure.combat;
	const former = (kind: typeof kinds.heavy) => ({
		...kind,
		damage: kind.retiredDamage ?? kind.damage
	});
	const weaponKinds = {
		heavy: former(kinds.heavy),
		normal: former(kinds.normal),
		light: former(kinds.light)
	};
	return { ...adventure, combat: { ...adventure.combat, weaponKinds } };
}

/** What an enemy's traits change on its stat block. */
export interface EnemyCombatTraits {
	/** Attack with the kind's damage multiplier applied (speed is authored: no kind changes it) */
	attack: number;
	damageRange: number;
	offhand?: Offhand;
}

/**
 * The traits of an enemy with this stat block and hand drop (none for a boss or
 * an enemy with no gear entry, which fights with the default kind), after the
 * zones.yaml override.
 * - A main-hand or either-hand weapon gives its kind's range and damage.
 * - A shield gives the shield bands.
 * - An off-hand weapon gives parry and follow-ups at the item's base chance.
 * - An either-hand weapon gives follow-ups only (parry chance 0).
 * - With no gear entry, a hand drop that zones.yaml labels a shield gives the
 *   shield bands (a weapon label gives nothing: its kind isn't known).
 * A follow-up hits for followUpStrengthShare of the enemy's attack: no item term.
 */
export function enemyCombatTraits(
	stats: StatBlock,
	drop: GearItem | undefined,
	override: EnemyTraits | undefined,
	adventure: AdventureConfig,
	labelled?: 'weapon' | 'shield'
): EnemyCombatTraits {
	const { weaponKinds, defaultKind, offhand: bands } = adventure.combat;
	const kind = weaponKinds[override?.kind ?? drop?.kind ?? defaultKind];
	const attack = stats.attack * kind.damage;
	const weapon = (followUpBase: number | undefined, parryChance: number): WeaponOffhand => {
		if (followUpBase === undefined) throw new RangeError('an offhand weapon needs a followUpBase');
		return {
			type: 'weapon',
			followUpBase,
			followUpAttack: bands.weapon.followUpStrengthShare * attack,
			parryChance,
			parryShare: bands.weapon.parryShare
		};
	};

	let offhand: Offhand | undefined;
	if (drop?.slot === 'off-hand') {
		offhand =
			drop.followUpBase === undefined
				? { type: 'shield', ...bands.shield }
				: weapon(drop.followUpBase, bands.weapon.parryChance);
	} else if (drop?.slot === 'either-hand') {
		offhand = weapon(drop.followUpBase, 0);
	} else if (!drop && labelled === 'shield') {
		// No gear entry yet (zone 2): the zone's own hand label says it drops a shield
		offhand = { type: 'shield', ...bands.shield };
	}

	const o = override?.offhand;
	if (o?.type === 'none') {
		offhand = undefined;
	} else if (o?.type === 'shield') {
		const base =
			offhand?.type === 'shield' ? offhand : { type: 'shield' as const, ...bands.shield };
		offhand = {
			...base,
			deflectChance: o.deflectChance ?? base.deflectChance,
			blockChance: o.blockChance ?? base.blockChance,
			blockShare: o.blockShare ?? base.blockShare
		};
	} else if (o?.type === 'weapon') {
		const base =
			offhand?.type === 'weapon' ? offhand : weapon(o.followUpBase, bands.weapon.parryChance);
		offhand = {
			...base,
			followUpBase: o.followUpBase ?? base.followUpBase,
			parryChance: o.parryChance ?? base.parryChance,
			parryShare: o.parryShare ?? base.parryShare
		};
		if (o.followUps === false) offhand.followUps = false;
	}
	return { attack, damageRange: kind.range, ...(offhand && { offhand }) };
}

/** The enemy as a combatant under the 0023 rules: its stat block with its traits. */
export function enemyCombatant(
	stats: StatBlock,
	drop: GearItem | undefined,
	override: EnemyTraits | undefined,
	adventure: AdventureConfig,
	labelled?: 'weapon' | 'shield'
): Combatant {
	const traits = enemyCombatTraits(stats, drop, override, adventure, labelled);
	return { ...stats, ...traits };
}
