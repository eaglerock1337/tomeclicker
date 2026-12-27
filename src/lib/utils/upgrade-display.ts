/**
 * Pure display helpers for upgrade cards. No game state is read or changed here.
 */

import type { Upgrade } from '../managers/upgrade-manager';

export interface UpgradeDisplayInput {
	maxLevel: number;
	currentLevel: number;
	effectType: string;
	effectValue: number;
	effect?: string;
}

/** Trim trailing zeros: 2.50 -> "2.5", 3.00 -> "3". */
function num(value: number, digits = 2): string {
	return String(Number(value.toFixed(digits)));
}

/**
 * Total effect after `level` purchases. `discipline` compounds
 * (effectValue ^ level); every other type is additive (level * effectValue).
 */
export function getTotalEffectValue(
	upgrade: Pick<UpgradeDisplayInput, 'effectType' | 'effectValue'>,
	level: number
): number {
	if (upgrade.effectType === 'discipline' || upgrade.effectType === 'statGainMultiplier')
		return Math.pow(upgrade.effectValue, level);
	return upgrade.effectValue * level;
}

/** Short per-level effect line, e.g. "+5% click EXP". */
export function getPerLevelLabel(upgrade: UpgradeDisplayInput): string {
	const v = upgrade.effectValue;
	switch (upgrade.effectType) {
		case 'clickMultiplier':
			return `+${num(v)} EXP per click`;
		case 'clickMultiplierPercent':
			return `+${num(v * 100, 0)}% click EXP`;
		case 'clickCrit':
			return `+${num(v * 100, 1)}% crit chance`;
		case 'clickCritDamage':
			return `+${num(v * 100, 0)}% crit damage`;
		case 'researchMultiplierPercent':
			return `+${num(v * 100, 0)}% ruminate EXP`;
		case 'researchSpeed':
			return `-${num(v)}s per thought`;
		case 'researchCrit':
			return `+${num(v * 100, 1)}% ruminate crit`;
		case 'researchCritDamage':
			return `+${num(v * 100, 0)}% ruminate crit dmg`;
		case 'statGainPercent':
			return `+${num(v * 100, 0)}% stat EXP`;
		case 'studyingSpeed':
			return `-${num(v)}s per training`;
		case 'studyingCrit':
			return `+${num(v * 100, 1)}% training crit`;
		case 'studyingCritDamage':
			return `+${num(v * 100, 0)}% training crit dmg`;
		case 'studyingEfficiency':
			return `-${num(v * 100, 0)}% training cost`;
		case 'discipline':
			return `×${num(v)} EXP`;
		case 'statGainMultiplier':
			return `×${num(v)} stat EXP`;
		default:
			return upgrade.effect ?? '';
	}
}

/** Live total next to the per-level line, e.g. "×8 total". Null at level 0 or for unknown types. */
export function getTotalLabel(upgrade: UpgradeDisplayInput): string | null {
	// A one-level upgrade's total is its effect, so it would only repeat it (operator)
	if (upgrade.currentLevel <= 0 || upgrade.maxLevel === 1) return null;
	const total = getTotalEffectValue(upgrade, upgrade.currentLevel);
	switch (upgrade.effectType) {
		case 'clickMultiplier':
			return `+${num(total)} total`;
		case 'clickMultiplierPercent':
		case 'researchMultiplierPercent':
		case 'statGainPercent':
		case 'clickCritDamage':
		case 'researchCritDamage':
		case 'studyingCritDamage':
			return `+${num(total * 100, 0)}% total`;
		case 'clickCrit':
		case 'researchCrit':
		case 'studyingCrit':
			return `+${num(total * 100, 1)}% total`;
		case 'researchSpeed':
		case 'studyingSpeed':
			return `-${num(total)}s total`;
		case 'studyingEfficiency':
			return `-${num(total * 100, 0)}% total`;
		case 'discipline':
		case 'statGainMultiplier':
			return `×${num(total)} total`;
		default:
			return null;
	}
}

/** Level badge text. One-time upgrades (maxLevel 1) read "One-time" / "Owned". */
export function getLevelLabel(
	upgrade: Pick<UpgradeDisplayInput, 'maxLevel' | 'currentLevel'>
): string {
	if (upgrade.maxLevel === 1) return upgrade.currentLevel >= 1 ? 'owned' : 'one-time';
	return `lv ${upgrade.currentLevel}/${upgrade.maxLevel}`;
}

/**
 * True when a whole category should be left out: every upgrade unlocked in it is
 * maxed and the player hasn't asked to see owned ones. A later unlock (minLevel)
 * brings it back, since that upgrade can still be bought.
 */
export function isCategoryDone(
	upgrades: Array<Pick<UpgradeDisplayInput, 'maxLevel' | 'currentLevel'>>,
	showOwned: boolean
): boolean {
	return upgrades.length > 0 && upgrades.every((u) => isHiddenAsOwned(u, showOwned));
}

/**
 * True when the card should be left out of the list: the upgrade is owned
 * (one-time) or maxed (repeatable) and the player hasn't asked to see those.
 */
export function isHiddenAsOwned(
	upgrade: Pick<UpgradeDisplayInput, 'maxLevel' | 'currentLevel'>,
	showOwned: boolean
): boolean {
	return !showOwned && upgrade.currentLevel >= upgrade.maxLevel;
}

