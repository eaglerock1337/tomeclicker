import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { Game } from '#lib/game.ts';
import {
	createTestGame,
	GameBuilder,
	createGameAtLevel,
	createRichGame,
	getExpectedUpgradeCost
} from '../helpers/gameFactory';
import { setNumberNotation } from '#lib/utils/format.ts';
import { LEVEL_CAP, LEVEL_POWER_MULTIPLIER } from '#lib/constants/game.ts';

describe('Game', () => {
	describe('Constructor', () => {
		it('should initialize with default values', () => {
			const game = createTestGame();

			expect(game.name).toBe('TestPlayer');
			expect(game.exp).toBe(0);
			expect(game.lifetimeExp).toBe(0);
			expect(game.level).toBe(1);
			expect(game.clickMultiplier).toBe(1);
			expect(game.critChance).toBe(0.0); // 0% base crit
			expect(game.critDamage).toBe(0.5); // +50% base crit damage
		});

		it('should accept custom player name', () => {
			const game = new Game('CustomName');
			expect(game.name).toBe('CustomName');
		});

		it('should default to "A Stranger" if no name provided', () => {
			const game = new Game();
			expect(game.name).toBe('A Stranger');
		});

		it('should initialize all upgrades at level 0', () => {
			const game = createTestGame();

			for (const upgrade of Object.values(game.upgrades)) {
				expect(upgrade.currentLevel).toBe(0);
			}
		});

		it('should initialize stats at level 0 (locked)', () => {
			const game = createTestGame();

			expect(game.stats.strength).toBe(0);
			expect(game.stats.agility).toBe(0);
			expect(game.stats.intelligence).toBe(0);
			expect(game.stats.wisdom).toBe(0);
		});

		it('should initialize studying actions', () => {
			const game = createTestGame();

			expect(game.studyingActions['study-research']).toBeDefined();
			expect(game.studyingActions['study-athletics']).toBeDefined();
			expect(game.studyingActions['study-kinetics']).toBeDefined();
			expect(game.studyingActions['study-selfdefense']).toBeDefined();
			expect(game.studyingActions['study-fitness']).toBeDefined();
		});
	});

	describe('addExp', () => {
		it('should increase current exp by amount', () => {
			const game = createTestGame();
			game.addExp(100);

			expect(game.exp).toBe(100);
		});

		it('should increase lifetime exp by amount', () => {
			const game = createTestGame();
			game.addExp(100);

			expect(game.lifetimeExp).toBe(100);
		});

		it('should accumulate exp over multiple additions', () => {
			const game = createTestGame();
			game.addExp(50);
			game.addExp(75);
			game.addExp(25);

			expect(game.exp).toBe(150);
			expect(game.lifetimeExp).toBe(150);
		});

		it('should handle decimal exp values', () => {
			const game = createTestGame();
			game.addExp(10.5);
			game.addExp(5.3);

			expect(game.exp).toBeCloseTo(15.8, 1);
		});
	});

	describe('Level System', () => {
		describe('getLevelUpCost', () => {
			it('should return correct cost for level 1 -> 2', () => {
				const game = createTestGame();
				const cost = game.getLevelUpCost();

				expect(cost).toBe(1000); // 1000 * 100^(1-1) = 1000
			});

			it('should return correct cost for level 2 -> 3', () => {
				const game = createGameAtLevel(2);
				const cost = game.getLevelUpCost();

				expect(cost).toBe(1000000); // 1000 * 1000^(2-1) = 1000000
			});

			it('should increase exponentially', () => {
				const game = createTestGame();

				const cost1 = game.getLevelUpCost(); // Level 1 -> 2
				game.level = 2;
				const cost2 = game.getLevelUpCost(); // Level 2 -> 3
				game.level = 3;
				const cost3 = game.getLevelUpCost(); // Level 3 -> 4

				expect(cost2).toBe(cost1 * 1000);
				expect(cost3).toBe(cost2 * 1000);
			});
		});

		describe('canLevelUp', () => {
			it('should return true when exp >= cost', () => {
				const game = new GameBuilder().withExp(1000).build();

				expect(game.canLevelUp()).toBe(true);
			});

			it('should return false when exp < cost', () => {
				const game = new GameBuilder().withExp(999).build();

				expect(game.canLevelUp()).toBe(false);
			});
		});

		describe('levelUp', () => {
			it('should increase level by 1', () => {
				const game = new GameBuilder().withExp(10000).build();

				game.levelUp();
				expect(game.level).toBe(2);
			});

			it('should deduct level up cost from exp', () => {
				const game = new GameBuilder().withExp(1500).build();

				game.levelUp();
				expect(game.exp).toBe(500); // 1500 - 1000
			});

			it('should not deduct from lifetime exp', () => {
				const game = new GameBuilder().withExp(15000).build();

				game.levelUp();
				expect(game.lifetimeExp).toBe(15000);
			});

			it('applies the new level power to clicks at once', () => {
				const game = new GameBuilder().withExp(10000).build();

				expect(game.getClickValue()).toBe(1);
				game.levelUp();
				expect(game.level).toBe(2);
				// No upgrade purchase or reload needed (it used to wait for one)
				expect(game.getClickValue()).toBe(LEVEL_POWER_MULTIPLIER);
			});

			it('should fail if insufficient exp', () => {
				const game = new GameBuilder().withExp(500).build();

				const result = game.levelUp();

				expect(result).toBe(false);
				expect(game.level).toBe(1);
				expect(game.exp).toBe(500); // Unchanged
			});

			it('should return true on success', () => {
				const game = new GameBuilder().withExp(10000).build();

				const result = game.levelUp();
				expect(result).toBe(true);
			});
		});
	});

	describe('Upgrade System', () => {
		describe('getUpgradeCost', () => {
			it('should return base cost for level 0 upgrade', () => {
				const game = createTestGame();
				const upgrade = game.upgrades['click-power'];
				const cost = game.getUpgradeCost('click-power');

				expect(cost).toBe(upgrade.baseCost);
			});

			it('should scale cost for purchased upgrades', () => {
				const game = new GameBuilder().withUpgrade('click-power', 1).build();

				const upgrade = game.upgrades['click-power'];
				const expectedCost = getExpectedUpgradeCost(upgrade.baseCost, upgrade.costMultiplier, 1);

				expect(game.getUpgradeCost('click-power')).toBe(expectedCost);
			});

			it('should use exponential scaling for Discipline', () => {
				const game = new GameBuilder().withUpgrade('discipline', 0).build();

				const baseCost = game.upgrades['discipline'].baseCost;
				expect(game.getUpgradeCost('discipline')).toBe(baseCost);

				game.upgrades['discipline'].currentLevel = 1;
				// Discipline uses 10x multiplier
				expect(game.getUpgradeCost('discipline')).toBe(baseCost * 10);
			});
		});

		describe('canAffordUpgrade', () => {
			it('should return true when exp >= cost', () => {
				const game = new GameBuilder().withExp(100).build();

				expect(game.canAffordUpgrade('click-power')).toBe(true);
			});

			it('should return false when exp < cost', () => {
				const game = new GameBuilder().withExp(49).build();

				expect(game.canAffordUpgrade('click-power')).toBe(false);
			});
		});

		describe('canPurchaseUpgrade', () => {
			it('should return true when affordable and not maxed', () => {
				const game = new GameBuilder().withExp(100).build();

				expect(game.canPurchaseUpgrade('click-power')).toBe(true);
			});

			it('should return false when maxed', () => {
				const game = new GameBuilder()
					.withRichState()
					.withUpgrade('click-power', 100) // Max level
					.build();

				expect(game.canPurchaseUpgrade('click-power')).toBe(false);
			});

			it('should return false when not affordable', () => {
				const game = new GameBuilder().withExp(10).build();

				expect(game.canPurchaseUpgrade('click-power')).toBe(false);
			});
		});

		describe('purchaseUpgrade', () => {
			it('should increase upgrade level', () => {
				const game = createRichGame();

				game.purchaseUpgrade('click-power');
				expect(game.upgrades['click-power'].currentLevel).toBe(1);
			});

			it('should deduct cost from exp', () => {
				const game = new GameBuilder().withExp(100).build();

				const cost = game.getUpgradeCost('click-power');
				game.purchaseUpgrade('click-power');

				expect(game.exp).toBe(100 - cost);
			});

			it('should not deduct from lifetime exp', () => {
				const game = new GameBuilder().withExp(100).build();

				game.purchaseUpgrade('click-power');
				expect(game.lifetimeExp).toBe(100);
			});

			it('should recalculate multipliers', () => {
				const game = createRichGame();
				const oldMultiplier = game.clickMultiplier;

				game.purchaseUpgrade('click-power');

				// Click Power adds +5 to the multiplier per level (0015)
				expect(game.clickMultiplier).toBe(oldMultiplier + 5.0);
			});

			it('should fail if insufficient exp', () => {
				const game = new GameBuilder().withExp(10).build();

				const result = game.purchaseUpgrade('click-power');

				expect(result).toBe(false);
				expect(game.upgrades['click-power'].currentLevel).toBe(0);
			});

			it('should fail if upgrade is maxed', () => {
				const game = new GameBuilder().withRichState().withUpgrade('click-power', 100).build();

				const result = game.purchaseUpgrade('click-power');

				expect(result).toBe(false);
			});

			it('should return true on success', () => {
				const game = createRichGame();

				const result = game.purchaseUpgrade('click-power');
				expect(result).toBe(true);
			});
		});
	});

	describe('Click Multiplier Calculation', () => {
		it('should start at 1.0', () => {
			const game = createTestGame();
			expect(game.clickMultiplier).toBe(1.0);
		});

		it('should add additive upgrades', () => {
			const game = new GameBuilder().withUpgrade('click-power', 3).build();

			// Click Power: +5.0 per level, additive
			expect(game.clickMultiplier).toBe(1.0 + 3 * 5.0);
		});

		it('should apply level multiplier (LEVEL_POWER_MULTIPLIER per level after 1)', () => {
			const game = createGameAtLevel(3);

			// Level 3: 1.0 * LEVEL_POWER_MULTIPLIER^(3-1)
			expect(game.clickMultiplier).toBe(Math.pow(LEVEL_POWER_MULTIPLIER, 2));
		});

		it('should apply Discipline multiplier (2x per level)', () => {
			const game = new GameBuilder().withUpgrade('discipline', 1).build();

			// 1.0 * 2^1 = 2.0
			expect(game.clickMultiplier).toBe(2.0);
		});

		it('should combine all multipliers correctly', () => {
			const game = new GameBuilder()
				.withLevel(2) // LEVEL_POWER_MULTIPLIER from level
				.withUpgrade('click-power', 2) // +10.0 additive
				.withUpgrade('discipline', 1) // 2x multiplicative
				.build();

			// (1.0 + 10.0) * LEVEL_POWER_MULTIPLIER * 2
			expect(game.clickMultiplier).toBe(11.0 * LEVEL_POWER_MULTIPLIER * 2);
		});
	});

	describe('Crit System', () => {
		it('should have 0% base crit chance', () => {
			const game = createTestGame();
			expect(game.critChance).toBe(0.0);
		});

		it('should have 50% base crit damage', () => {
			const game = createTestGame();
			expect(game.critDamage).toBe(0.5);
		});

		it('should increase crit chance with upgrade', () => {
			const game = new GameBuilder().withUpgrade('critical-clicks', 3).build();

			// 0015: Base 0% + (3 * 5%) = 15%
			expect(game.critChance).toBeCloseTo(0.15, 2);
		});

		// v0.1.5: Crit damage is no longer upgradeable (fixed 2x multiplier)

		describe('getClickValue', () => {
			it('should return base click multiplier', () => {
				const game = createTestGame();
				const value = game.getClickValue();

				expect(value).toBe(game.clickMultiplier);
			});

			it('should scale with upgrades', () => {
				const game = new GameBuilder().withUpgrade('click-power', 5).build();

				const value = game.getClickValue();
				expect(value).toBe(game.clickMultiplier);
			});
		});
	});

	describe('Save/Load System', () => {
		describe('exportSave', () => {
			it('should export game state as JSON string', () => {
				const game = new GameBuilder()
					.withExp(500)
					.withLevel(2)
					.withUpgrade('click-power', 3)
					.build();

				const saveData = game.exportSave();
				expect(typeof saveData).toBe('string');

				const parsed = JSON.parse(saveData);
				expect(parsed.gameState.exp).toBe(500);
				expect(parsed.gameState.level).toBe(2);
			});

			it('should include all critical game state', () => {
				const game = new GameBuilder().withExp(1000).withLifetimeExp(5000).withLevel(3).build();

				const saveData = game.exportSave();
				const parsed = JSON.parse(saveData);

				expect(parsed.gameState.name).toBe('TestPlayer');
				expect(parsed.gameState.exp).toBe(1000);
				expect(parsed.gameState.lifetimeExp).toBe(5000);
				expect(parsed.gameState.level).toBe(3);
				expect(parsed.gameState.upgrades).toBeDefined();
				expect(parsed.gameState.stats).toBeDefined();
			});
		});

		describe('importSave', () => {
			it('should restore game state from save data', () => {
				const originalGame = new GameBuilder()
					.withExp(1000)
					.withLevel(2)
					.withUpgrade('click-power', 5)
					.build();

				const saveData = originalGame.exportSave();

				const newGame = createTestGame();
				newGame.importSave(saveData);

				expect(newGame.exp).toBe(1000);
				expect(newGame.level).toBe(2);
				expect(newGame.upgrades['click-power'].currentLevel).toBe(5);
			});

			it('should recalculate multipliers after load', () => {
				const originalGame = new GameBuilder().withLevel(3).withUpgrade('click-power', 2).build();

				const saveData = originalGame.exportSave();

				const newGame = createTestGame();
				newGame.importSave(saveData);

				// Click multiplier should be recalculated
				expect(newGame.clickMultiplier).toBe(originalGame.clickMultiplier);
			});

			it('should migrate old saves with new upgrades', () => {
				const game = createTestGame();

				// Simulate old save without new upgrades
				const oldSave = {
					name: 'OldSave',
					exp: 500,
					lifetimeExp: 500,
					level: 1,
					clickMultiplier: 1,
					upgrades: {
						'click-power': {
							id: 'click-power',
							currentLevel: 2
						}
					}
				};

				game.importSave(JSON.stringify(oldSave));

				// Should have all current upgrades
				expect(game.upgrades['click-power']).toBeDefined();
				expect(game.upgrades['discipline']).toBeDefined();
				expect(game.upgrades['critical-clicks']).toBeDefined();
			});

			it('should return success on valid save', () => {
				const game = createTestGame();
				const saveData = game.exportSave();

				const result = game.importSave(saveData);

				expect(result.success).toBe(true);
			});

			it('should return error on invalid JSON', () => {
				const game = createTestGame();

				const result = game.importSave('invalid json');

				expect(result.success).toBe(false);
				expect(result.error).toBeDefined();
			});
		});

		describe('Save Integrity', () => {
			it('should roundtrip save/load without data loss', () => {
				const original = new GameBuilder()
					.withExp(12345)
					.withLifetimeExp(50000)
					.withLevel(5)
					.withUpgrade('click-power', 10)
					.withUpgrade('discipline', 2)
					.withStats({ strength: 5, agility: 3 })
					.build();

				const saveData = original.exportSave();
				const loaded = createTestGame();
				loaded.importSave(saveData);

				expect(loaded.exp).toBe(original.exp);
				expect(loaded.lifetimeExp).toBe(original.lifetimeExp);
				expect(loaded.level).toBe(original.level);
				expect(loaded.upgrades['click-power'].currentLevel).toBe(
					original.upgrades['click-power'].currentLevel
				);
				expect(loaded.stats.strength).toBe(original.stats.strength);
				expect(loaded.stats.agility).toBe(original.stats.agility);
			});
		});
	});

	describe('studying System', () => {
		it('should initialize Research action', () => {
			const game = createTestGame();
			const research = game.studyingActions['study-research'];

			expect(research).toBeDefined();
			expect(research.name).toBe('research');
			expect(research.expCost).toBe(0); // Free to use
		});

		it('should initialize stat studying actions', () => {
			const game = createTestGame();

			expect(game.studyingActions['study-athletics'].trainsStat).toBe('strength');
			expect(game.studyingActions['study-kinetics'].trainsStat).toBe('agility');
			expect(game.studyingActions['study-selfdefense'].trainsStat).toBe('willpower');
			expect(game.studyingActions['study-fitness'].trainsStat).toBe('endurance');
		});
	});

	describe('Helper Methods', () => {
		describe('updateClickText', () => {
			it('should return "level up available" when can level up', () => {
				const game = new GameBuilder()
					.withLevel(1)
					.withExp(10000) // Cost for level 2
					.build();

				expect(game.updateClickText()).toBe('level up available');
			});

			it('should return "+X EXP" when upgrade can be purchased', () => {
				const game = new GameBuilder()
					.withExp(500) // Enough for an upgrade, upgrades shown at 100+
					.build();

				expect(game.updateClickText()).toBe('+1 EXP');
			});

			it('should return "click me" when lifetimeExp is 0', () => {
				const game = createTestGame();
				game.lifetimeExp = 0;

				expect(game.updateClickText()).toBe('click me');
			});

			it('should return "+X EXP" when no special conditions met', () => {
				const game = new GameBuilder()
					.withExp(10) // Not enough for upgrades (need 100)
					.withLifetimeExp(10) // Not first click
					.build();

				expect(game.updateClickText()).toBe('+1 EXP');
			});

			it('shows what a click pays, in the chosen notation', () => {
				const game = new GameBuilder().withExp(10).withLifetimeExp(10).build();
				vi.spyOn(game, 'getClickValue').mockReturnValue(282_009_600_000);

				expect(game.updateClickText()).toBe('+282,009,600,000 EXP');
				setNumberNotation('engineering');
				try {
					expect(game.updateClickText()).toBe('+282.010e9 EXP');
				} finally {
					setNumberNotation('suffix');
				}
			});

			it('should prioritize level up over upgrades', () => {
				const game = new GameBuilder()
					.withLevel(1)
					.withExp(20000) // Enough for both level up and upgrades
					.build();

				expect(game.updateClickText()).toBe('level up available');
			});
		});

		describe('canLevelUp', () => {
			it('should return true when exp >= level up cost', () => {
				const game = new GameBuilder()
					.withLevel(1)
					.withExp(10000) // Exactly level 2 cost
					.build();

				expect(game.canLevelUp()).toBe(true);
			});

			it('should return true when exp > level up cost', () => {
				const game = new GameBuilder()
					.withLevel(1)
					.withExp(20000) // More than enough
					.build();

				expect(game.canLevelUp()).toBe(true);
			});

			it('should return false when exp < level up cost', () => {
				const game = new GameBuilder()
					.withLevel(1)
					.withExp(500) // Not enough
					.build();

				expect(game.canLevelUp()).toBe(false);
			});

			it('should work for higher levels', () => {
				const game = new GameBuilder()
					.withLevel(3)
					.withExp(10000000000000) // Cost for level 4
					.build();

				expect(game.canLevelUp()).toBe(true);
			});
		});

		// First run's hard level cap (design 0002, operator 2026-12-13)
		describe('level cap', () => {
			it('is L5', () => {
				expect(LEVEL_CAP).toBe(5);
			});

			it('can still level up one below the cap', () => {
				const game = new GameBuilder()
					.withLevel(LEVEL_CAP - 1)
					.withExp(Number.MAX_VALUE)
					.build();
				expect(game.isAtLevelCap()).toBe(false);
				expect(game.canLevelUp()).toBe(true);
			});

			it('cannot level up at the cap, however much EXP there is', () => {
				const game = new GameBuilder().withLevel(LEVEL_CAP).withExp(Number.MAX_VALUE).build();
				expect(game.isAtLevelCap()).toBe(true);
				expect(game.canLevelUp()).toBe(false);
				expect(game.levelUp()).toBe(false);
				expect(game.level).toBe(LEVEL_CAP);
			});

			it('reaches the cap by levelling, then stops', () => {
				const game = new GameBuilder()
					.withLevel(LEVEL_CAP - 1)
					.withExp(Number.MAX_VALUE)
					.build();
				expect(game.levelUp()).toBe(true);
				expect(game.isAtLevelCap()).toBe(true);
				expect(game.levelUp()).toBe(false);
			});

			it('keeps the level of a save already above the cap, and just cannot level further', () => {
				const game = new GameBuilder()
					.withLevel(LEVEL_CAP + 2)
					.withExp(Number.MAX_VALUE)
					.build();
				const loaded = new Game();
				expect(loaded.importSave(game.exportSave()).success).toBe(true);
				expect(loaded.level).toBe(LEVEL_CAP + 2);
				expect(loaded.isAtLevelCap()).toBe(true);
				expect(loaded.canLevelUp()).toBe(false);
			});

			it('does not advertise a level-up at the cap', () => {
				const game = new GameBuilder().withLevel(LEVEL_CAP).withExp(Number.MAX_VALUE).build();
				expect(game.updateClickText()).not.toBe('level up available');
			});
		});

		describe('getClickValue', () => {
			it('should return base click multiplier', () => {
				const game = createTestGame();

				const value = game.getClickValue();
				expect(value).toBe(1.0); // Default multiplier
			});

			it('should return upgraded click multiplier', () => {
				const game = new GameBuilder()
					.withUpgrade('discipline', 1) // 2x multiplier
					.build();

				const value = game.getClickValue();
				expect(value).toBe(2.0);
			});

			it('should return click multiplier with level bonuses', () => {
				const game = new GameBuilder()
					.withLevel(2) // LEVEL_POWER_MULTIPLIER for level 2
					.build();

				const value = game.getClickValue();
				expect(value).toBe(LEVEL_POWER_MULTIPLIER); // Base 1.0 * level mult
			});

			it('should combine upgrade and level multipliers', () => {
				const game = new GameBuilder()
					.withLevel(2) // LEVEL_POWER_MULTIPLIER
					.withUpgrade('discipline', 1) // *2
					.build();

				const value = game.getClickValue();
				// Base 1.0 * LEVEL_POWER_MULTIPLIER (level) * 2 (discipline)
				expect(value).toBe(LEVEL_POWER_MULTIPLIER * 2);
			});
		});
	});

	describe('UI State Methods', () => {
		describe('showHeader', () => {
			it('should return false when lifetimeExp < 10', () => {
				const game = new GameBuilder().withLifetimeExp(5).build();
				expect(game.showHeader()).toBe(false);
			});

			it('should return true when lifetimeExp >= 10', () => {
				const game = new GameBuilder().withLifetimeExp(10).build();
				expect(game.showHeader()).toBe(true);
			});

			it('should return true when lifetimeExp > 10', () => {
				const game = new GameBuilder().withLifetimeExp(100).build();
				expect(game.showHeader()).toBe(true);
			});
		});

		describe('showMenu', () => {
			it('should return false when lifetimeExp < 50', () => {
				const game = new GameBuilder().withLifetimeExp(25).build();
				expect(game.showMenu()).toBe(false);
			});

			it('should return true when lifetimeExp >= 50', () => {
				const game = new GameBuilder().withLifetimeExp(50).build();
				expect(game.showMenu()).toBe(true);
			});
		});

		describe('showUpgrades', () => {
			it('should return false when lifetimeExp < 50', () => {
				const game = new GameBuilder().withLifetimeExp(25).build();
				expect(game.showUpgrades()).toBe(false);
			});

			it('should return true when lifetimeExp >= 50 (stat status does not affect page visibility)', () => {
				const game = new GameBuilder()
					.withLifetimeExp(50)
					.withStats({ strength: 1, agility: 1, willpower: 1, endurance: 1 })
					.build();
				expect(game.showUpgrades()).toBe(true);
			});

			it('should return true when lifetimeExp >= 50 even with stats locked', () => {
				const game = new GameBuilder().withLifetimeExp(50).build();
				expect(game.showUpgrades()).toBe(true);
			});
		});

		describe('showTraining', () => {
			it('should return false for level 1', () => {
				const game = new GameBuilder().withLevel(1).build();
				expect(game.showTraining()).toBe(false);
			});

			it('should return true for level 2', () => {
				const game = new GameBuilder().withLevel(2).build();
				expect(game.showTraining()).toBe(true);
			});

			it('should return true for higher levels', () => {
				const game = new GameBuilder().withLevel(5).build();
				expect(game.showTraining()).toBe(true);
			});
		});

		describe('showStats', () => {
			it('should return false for level 1', () => {
				const game = new GameBuilder().withLevel(1).build();
				expect(game.showStats()).toBe(false);
			});

			it('should return false for level 2', () => {
				const game = new GameBuilder().withLevel(2).build();
				expect(game.showStats()).toBe(false);
			});

			it('should return true for level 3', () => {
				const game = new GameBuilder().withLevel(3).build();
				expect(game.showStats()).toBe(true);
			});

			it('should return true for higher levels', () => {
				const game = new GameBuilder().withLevel(5).build();
				expect(game.showStats()).toBe(true);
			});
		});

		describe('showMeditation', () => {
			// 0013 §8: hidden until its retreat unlock exists; the old stat unlock is gone
			it('stays hidden even with every physical stat high', () => {
				const game = new GameBuilder()
					.withLevel(5)
					.withStats({ strength: 25, agility: 25, willpower: 25, endurance: 25 })
					.build();
				expect(game.showMeditation()).toBe(false);
			});
		});

		describe('showAdventure', () => {
			it('should return false when level < 4', () => {
				const game = new GameBuilder().withLevel(3).build();
				expect(game.showAdventure()).toBe(false);
			});

			it('should return true when level >= 4 and all stats unlocked', () => {
				const game = new GameBuilder()
					.withLevel(4)
					.withStats({ strength: 1, agility: 1, willpower: 1, endurance: 1 })
					.build();
				expect(game.showAdventure()).toBe(true);
			});

			it('waits at level 4 while a stat is untrained, on the first journey only', () => {
				const game = new GameBuilder()
					.withLevel(4)
					.withStats({ strength: 9, agility: 1, willpower: 1 })
					.build();
				expect(game.showAdventure()).toBe(false);
				expect(game.showAdventureTeaser()).toBe(true);
				game.retreatCount = 1;
				expect(game.showAdventure()).toBe(true);
				expect(game.showAdventureTeaser()).toBe(false);
			});

			it('stays open once adventure is unlocked, whatever the stats (old saves)', () => {
				const game = new GameBuilder().withLevel(4).build();
				game.adventureModeUnlocked = true;
				expect(game.showAdventure()).toBe(true);
				expect(game.showAdventureTeaser()).toBe(false);
			});

			it('should return true for higher levels with all stats unlocked', () => {
				const game = new GameBuilder()
					.withLevel(5)
					.withStats({ strength: 1, agility: 1, willpower: 1, endurance: 1 })
					.build();
				expect(game.showAdventure()).toBe(true);
			});
		});
	});

	describe('Idle Action System', () => {
		describe('startIdleAction', () => {
			it('should not crash when starting studying action', () => {
				const game = new GameBuilder().withExp(1000).build();

				// Should not throw
				expect(() => game.startIdleAction('studying', 'research')).not.toThrow();
			});

			it('should return boolean result', () => {
				const game = new GameBuilder().withExp(100000).withLevel(10).build();

				const result = game.startIdleAction('studying', 'research');

				// Should return boolean (either true or false)
				expect(typeof result).toBe('boolean');
			});

			it('should return false when insufficient exp', () => {
				const game = new GameBuilder().withExp(0).build();

				const result = game.startIdleAction('studying', 'research');

				expect(result).toBe(false);
			});
		});

		describe('stopIdleAction', () => {
			it('should not crash when stopping an action', () => {
				const game = new GameBuilder().withExp(1000).build();
				game.startIdleAction('studying', 'research');

				// Should not throw
				expect(() => game.stopIdleAction('studying', 'research')).not.toThrow();
			});

			it('should not crash when stopping non-existent action', () => {
				const game = new GameBuilder().withExp(1000).build();

				// Should not throw
				expect(() => game.stopIdleAction('studying', 'research')).not.toThrow();
			});
		});

		describe('updateIdleActions', () => {
			it('should not crash when called', () => {
				const game = new GameBuilder().withExp(1000).build();
				game.startIdleAction('studying', 'research');

				// Should not throw
				expect(() => game.updateIdleActions()).not.toThrow();
			});

			it('should not crash when no actions active', () => {
				const game = new GameBuilder().withExp(1000).build();

				// Should not throw
				expect(() => game.updateIdleActions()).not.toThrow();
			});
		});
	});

	describe('Save/Load Delegation Methods', () => {
		describe('saveToLocalStorage', () => {
			it('should delegate to SaveManager', () => {
				const game = new GameBuilder().withExp(100).build();

				// Should not throw
				expect(() => game.saveToLocalStorage()).not.toThrow();
			});
		});

		describe('loadFromLocalStorage', () => {
			it('should delegate to SaveManager', () => {
				const game = new GameBuilder().build();

				// Returns boolean
				const result = game.loadFromLocalStorage();
				expect(typeof result).toBe('boolean');
			});
		});

		describe('autoSave', () => {
			it('should delegate to SaveManager', () => {
				const game = new GameBuilder().withExp(100).build();

				// Should not throw
				expect(() => game.autoSave()).not.toThrow();
			});
		});
	});

	describe('Hard Reset', () => {
		it('should reset all game state to defaults', () => {
			const game = new GameBuilder()
				.withLevel(5)
				.withExp(1000000)
				.withLifetimeExp(1000000)
				.withUpgrade('discipline', 3)
				.withStats({ strength: 10, agility: 8, intelligence: 6, wisdom: 4 })
				.build();

			game.adventureModeUnlocked = true;
			game.meditationUnlocked = true;

			game.hardReset(false);

			expect(game.name).toBe('A Stranger');
			expect(game.exp).toBe(0);
			expect(game.lifetimeExp).toBe(0);
			expect(game.level).toBe(1);
			expect(game.clickMultiplier).toBe(1.0);
			expect(game.stats.strength).toBe(0);
			expect(game.stats.agility).toBe(0);
			expect(game.stats.intelligence).toBe(0);
			expect(game.stats.wisdom).toBe(0);
			expect(game.adventureModeUnlocked).toBe(false);
			expect(game.meditationUnlocked).toBe(false);
			expect(game.upgrades['discipline'].currentLevel).toBe(0);
		});

		it('should preserve name when preserveName=true', () => {
			const game = new GameBuilder().withLevel(5).withExp(1000000).build();
			game.name = 'TestPlayer';

			game.hardReset(true);

			expect(game.name).toBe('TestPlayer');
			expect(game.exp).toBe(0); // Everything else reset
		});

		it('should reset name to "A Stranger" when preserveName=false', () => {
			const game = createTestGame();
			game.name = 'OldPlayer';

			game.hardReset(false);

			expect(game.name).toBe('A Stranger');
		});

		it('leaves the game exactly as a new one', () => {
			// The actions' `lastUpdate` is the time they were made
			vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
			const saved = (game: Game) => JSON.parse(game.exportSave()).gameState;
			const game = new Game();
			const played = JSON.parse(readFileSync('playtest/gear/06-full-wardrobe.json', 'utf8'));
			expect(game.importSave(JSON.stringify(played)).success).toBe(true);
			expect(game.level).toBeGreaterThan(1);
			game.retreatCount = 2;
			game.knowledge.ensureEarned(5);
			expect(game.knowledge.buy('levels')).toBe(true);
			expect(game.knowledge.plan({ fights: 1 })).toBe(true);

			game.hardReset(false);

			expect(saved(game)).toEqual(saved(new Game()));
			expect(game.clickMultiplier).toBe(new Game().clickMultiplier);
			expect(game.getLevelCap()).toBe(new Game().getLevelCap());
			vi.restoreAllMocks();
		});

		it('forgets past runs and the session totals', () => {
			const game = new GameBuilder().withLevel(5).withExp(1e15).build();
			game.setStats({ ...game.stats, strength: 60, agility: 60, willpower: 60, endurance: 60 });
			game.adventureModeUnlocked = true;
			game.purchaseUpgrade('discipline');
			expect(game.startAdventure('zone-1/area-1')).toBe(true);
			for (let i = 0; i < 5000 && !game.adventure.getPastRuns().length; i++)
				game.adventure.advance(1);
			expect(game.adventure.getPastRuns().length).toBeGreaterThan(0);

			game.hardReset(false);

			expect(game.adventure.getPastRuns()).toEqual([]);
			for (const [key, total] of Object.entries(game.getSessionLog())) expect(total, key).toBe(0);
		});

		it('should reinitialize all managers', () => {
			const game = new GameBuilder().withUpgrade('discipline', 5).build();

			game.hardReset(false);

			// Upgrades should be reset
			expect(game.upgrades['discipline'].currentLevel).toBe(0);

			// Should be able to purchase upgrades (managers working)
			game.exp = 100000;
			const result = game.purchaseUpgrade('discipline');
			expect(result).toBe(true);
			expect(game.upgrades['discipline'].currentLevel).toBe(1);
		});
	});
	describe('Discipline-type multipliers', () => {
		it('multiplies Discipline and Breakthrough across click, idle and Research reward', () => {
			const game = new GameBuilder()
				.withUpgrade('discipline', 2)
				.withUpgrade('breakthrough', 1)
				.build();
			const plain = new GameBuilder().build();

			expect(game.getDisciplineMultiplier()).toBe(12); // 2^2 * 3
			expect(game.clickMultiplier).toBeCloseTo(plain.clickMultiplier * 12);
			expect(game.idleExpRate).toBeCloseTo(plain.idleExpRate * 12);
			expect(game.getRuminateReward()).toBe(plain.getRuminateReward() * 12);
		});

		it('applies LEVEL_POWER_MULTIPLIER to the displayed Research reward', () => {
			const game = new GameBuilder().withLevel(3).build();
			expect(game.getRuminateReward()).toBe(10 * Math.pow(LEVEL_POWER_MULTIPLIER, 2));
		});

		it('keeps Discipline at 2x per level', () => {
			expect(new GameBuilder().withUpgrade('discipline', 3).build().getDisciplineMultiplier()).toBe(
				8
			);
		});
	});

	describe('Special upgrades listing', () => {
		it('lists Breakthrough and Settled Mind at level 0 in the special category', () => {
			const ids = new GameBuilder()
				.build()
				.getUpgradesByCategory('special')
				.map((u) => u.id);
			expect(ids).toEqual(expect.arrayContaining(['discipline', 'breakthrough', 'settled-mind']));
		});
	});

	describe('Old saves and new special upgrades', () => {
		it('loads a save without breakthrough or settled-mind with both at level 0', () => {
			// Build a real save, then strip the new ids to mimic a pre-change save
			const source = new GameBuilder().withUpgrade('discipline', 2).build();
			const save = JSON.parse(source.exportSave());
			delete save.gameState.upgrades['breakthrough'];
			delete save.gameState.upgrades['settled-mind'];

			const game = createTestGame();
			const result = game.importSave(JSON.stringify(save));

			expect(result.success).toBe(true);
			expect(game.upgrades['breakthrough'].currentLevel).toBe(0);
			expect(game.upgrades['settled-mind'].currentLevel).toBe(0);
			expect(game.upgrades['discipline'].currentLevel).toBe(2);
		});
	});

	describe('Second Wind (0012 §27)', () => {
		it('multiplies stat EXP once owned', () => {
			const without = new GameBuilder().withLevel(5).build();
			const owned = new GameBuilder().withLevel(5).withUpgrade('second-wind', 1).build();
			const factor = owned.upgrades['second-wind'].effectValue;
			expect(factor).toBeGreaterThan(1);
			expect(owned.getStatGainMultiplierPercent()).toBeCloseTo(
				without.getStatGainMultiplierPercent() * factor
			);
		});

		it('stacks on top of the additive stat EXP bonuses', () => {
			const game = new GameBuilder()
				.withLevel(5)
				.withUpgrade('studying-mastery', 4)
				.withUpgrade('second-wind', 1)
				.build();
			const additive = new GameBuilder()
				.withLevel(5)
				.withUpgrade('studying-mastery', 4)
				.build()
				.getStatGainMultiplierPercent();
			expect(game.getStatGainMultiplierPercent()).toBeCloseTo(
				additive * game.upgrades['second-wind'].effectValue
			);
		});

		it('is a level 5 special upgrade', () => {
			const sw = new GameBuilder().build().upgrades['second-wind'];
			expect(sw.category).toBe('special');
			expect(sw.minLevel).toBe(5);
			expect(sw.maxLevel).toBe(1);
		});

		it('loads a save from before Second Wind with it at level 0', () => {
			const save = JSON.parse(new GameBuilder().withLevel(5).build().exportSave());
			delete save.gameState.upgrades['second-wind'];
			const game = createTestGame();
			expect(game.importSave(JSON.stringify(save)).success).toBe(true);
			expect(game.upgrades['second-wind'].currentLevel).toBe(0);
		});
	});

	describe('Settled Mind (idleFocus top-up)', () => {
		beforeEach(() => vi.useFakeTimers());
		afterEach(() => vi.useRealTimers());

		/** Completes one Research cycle and returns the EXP gained during the update */
		function completeResearch(game: Game): number {
			const action = game.studyingActions['study-research'];
			vi.advanceTimersByTime(action.duration + 100);
			const before = game.exp;
			game.updateIdleActions();
			return game.exp - before;
		}

		function focusedGame(owned = true): Game {
			const game = new GameBuilder().withUpgrade('settled-mind', owned ? 1 : 0).build();
			game.startIdleAction('studying', 'study-research');
			return game;
		}

		it('pays 2x the reward with no clicks', () => {
			const game = focusedGame();
			const reward = game.getRuminateReward();
			expect(completeResearch(game)).toBe(reward * 2);
		});

		it('keeps the total at 2x when clicks are below the top-up', () => {
			const game = focusedGame();
			const reward = game.getRuminateReward();
			game.addClickExp(reward * 0.4);
			const gained = completeResearch(game);
			expect(gained + reward * 0.4).toBeCloseTo(reward * 2);
		});

		it('pays no bonus when clicks exceed the top-up', () => {
			const game = focusedGame();
			const reward = game.getRuminateReward();
			game.addClickExp(reward * 5);
			expect(completeResearch(game)).toBe(reward);
		});

		it('resets the accumulator after a completion', () => {
			const game = focusedGame();
			const reward = game.getRuminateReward();
			game.addClickExp(reward * 5);
			completeResearch(game);
			expect(completeResearch(game)).toBe(reward * 2);
		});

		it('does nothing when the upgrade is not owned', () => {
			const game = focusedGame(false);
			const reward = game.getRuminateReward();
			expect(completeResearch(game)).toBe(reward);
		});

		it('does not persist the accumulator', () => {
			const game = focusedGame();
			game.addClickExp(123);
			expect(game.exportSave()).not.toContain('clickExpSinceResearch');
		});

		it('reports isFocused only after a click-free cycle with no clicks since', () => {
			const game = focusedGame();
			expect(game.isFocused()).toBe(false); // no full cycle yet
			completeResearch(game);
			expect(game.isFocused()).toBe(true);
			game.addClickExp(1);
			expect(game.isFocused()).toBe(false);
		});

		it('never reports isFocused when not owned', () => {
			const game = focusedGame(false);
			completeResearch(game);
			expect(game.isFocused()).toBe(false);
		});
	});
});

