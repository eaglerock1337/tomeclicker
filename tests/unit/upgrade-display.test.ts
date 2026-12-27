import { describe, it, expect } from 'vitest';
import { loadUpgrades } from '#lib/config/config-loader.ts';
import {
	getLevelLabel,
	getPerLevelLabel,
	getTotalEffectValue,
	getTotalLabel,
	cardTapAction,
	getLevelCardState,
	isHiddenAsOwned,
	isCategoryDone,
	isCategoryExpanded,
	toggleCollapsed,
	getPreviewLevel,
	getPreviewUpgrades,
	getPreviewCategories,
	getUnlockLabel,
	formatShare,
	ownedShare
} from '#lib/utils/upgrade-display.ts';

const base = { maxLevel: 10, currentLevel: 0, effectType: 'clickMultiplier', effectValue: 2 };

describe('upgrade-display', () => {
	it('calls research by its current name', () => {
		for (const u of Object.values(loadUpgrades()).filter((u) => u.category === 'research')) {
			expect(getPerLevelLabel({ ...u, currentLevel: 0 })).not.toMatch(/ruminate|thought/);
		}
	});

	it('adds per-level effect linearly', () => {
		expect(getTotalEffectValue(base, 3)).toBe(6);
	});

	it('compounds discipline as effectValue^level', () => {
		expect(getTotalEffectValue({ effectType: 'discipline', effectValue: 2 }, 3)).toBe(8);
	});

	it('shows no total at level 0', () => {
		expect(getTotalLabel(base)).toBeNull();
	});

	it('shows no total for a one-level upgrade, since it would repeat the effect', () => {
		// Breakthrough: one level of ×3
		expect(
			getTotalLabel({ maxLevel: 1, currentLevel: 1, effectType: 'discipline', effectValue: 3 })
		).toBeNull();
	});

	it('formats totals per effect type', () => {
		expect(getTotalLabel({ ...base, currentLevel: 3 })).toBe('+6 total');
		expect(
			getTotalLabel({
				...base,
				currentLevel: 4,
				effectType: 'clickMultiplierPercent',
				effectValue: 0.05
			})
		).toBe('+20% total');
		expect(
			getTotalLabel({ ...base, currentLevel: 3, effectType: 'clickCrit', effectValue: 0.005 })
		).toBe('+1.5% total');
		expect(
			getTotalLabel({ ...base, currentLevel: 3, effectType: 'discipline', effectValue: 2 })
		).toBe('×8 total');
		expect(
			getTotalLabel({ ...base, currentLevel: 2, effectType: 'researchSpeed', effectValue: 0.1 })
		).toBe('-0.2s total');
	});

	it('formats the per-level line', () => {
		expect(getPerLevelLabel({ ...base, effectType: 'discipline' })).toBe('×2 EXP');
		expect(getPerLevelLabel({ ...base, effectType: 'statGainMultiplier', effectValue: 2.5 })).toBe(
			'×2.5 stat EXP'
		);
		expect(getPerLevelLabel({ ...base, effectType: 'studyingEfficiency', effectValue: 0.05 })).toBe(
			'-5% training cost'
		);
	});

	it('labels one-time upgrades', () => {
		expect(getLevelLabel({ maxLevel: 1, currentLevel: 0 })).toBe('one-time');
		expect(getLevelLabel({ maxLevel: 1, currentLevel: 1 })).toBe('owned');
		expect(getLevelLabel({ maxLevel: 10, currentLevel: 3 })).toBe('lv 3/10');
	});

	it('hides owned and maxed upgrades unless showOwned is on', () => {
		expect(isHiddenAsOwned({ maxLevel: 1, currentLevel: 1 }, false)).toBe(true);
		expect(isHiddenAsOwned({ maxLevel: 10, currentLevel: 10 }, false)).toBe(true);
		expect(isHiddenAsOwned({ maxLevel: 1, currentLevel: 1 }, true)).toBe(false);
		expect(isHiddenAsOwned({ maxLevel: 10, currentLevel: 10 }, true)).toBe(false);
	});

	it('never hides upgrades that can still be bought', () => {
		expect(isHiddenAsOwned({ maxLevel: 1, currentLevel: 0 }, false)).toBe(false);
		expect(isHiddenAsOwned({ maxLevel: 10, currentLevel: 9 }, false)).toBe(false);
	});

	it('hides a category once everything in it is maxed, unless showOwned is on', () => {
		const done = [
			{ maxLevel: 1, currentLevel: 1 },
			{ maxLevel: 10, currentLevel: 10 }
		];
		expect(isCategoryDone(done, false)).toBe(true);
		expect(isCategoryDone(done, true)).toBe(false);
	});

	it('keeps a category while anything in it can still be bought', () => {
		expect(
			isCategoryDone(
				[
					{ maxLevel: 10, currentLevel: 10 },
					{ maxLevel: 10, currentLevel: 3 }
				],
				false
			)
		).toBe(false);
		expect(isCategoryDone([], false)).toBe(false);
	});
});