/**
 * What tapping a card body does. Normal mode always opens details; tap-to-buy
 * mode buys when affordable and is a no-op otherwise (the strip opens details).
 */
export function cardTapAction(
	tapToBuy: boolean,
	affordable: boolean,
	maxed: boolean
): 'buy' | 'details' | 'none' {
	if (!tapToBuy) return 'details';
	return affordable && !maxed ? 'buy' : 'none';
}

/**
 * Accordion state is stored as the categories the player collapsed, not the ones
 * expanded, so a category the player has never seen (Research appearing, Studying
 * unlocking) arrives expanded (operator, 2026-12-12).
 */
export function isCategoryExpanded(collapsed: ReadonlySet<string>, category: string): boolean {
	return !collapsed.has(category);
}

/** Returns a new set with `category` collapsed or expanded, the other way from now. */
export function toggleCollapsed(collapsed: ReadonlySet<string>, category: string): Set<string> {
	const next = new Set(collapsed);
	if (next.has(category)) next.delete(category);
	else next.add(category);
	return next;
}

/** Placeholder wording (operator owns the final text): the one place to change it. */
export const MAX_LEVEL_LABEL = 'max level';

export type LevelCardState = 'capped' | 'affordable' | 'unaffordable';

/** Level Up card state. At the cap it is never affordable, whatever the EXP. */
export function getLevelCardState(atCap: boolean, canLevelUp: boolean): LevelCardState {
	if (atCap) return 'capped';
	return canLevelUp ? 'affordable' : 'unaffordable';
}

/** The slice of an upgrade the next-level preview needs. */
export interface PreviewableUpgrade {
	id: string;
	name: string;
	category: string;
	minLevel?: number;
}

export interface PreviewCategory {
	category: string;
	level: number;
}

/**
 * The level whose unlocks to preview, or null: below `startLevel` there is no
 * preview, and at the cap there is no next level (design 0002, round 3).
 */
export function getPreviewLevel(level: number, cap: number, startLevel: number): number | null {
	if (level < startLevel || level >= cap) return null;
	return level + 1;
}

/** Whether `category` already has an upgrade the player can see at `level`. */
function isCategoryVisible(
	upgrades: readonly PreviewableUpgrade[],
	category: string,
	level: number
) {
	return upgrades.some((u) => u.category === category && (u.minLevel ?? 0) <= level);
}

/**
 * Normal upgrades the next level unlocks inside a category that is already
 * visible. Special upgrades are never previewed, and only the next level counts,
 * so the staggered unlocks still drip in.
 */
export function getPreviewUpgrades<T extends PreviewableUpgrade>(
	upgrades: readonly T[],
	level: number,
	cap: number,
	startLevel: number
): T[] {
	const next = getPreviewLevel(level, cap, startLevel);
	if (next === null) return [];
	return upgrades.filter(
		(u) =>
			u.category !== 'special' &&
			u.minLevel === next &&
			isCategoryVisible(upgrades, u.category, level)
	);
}

/** Normal categories whose first upgrade arrives at the next level, in first-seen order. */
export function getPreviewCategories(
	upgrades: readonly PreviewableUpgrade[],
	level: number,
	cap: number,
	startLevel: number
): PreviewCategory[] {
	const next = getPreviewLevel(level, cap, startLevel);
	if (next === null) return [];
	const found: PreviewCategory[] = [];
	for (const u of upgrades) {
		if (u.category === 'special' || u.minLevel !== next) continue;
		if (found.some((c) => c.category === u.category)) continue;
		if (!isCategoryVisible(upgrades, u.category, level)) {
			found.push({ category: u.category, level: next });
		}
	}
	return found;
}

/** Label under a previewed upgrade or category name. */
export function getUnlockLabel(level: number): string {
	return `unlocks at level ${level}`;
}

/**
 * Share of the given upgrades (or AP cells) bought, 0 to 1. Each one counts the
 * same whatever its number of levels, so a ten-level upgrade doesn't outweigh
 * the rest.
 */
export function ownedShare(upgrades: readonly { level: number; maxLevel: number }[]): number {
	if (upgrades.length === 0) return 0;
	return upgrades.reduce((sum, u) => sum + u.level / u.maxLevel, 0) / upgrades.length;
}

/** One decimal, rounded down, so 100% only ever means everything */
export function formatShare(share: number): string {
	return `${(Math.floor(share * 1000 + 1e-6) / 10).toFixed(1)}%`;
}

export interface UpgradeProgress {
	/** Of the upgrades this run's level cap can reach */
	run: number;
	/** Of every upgrade in the game; null while the run can reach them all */
	game: number | null;
}

/**
 * Upgrade progress for the Statistics page. Leaves out discipline: at 100 levels
 * and ×10 cost each it never finishes, so nothing would ever read 100%.
 * @returns null if this run can't reach any of them
 */
export function upgradeProgress(
	upgrades: readonly Upgrade[],
	levelCap: number
): UpgradeProgress | null {
	const all = upgrades
		.filter((u) => u.id !== 'discipline')
		.map((u) => ({ level: u.currentLevel, maxLevel: u.maxLevel, minLevel: u.minLevel ?? 0 }));
	const reachable = all.filter((u) => u.minLevel <= levelCap);
	if (reachable.length === 0) return null;
	return {
		run: ownedShare(reachable),
		game: reachable.length === all.length ? null : ownedShare(all)
	};
}