describe('hasAvailableUpgrades (navbar badge)', () => {
	// Isolate upgrade purchasability from level-up affordability
	function richGame(stats: {
		strength: number;
		agility: number;
		willpower: number;
		endurance: number;
	}) {
		const game = new GameBuilder().withLevel(99).withExp(1e30).withStats(stats).build();
		vi.spyOn(game, 'canLevelUp').mockReturnValue(false);
		return game;
	}
	const noStats = { strength: 0, agility: 0, willpower: 0, endurance: 0 };
	const allStats = { strength: 1, agility: 1, willpower: 1, endurance: 1 };

	it('is true when level up is affordable', () => {
		const game = richGame(noStats);
		vi.mocked(game.canLevelUp).mockReturnValue(true);
		for (const u of Object.values(game.upgrades)) u.currentLevel = u.maxLevel;
		expect(game.hasAvailableUpgrades()).toBe(true);
	});

	it('is false when every affordable upgrade is maxed', () => {
		const game = richGame(allStats);
		for (const u of Object.values(game.upgrades)) u.currentLevel = u.maxLevel;
		expect(game.hasAvailableUpgrades()).toBe(false);
	});

	it('is false when nothing is affordable', () => {
		const game = richGame(allStats);
		game.exp = 0;
		expect(game.hasAvailableUpgrades()).toBe(false);
	});

	it('ignores Studying upgrades until all stats are unlocked', () => {
		const game = richGame(noStats);
		for (const u of Object.values(game.upgrades)) {
			if (u.category !== 'studying') u.currentLevel = u.maxLevel;
		}
		expect(game.hasAvailableUpgrades()).toBe(false);

		const unlocked = richGame(allStats);
		for (const u of Object.values(unlocked.upgrades)) {
			if (u.category !== 'studying') u.currentLevel = u.maxLevel;
		}
		expect(unlocked.hasAvailableUpgrades()).toBe(true);
	});
});