describe('cardTapAction', () => {
	it('normal mode always opens details', () => {
		for (const affordable of [true, false]) {
			for (const maxed of [true, false]) {
				expect(cardTapAction(false, affordable, maxed)).toBe('details');
			}
		}
	});

	it('tap mode buys when affordable', () => {
		expect(cardTapAction(true, true, false)).toBe('buy');
	});

	it('tap mode does nothing when unaffordable', () => {
		expect(cardTapAction(true, false, false)).toBe('none');
	});

	it('tap mode does nothing when maxed', () => {
		expect(cardTapAction(true, false, true)).toBe('none');
		expect(cardTapAction(true, true, true)).toBe('none');
	});
});

describe('category accordion', () => {
	it('expands a category the player has never collapsed', () => {
		expect(isCategoryExpanded(new Set(), 'research')).toBe(true);
		expect(isCategoryExpanded(new Set(['click']), 'studying')).toBe(true);
	});

	it('keeps a collapsed category collapsed', () => {
		expect(isCategoryExpanded(new Set(['research']), 'research')).toBe(false);
	});

	it('toggles without mutating the input', () => {
		const collapsed = new Set(['click']);
		const next = toggleCollapsed(collapsed, 'research');
		expect([...next].sort()).toEqual(['click', 'research']);
		expect([...toggleCollapsed(next, 'click')]).toEqual(['research']);
		expect([...collapsed]).toEqual(['click']);
	});
});

describe('getLevelCardState', () => {
	it('is capped at the cap, even with EXP to spare', () => {
		expect(getLevelCardState(true, false)).toBe('capped');
		expect(getLevelCardState(true, true)).toBe('capped');
	});

	it('otherwise follows affordability', () => {
		expect(getLevelCardState(false, true)).toBe('affordable');
		expect(getLevelCardState(false, false)).toBe('unaffordable');
	});
});

describe('next-level preview', () => {
	const up = (id: string, category: string, minLevel?: number) => ({
		id,
		name: id,
		category,
		minLevel
	});
	const all = [
		up('c1', 'click', 1),
		up('c2', 'click', 2),
		up('c3', 'click', 3),
		up('c4', 'click', 4),
		up('r2', 'research', 2),
		up('r3', 'research', 3),
		up('s3', 'studying', 3),
		up('s4', 'studying', 4),
		up('disc', 'special', 1),
		up('sp3', 'special', 3),
		up('sp4', 'special', 4)
	];
	const ids = (l: number) => getPreviewUpgrades(all, l, 5, 2).map((u) => u.id);

	it('previews nothing below the start level', () => {
		expect(getPreviewLevel(1, 5, 2)).toBeNull();
		expect(ids(1)).toEqual([]);
		expect(getPreviewCategories(all, 1, 5, 2)).toEqual([]);
	});

	it('previews the next level only, in already-visible categories', () => {
		// L2: study (s3) is a whole new category, so only click and research cards show
		expect(ids(2)).toEqual(['c3', 'r3']);
		expect(ids(3)).toEqual(['c4', 's4']);
	});

	it('never previews special upgrades', () => {
		expect(ids(2)).not.toContain('sp3');
		expect(ids(3)).not.toContain('sp4');
	});

	it('previews a whole new category as a header, not as cards', () => {
		expect(getPreviewCategories(all, 2, 5, 2)).toEqual([{ category: 'studying', level: 3 }]);
		expect(getPreviewCategories(all, 3, 5, 2)).toEqual([]);
	});

	it('does not preview a special-only category', () => {
		const onlySpecial = [up('a', 'click', 1), up('sp', 'special', 3)];
		expect(getPreviewCategories(onlySpecial, 2, 5, 2)).toEqual([]);
	});

	it('previews nothing at or above the cap', () => {
		expect(getPreviewLevel(5, 5, 2)).toBeNull();
		expect(getPreviewLevel(7, 5, 2)).toBeNull();
		expect(getPreviewUpgrades(all, 5, 5, 2)).toEqual([]);
		expect(getPreviewCategories(all, 5, 5, 2)).toEqual([]);
	});

	it('labels the unlock level', () => {
		expect(getUnlockLabel(3)).toBe('unlocks at level 3');
	});
});

describe('owned share (0020 §10)', () => {
	it('counts each upgrade the same, whatever its number of levels', () => {
		const owned = [
			{ level: 10, maxLevel: 10 },
			{ level: 0, maxLevel: 1 }
		];
		expect(ownedShare(owned)).toBe(0.5);
		expect(ownedShare([])).toBe(0);
	});

	it('rounds down, so 100% means everything', () => {
		expect(formatShare(0.99999)).toBe('99.9%');
		expect(formatShare(1)).toBe('100.0%');
	});
});
