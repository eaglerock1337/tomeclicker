import { describe, it, expect, beforeEach } from 'vitest';
import {
	UpgradeManager,
	type UpgradeManagerDependencies
} from '../../src/lib/managers/upgrade-manager';

/**
 * Test helper builder for creating UpgradeManager with mock dependencies
 */
class UpgradeManagerBuilder {
	private deps: UpgradeManagerDependencies = {
		getCurrentExp: () => 10000 // Default high EXP for testing
	};

	withCurrentExp(exp: number): this {
		this.deps.getCurrentExp = () => exp;
		return this;
	}

	build(): UpgradeManager {
		return new UpgradeManager(this.deps);
	}
}

describe('UpgradeManager', () => {
	let manager: UpgradeManager;

	beforeEach(() => {
		manager = new UpgradeManagerBuilder().build();
	});

	describe('Initialization', () => {
		it('should initialize all upgrades with correct defaults', () => {
			const upgrades = manager.getUpgrades();

			// Check that all expected upgrades exist (v0.1.5)
			expect(upgrades['click-power']).toBeDefined();
			expect(upgrades['critical-clicks']).toBeDefined();
			expect(upgrades['devastating-click']).toBeDefined();
			expect(upgrades['click-mastery']).toBeDefined();
			expect(upgrades['research-speed']).toBeDefined();
			expect(upgrades['research-power']).toBeDefined();
			expect(upgrades['focus-flow']).toBeDefined();
			expect(upgrades['intense-thoughts']).toBeDefined();
			expect(upgrades['research-mastery']).toBeDefined();
			expect(upgrades['studying-speed']).toBeDefined();
			expect(upgrades['studying-efficiency']).toBeDefined();
			expect(upgrades['studying-power']).toBeDefined();
			expect(upgrades['perfect-form']).toBeDefined();
			expect(upgrades['devastating-studying']).toBeDefined();
			expect(upgrades['studying-mastery']).toBeDefined();
			expect(upgrades['discipline']).toBeDefined();
		});

		it('should initialize click multiplier upgrades correctly', () => {
			const clickPower = manager.getUpgrade('click-power');

			expect(clickPower).toBeDefined();
			expect(clickPower?.name).toBe('Click Power');
			expect(clickPower?.effectType).toBe('clickMultiplier');
			expect(clickPower?.effectValue).toBe(5);
			expect(clickPower?.currentLevel).toBe(0);
			expect(clickPower?.maxLevel).toBe(10);
			expect(clickPower?.minLevel).toBe(1);
		});

		it('should initialize crit upgrades correctly', () => {
			const critClicks = manager.getUpgrade('critical-clicks');

			expect(critClicks?.effectType).toBe('clickCrit');
			expect(critClicks?.effectValue).toBe(0.05); // 5% per level (0015)
			expect(critClicks?.maxLevel).toBe(5);
			expect(critClicks?.minLevel).toBe(2);
		});

		it('should initialize research upgrades correctly', () => {
			const researchSpeed = manager.getUpgrade('research-speed');
			const researchPower = manager.getUpgrade('research-power');

			expect(researchSpeed?.effectType).toBe('researchSpeed');
			expect(researchSpeed?.effectValue).toBe(1.0);
			expect(researchSpeed?.maxLevel).toBe(5);
			expect(researchSpeed?.minLevel).toBe(3);

			expect(researchPower?.effectType).toBe('researchPower');
			expect(researchPower?.effectValue).toBe(125);
			expect(researchPower?.maxLevel).toBe(10);
			expect(researchPower?.minLevel).toBe(2);
		});

		it('should initialize studying upgrades correctly', () => {
			const studyingSpeed = manager.getUpgrade('studying-speed');
			const studyingEff = manager.getUpgrade('studying-efficiency');
			const studyingPower = manager.getUpgrade('studying-power');
			const perfectForm = manager.getUpgrade('perfect-form');

			expect(studyingSpeed?.effectType).toBe('studyingSpeed');
			expect(studyingSpeed?.effectValue).toBe(1.0);
			expect(studyingSpeed?.maxLevel).toBe(5);
			expect(studyingSpeed?.minLevel).toBe(3);

			expect(studyingEff?.effectType).toBe('studyingEfficiency');
			expect(studyingEff?.effectValue).toBe(0.1);
			expect(studyingEff?.maxLevel).toBe(5);
			expect(studyingEff?.minLevel).toBe(3);

			expect(studyingPower?.effectType).toBe('statGainPercent');
			expect(studyingPower?.effectValue).toBe(0.05);
			expect(studyingPower?.maxLevel).toBe(10);
			expect(studyingPower?.minLevel).toBe(3);

			expect(perfectForm?.effectType).toBe('studyingCrit');
			expect(perfectForm?.effectValue).toBe(0.05);
			expect(perfectForm?.maxLevel).toBe(5);
			expect(perfectForm?.minLevel).toBe(4);
		});

		it('should initialize discipline upgrade correctly', () => {
			const discipline = manager.getUpgrade('discipline');

			expect(discipline?.name).toBe('Discipline');
			expect(discipline?.effectType).toBe('discipline');
			expect(discipline?.effectValue).toBe(2.0); // 2x multiplier per level
			expect(discipline?.baseCost).toBe(10000);
			expect(discipline?.costMultiplier).toBe(10); // Very expensive
			expect(discipline?.maxLevel).toBe(100);
			expect(discipline?.minLevel).toBe(1);
		});

		it('should return undefined for non-existent upgrade', () => {
			const upgrade = manager.getUpgrade('nonexistent');
			expect(upgrade).toBeUndefined();
		});
	});

	// Variant B (design 0015 appendix), pinned so a tuning change is deliberate.
	// Columns: id, maxLevel, effectValue, baseCost, costMultiplier, minLevel
	describe('Variant B numbers (0015)', () => {
		const appendix: [string, number, number, number, number, number][] = [
			['click-power', 10, 5, 100, 10, 1],
			['critical-clicks', 5, 0.05, 1600, 12, 2],
			['devastating-click', 5, 0.2, 20000, 12, 3],
			['click-mastery', 5, 0.2, 100000, 16, 3],
			['research-power', 10, 125, 2500, 6.5, 2],
			['research-speed', 5, 1.0, 15000, 12, 3],
			['focus-flow', 5, 0.05, 50000, 12, 3],
			['intense-thoughts', 5, 0.2, 200000, 12, 4],
			['research-mastery', 5, 0.8, 1000000, 16, 4],
			['studying-power', 10, 0.05, 300000, 5.4, 3],
			['studying-speed', 5, 1.0, 500000, 12, 3],
			['studying-efficiency', 5, 0.1, 600000, 12, 3],
			['perfect-form', 5, 0.05, 800000, 12, 4],
			['devastating-studying', 5, 0.2, 1000000, 12, 4],
			['studying-mastery', 5, 0.2, 3000000, 16, 4]
		];

		it.each(appendix)('%s', (id, maxLevel, effectValue, baseCost, costMultiplier, minLevel) => {
			expect(manager.getUpgrade(id)).toMatchObject({
				maxLevel,
				effectValue,
				baseCost,
				costMultiplier,
				minLevel
			});
		});

		it('keeps the effect at max level unchanged from the 50-level design', () => {
			const total = (id: string) => {
				const u = manager.getUpgrade(id)!;
				return u.maxLevel * u.effectValue;
			};
			expect(total('click-power')).toBeCloseTo(50);
			expect(total('critical-clicks')).toBeCloseTo(0.25);
			expect(total('devastating-click')).toBeCloseTo(1.0);
			expect(total('click-mastery')).toBeCloseTo(1.0);
			expect(total('research-power')).toBeCloseTo(1250);
			expect(total('research-speed')).toBeCloseTo(5);
			expect(total('research-mastery')).toBeCloseTo(4);
			expect(total('studying-power')).toBeCloseTo(0.5);
			expect(total('studying-efficiency')).toBeCloseTo(0.5);
			expect(total('studying-mastery')).toBeCloseTo(1.0);
		});

		it('leaves Discipline, Breakthrough and Settled Mind unchanged', () => {
			expect(manager.getUpgrade('discipline')).toMatchObject({ maxLevel: 100, baseCost: 10000 });
			expect(manager.getUpgrade('breakthrough')).toMatchObject({ maxLevel: 1, baseCost: 1e8 });
			expect(manager.getUpgrade('settled-mind')).toMatchObject({ maxLevel: 1, baseCost: 1e8 });
		});
	});

	describe('Upgrade Costs', () => {
		it('should calculate correct cost for level 0 upgrade', () => {
			const cost = manager.getUpgradeCost('click-power');
			expect(cost).toBe(100); // Base cost
		});

		it('should calculate correct cost for level 1 upgrade', () => {
			const upgrades = manager.getUpgrades();
			upgrades['click-power'].currentLevel = 1;

			const cost = manager.getUpgradeCost('click-power');
			// Base cost 100, multiplier 10: 100 * 10^1 = 1000
			expect(cost).toBe(1000);
		});

		it('should calculate correct cost for level 5 upgrade', () => {
			const upgrades = manager.getUpgrades();
			upgrades['click-power'].currentLevel = 5;

			const cost = manager.getUpgradeCost('click-power');
			expect(cost).toBe(10_000_000); // 100 * 10^5
		});

		it('should return 0 for non-existent upgrade', () => {
			const cost = manager.getUpgradeCost('nonexistent');
			expect(cost).toBe(0);
		});

		it('should calculate discipline costs correctly (expensive)', () => {
			const cost0 = manager.getUpgradeCost('discipline');
			expect(cost0).toBe(10000); // Base cost

			const upgrades = manager.getUpgrades();
			upgrades['discipline'].currentLevel = 1;
			const cost1 = manager.getUpgradeCost('discipline');
			// 10000 * 10^1 = 100,000
			expect(cost1).toBe(100000);

			upgrades['discipline'].currentLevel = 2;
			const cost2 = manager.getUpgradeCost('discipline');
			// 10000 * 10^2 = 1,000,000
			expect(cost2).toBe(1000000);
		});
	});

	describe('Affordability Checks', () => {
		it('should return true when player can afford upgrade', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(1000).build();

			expect(manager.canAffordUpgrade('click-power')).toBe(true); // Cost 100
		});

		it('should return false when player cannot afford upgrade', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(40).build();

			expect(manager.canAffordUpgrade('click-power')).toBe(false); // Cost 100
		});

		it('should return false for non-existent upgrade', () => {
			expect(manager.canAffordUpgrade('nonexistent')).toBe(false);
		});

		it('should check affordability correctly with current level', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(10000).build();
			const upgrades = manager.getUpgrades();

			// Level 0: cost 100, can afford
			expect(manager.canAffordUpgrade('click-power')).toBe(true);

			// Level 1: cost 1000, can afford
			upgrades['click-power'].currentLevel = 1;
			expect(manager.canAffordUpgrade('click-power')).toBe(true);

			// Level 2: cost 10000, can afford (exactly)
			upgrades['click-power'].currentLevel = 2;
			expect(manager.canAffordUpgrade('click-power')).toBe(true);

			// Level 3: cost 100000, cannot afford (we have 10000)
			upgrades['click-power'].currentLevel = 3;
			expect(manager.canAffordUpgrade('click-power')).toBe(false);
		});
	});

	describe('Purchasability Checks', () => {
		it('should return true when upgrade is affordable and not maxed', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(1000).build();

			expect(manager.canPurchaseUpgrade('click-power')).toBe(true);
		});

		it('should return false when upgrade is not affordable', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(40).build();

			expect(manager.canPurchaseUpgrade('click-power')).toBe(false);
		});

		it('should return false when upgrade is at max level', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(999999).build();
			const upgrades = manager.getUpgrades();
			upgrades['click-power'].currentLevel = 10; // Max level

			expect(manager.canPurchaseUpgrade('click-power')).toBe(false);
		});

		it('should return false for non-existent upgrade', () => {
			expect(manager.canPurchaseUpgrade('nonexistent')).toBe(false);
		});
	});

	describe('Purchase Logic', () => {
		it('should successfully purchase upgrade when affordable', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(1000).build();

			const result = manager.purchaseUpgrade('click-power');

			expect(result.success).toBe(true);
			expect(result.expCost).toBe(100);
			expect(result.newLevel).toBe(1);

			// Check upgrade level increased
			const upgrade = manager.getUpgrade('click-power');
			expect(upgrade?.currentLevel).toBe(1);
		});

		it('should fail to purchase when not affordable', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(30).build();

			const result = manager.purchaseUpgrade('click-power');

			expect(result.success).toBe(false);
			expect(result.reason).toBe('cannot_afford');
			expect(result.expCost).toBeUndefined();
			expect(result.newLevel).toBeUndefined();

			// Check upgrade level unchanged
			const upgrade = manager.getUpgrade('click-power');
			expect(upgrade?.currentLevel).toBe(0);
		});

		it('should fail to purchase when at max level', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(999999).build();
			const upgrades = manager.getUpgrades();
			upgrades['click-power'].currentLevel = 10; // Max level

			const result = manager.purchaseUpgrade('click-power');

			expect(result.success).toBe(false);
			expect(result.reason).toBe('max_level');

			// Check upgrade level unchanged
			expect(upgrades['click-power'].currentLevel).toBe(10);
		});

		it('should fail to purchase non-existent upgrade', () => {
			const result = manager.purchaseUpgrade('nonexistent');

			expect(result.success).toBe(false);
			expect(result.reason).toBe('not_found');
		});

		it('should allow multiple purchases until max level', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(Number.MAX_SAFE_INTEGER).build();

			// Purchase critical-clicks up to max level (5)
			for (let i = 0; i < 5; i++) {
				const result = manager.purchaseUpgrade('critical-clicks'); // Max level 5
				expect(result.success).toBe(true);
				expect(result.newLevel).toBe(i + 1);
			}

			// 6th purchase should fail (max level reached)
			const failResult = manager.purchaseUpgrade('critical-clicks');
			expect(failResult.success).toBe(false);
			expect(failResult.reason).toBe('max_level');
		});

		it('should calculate correct costs for sequential purchases', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(999999).build();

			// First purchase: base cost 100
			const result1 = manager.purchaseUpgrade('click-power');
			expect(result1.expCost).toBe(100);

			// Second purchase: 100 * 10^1 = 1000
			const result2 = manager.purchaseUpgrade('click-power');
			expect(result2.expCost).toBe(1000);

			// Third purchase: 100 * 10^2 = 10000
			const result3 = manager.purchaseUpgrade('click-power');
			expect(result3.expCost).toBe(10000);
		});
	});

	describe('Migration', () => {
		it('should restore saved levels onto the current definitions', () => {
			manager.migrateUpgrades({ 'click-power': 7 });

			const upgrade = manager.getUpgrade('click-power');
			expect(upgrade?.currentLevel).toBe(7); // Preserved from save
			expect(upgrade?.name).toBe('Click Power'); // Definition comes from config
			expect(upgrade?.baseCost).toBe(100); // Balance comes from config, not the save
			expect(upgrade?.maxLevel).toBe(10);
		});

		it('should add new upgrades during migration', () => {
			// Note: saved game doesn't have 'critical-clicks' yet
			manager.migrateUpgrades({ 'click-power': 10 });

			const upgrades = manager.getUpgrades();
			expect(upgrades['click-power'].currentLevel).toBe(10); // Preserved
			expect(upgrades['critical-clicks'].currentLevel).toBe(0); // New upgrade added
			expect(upgrades['discipline'].currentLevel).toBe(0); // New upgrade added
		});

		it('should handle empty saved upgrades', () => {
			manager.migrateUpgrades({});

			const upgrades = manager.getUpgrades();
			// All upgrades should exist with level 0
			expect(upgrades['click-power'].currentLevel).toBe(0);
			expect(upgrades['discipline'].currentLevel).toBe(0);
		});

		it('should cap a saved level above the current maximum', () => {
			// Defence in depth: the 2.0 rescale (0015) should already have done this
			const max = manager.getUpgrade('click-power')!.maxLevel;
			manager.migrateUpgrades({ 'click-power': max + 40, discipline: 1000 });
			expect(manager.getUpgrade('click-power')?.currentLevel).toBe(max);
			expect(manager.getUpgrade('discipline')?.currentLevel).toBe(
				manager.getUpgrade('discipline')!.maxLevel
			);
		});

		it('should ignore saved ids the game no longer has', () => {
			manager.migrateUpgrades({ 'click-power': 3, 'long-gone': 9 });
			expect(manager.getUpgrade('long-gone')).toBeUndefined();
			expect(manager.getUpgrade('click-power')?.currentLevel).toBe(3);
		});

		it('should round-trip levels through serialize', () => {
			manager.migrateUpgrades({ 'click-power': 7, 'critical-clicks': 3, discipline: 2 });
			const saved = manager.serialize();
			expect(saved).toEqual({ 'click-power': 7, 'critical-clicks': 3, discipline: 2 });

			manager.migrateUpgrades(saved);
			expect(manager.serialize()).toEqual(saved);
		});

		it('should leave unowned upgrades out of the save', () => {
			expect(manager.serialize()).toEqual({});
		});
	});

	describe('Edge Cases', () => {
		it('should handle purchasing with exact EXP amount', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(100).build();

			const result = manager.purchaseUpgrade('click-power'); // Cost 100

			expect(result.success).toBe(true);
			expect(result.expCost).toBe(100);
		});

		it('should handle purchasing with EXP amount one less than cost', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(99).build();

			const result = manager.purchaseUpgrade('click-power'); // Cost 100

			expect(result.success).toBe(false);
			expect(result.reason).toBe('cannot_afford');
		});

		it('should handle all upgrades with different cost tiers', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(10000).build();

			// Click upgrades
			expect(manager.getUpgradeCost('click-power')).toBe(100);
			expect(manager.getUpgradeCost('critical-clicks')).toBe(1600);

			// Research upgrades
			expect(manager.getUpgradeCost('research-speed')).toBe(15000);
			expect(manager.getUpgradeCost('research-power')).toBe(2500);

			// Studying upgrades, priced for the L3/L4 income they unlock at (0015)
			expect(manager.getUpgradeCost('studying-speed')).toBe(500000);
			expect(manager.getUpgradeCost('studying-efficiency')).toBe(600000);
			expect(manager.getUpgradeCost('studying-power')).toBe(300000);
			expect(manager.getUpgradeCost('perfect-form')).toBe(800000);

			// Discipline
			expect(manager.getUpgradeCost('discipline')).toBe(10000);
		});

		it('should handle max level upgrades correctly', () => {
			const manager = new UpgradeManagerBuilder().withCurrentExp(999999).build();
			const upgrades = manager.getUpgrades();

			// studying efficiency: max level 5
			upgrades['studying-efficiency'].currentLevel = 5;
			expect(manager.canPurchaseUpgrade('studying-efficiency')).toBe(false);

			// studying speed: max level 5
			upgrades['studying-speed'].currentLevel = 5;
			expect(manager.canPurchaseUpgrade('studying-speed')).toBe(false);

			// Critical clicks: max level 5
			upgrades['critical-clicks'].currentLevel = 5;
			expect(manager.canPurchaseUpgrade('critical-clicks')).toBe(false);

			// Click power: max level 10
			upgrades['click-power'].currentLevel = 10;
			expect(manager.canPurchaseUpgrade('click-power')).toBe(false);

			// Perfect form: max level 5
			upgrades['perfect-form'].currentLevel = 5;
			expect(manager.canPurchaseUpgrade('perfect-form')).toBe(false);

			// Discipline: max level 100
			upgrades['discipline'].currentLevel = 100;
			expect(manager.canPurchaseUpgrade('discipline')).toBe(false);
		});
	});
});