describe('getAffordableCountByCategory (accordion header counts)', () => {
	const allStats = { strength: 1, agility: 1, willpower: 1, endurance: 1 };
	const noStats = { strength: 0, agility: 0, willpower: 0, endurance: 0 };

	it('is empty when nothing is affordable', () => {
		const game = new GameBuilder().withLevel(99).withExp(0).withStats(allStats).build();
		expect(game.getAffordableCountByCategory()).toEqual({});
	});

	it('counts affordable upgrades per category and skips maxed ones', () => {
		const game = new GameBuilder().withLevel(99).withExp(1e30).withStats(allStats).build();
		const expected = (cat: string) =>
			Object.values(game.upgrades).filter((u) => u.category === cat).length;
		const counts = game.getAffordableCountByCategory();
		expect(counts.click).toBe(expected('click'));
		expect(counts.research).toBe(expected('research'));

		for (const u of Object.values(game.upgrades)) {
			if (u.category === 'click') u.currentLevel = u.maxLevel;
		}
		const after = game.getAffordableCountByCategory();
		expect(after.click).toBeUndefined();
		expect(after.research).toBe(expected('research'));
	});

	it('ignores Studying until all stats are unlocked', () => {
		const locked = new GameBuilder().withLevel(99).withExp(1e30).withStats(noStats).build();
		expect(locked.getAffordableCountByCategory().studying).toBeUndefined();

		const unlocked = new GameBuilder().withLevel(99).withExp(1e30).withStats(allStats).build();
		expect(unlocked.getAffordableCountByCategory().studying).toBeGreaterThan(0);
	});
});

describe('getUnlockedStatCount (Studying upgrades teaser)', () => {
	it('counts physical stats at level 1+', () => {
		expect(new GameBuilder().build().getUnlockedStatCount()).toBe(0);
		const game = new GameBuilder().withStats({ strength: 3, agility: 1 }).build();
		expect(game.getUnlockedStatCount()).toBe(2);
		expect(game.areAllStatsUnlocked()).toBe(false);
	});

	it('reaches 4 exactly when all stats are unlocked', () => {
		const game = new GameBuilder()
			.withStats({ strength: 1, agility: 1, willpower: 1, endurance: 1 })
			.build();
		expect(game.getUnlockedStatCount()).toBe(4);
		expect(game.areAllStatsUnlocked()).toBe(true);
	});
});

describe('Game.nextGoal', () => {
	const stats5 = { strength: 5, agility: 5, willpower: 5, endurance: 5 };

	it('is null before stat training opens', () => {
		expect(new GameBuilder().withLevel(2).build().nextGoal()).toBeNull();
	});

	it("points at the '?' page from level 3, even with every stat already high", () => {
		expect(new GameBuilder().withLevel(3).build().nextGoal()).toBe('adventure');
		const game = new GameBuilder().withLevel(3).withStats(stats5).build();
		expect(game.nextGoal()).toBe('adventure');
		// Level 4 is a requirement of its own
		expect(game.adventureUnlockCue()).toBeNull();
		expect(game.unlockAdventureMode()).toBe(false);
		game.level = 4;
		expect(game.adventureUnlockCue()).toBe('green');
		expect(game.unlockAdventureMode()).toBe(true);
	});

	it("is 'adventure' once Adventure appears and the stats are short", () => {
		expect(new GameBuilder().withLevel(4).build().nextGoal()).toBe('adventure');
	});

	it('stays adventure while any one stat is below the requirement', () => {
		const game = new GameBuilder()
			.withLevel(6)
			.withStats({ ...stats5, endurance: 4 })
			.build();
		expect(game.nextGoal()).toBe('adventure');
	});

	it('is null once all four stats meet the requirement (Adventure is actionable)', () => {
		const game = new GameBuilder().withLevel(6).withStats(stats5).build();
		expect(game.nextGoal()).toBeNull();
	});

	it('is null once Adventure Mode is unlocked, even with low stats', () => {
		const game = new GameBuilder().withLevel(6).build();
		game.adventureModeUnlocked = true;
		expect(game.nextGoal()).toBeNull();
	});
});

describe('study blocked state', () => {
	const cost = (g: Game) => g.getStatStudyingCost('strength');

	it('research is never unstartable or blocked', () => {
		const game = new GameBuilder().withExp(0).build();
		const research = game.studyingActions['study-research'];
		research.isActive = true;
		research.progress = 1;
		expect(game.isStudyUnstartable('study-research')).toBe(false);
		expect(game.isStudyBlocked('study-research')).toBe(false);
	});

	it('unknown action is not blocked', () => {
		const game = createTestGame();
		expect(game.isStudyUnstartable('nope')).toBe(false);
		expect(game.isStudyBlocked('nope')).toBe(false);
	});

	it('is unstartable when EXP is below the stat cost, but not blocked while idle', () => {
		const game = new GameBuilder().withLevel(5).withExp(0).build();
		expect(game.isStudyUnstartable('study-athletics')).toBe(true);
		expect(game.isStudyBlocked('study-athletics')).toBe(false);
	});

	it('is startable when EXP covers the cost', () => {
		const game = new GameBuilder().withLevel(5).build();
		game.exp = cost(game);
		expect(game.isStudyUnstartable('study-athletics')).toBe(false);
	});

	it('is blocked only when active, full and unaffordable', () => {
		const game = new GameBuilder().withLevel(5).withExp(0).build();
		const action = game.studyingActions['study-athletics'];
		action.isActive = true;
		action.progress = 0.5;
		expect(game.isStudyBlocked('study-athletics')).toBe(false);
		action.progress = 0.99;
		expect(game.isStudyBlocked('study-athletics')).toBe(true);
		game.exp = cost(game);
		expect(game.isStudyBlocked('study-athletics')).toBe(false);
	});

	it('is unstartable and blocked at the stat cap even with plentiful EXP', () => {
		const game = new GameBuilder().withLevel(5).withRichState().build();
		game.setStats({ ...game.stats, strength: game.getMaxStatLevel('strength') });
		const action = game.studyingActions['study-athletics'];
		action.isActive = true;
		action.progress = 1;
		expect(game.isStudyUnstartable('study-athletics')).toBe(true);
		expect(game.isStudyBlocked('study-athletics')).toBe(true);
	});
});
