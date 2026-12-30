/**
 * Tests for the config loader module
 * Validates YAML parsing and Zod schema validation
 */

import { describe, it, expect } from 'vitest';
import {
	loadBalance,
	loadBalanceFromData,
	loadUpgrades,
	loadUpgradesFromData
} from '#lib/config/config-loader.ts';
import { LEVEL_CAP } from '#lib/constants/game.ts';
import { ACT_1, PERSONAS, runPersona } from '#lib/sim/index.ts';

describe('Config Loader', () => {
	describe('loadUpgrades', () => {
		it('should load upgrade definitions from YAML', () => {
			const upgrades = loadUpgrades();

			// Should return an object with upgrade definitions
			expect(upgrades).toBeDefined();
			expect(typeof upgrades).toBe('object');

			// Should have all 19 upgrades (4 click + 5 research + 6 studying + 4 special)
			expect(Object.keys(upgrades)).toHaveLength(19);
		});

		it('should load all click category upgrades', () => {
			const upgrades = loadUpgrades();

			expect(upgrades['click-power']).toBeDefined();
			expect(upgrades['critical-clicks']).toBeDefined();
			expect(upgrades['devastating-click']).toBeDefined();
			expect(upgrades['click-mastery']).toBeDefined();

			// Verify category
			expect(upgrades['click-power'].category).toBe('click');
		});

		it('should load all research category upgrades', () => {
			const upgrades = loadUpgrades();

			expect(upgrades['research-power']).toBeDefined();
			expect(upgrades['research-speed']).toBeDefined();
			expect(upgrades['focus-flow']).toBeDefined();
			expect(upgrades['intense-thoughts']).toBeDefined();
			expect(upgrades['research-mastery']).toBeDefined();

			// Verify category
			expect(upgrades['research-power'].category).toBe('research');
		});

		it('should load all studying category upgrades', () => {
			const upgrades = loadUpgrades();

			expect(upgrades['studying-power']).toBeDefined();
			expect(upgrades['studying-speed']).toBeDefined();
			expect(upgrades['studying-efficiency']).toBeDefined();
			expect(upgrades['perfect-form']).toBeDefined();
			expect(upgrades['devastating-studying']).toBeDefined();
			expect(upgrades['studying-mastery']).toBeDefined();

			// Verify category
			expect(upgrades['studying-power'].category).toBe('studying');
		});

		it('should load special category upgrades', () => {
			const upgrades = loadUpgrades();

			expect(upgrades['discipline']).toBeDefined();
			expect(upgrades['discipline'].category).toBe('special');
		});

		it('should have valid upgrade properties', () => {
			const upgrades = loadUpgrades();
			const clickPower = upgrades['click-power'];

			expect(clickPower.id).toBe('click-power');
			expect(clickPower.name).toBe('click power');
			expect(clickPower.description).toBeDefined();
			expect(clickPower.effect).toBeDefined();
			expect(clickPower.baseCost).toBeGreaterThan(0);
			expect(clickPower.costMultiplier).toBeGreaterThan(0);
			expect(clickPower.maxLevel).toBeGreaterThan(0);
			expect(clickPower.effectType).toBe('clickMultiplier');
			expect(clickPower.effectValue).toBeGreaterThan(0);
		});

		it('should have correct discipline upgrade values', () => {
			const upgrades = loadUpgrades();
			const discipline = upgrades['discipline'];

			expect(discipline.baseCost).toBe(10000);
			expect(discipline.costMultiplier).toBe(10);
			expect(discipline.maxLevel).toBe(60);
			expect(discipline.effectType).toBe('discipline');
			expect(discipline.effectValue).toBe(2.0);
		});
	});

	describe('loadUpgradesFromData', () => {
		it('should validate correct upgrade data', () => {
			const validData = {
				'test-upgrade': {
					id: 'test-upgrade',
					name: 'Test Upgrade',
					description: 'A test upgrade',
					effect: '+1 test per level',
					baseCost: 100,
					costMultiplier: 1.5,
					maxLevel: 10,
					category: 'click',
					effectType: 'clickMultiplier',
					effectValue: 1
				}
			};

			const result = loadUpgradesFromData(validData);
			expect(result['test-upgrade']).toBeDefined();
			expect(result['test-upgrade'].name).toBe('Test Upgrade');
		});

		it('should reject invalid upgrade data (missing required field)', () => {
			const invalidData = {
				'test-upgrade': {
					id: 'test-upgrade',
					name: 'Test Upgrade'
					// Missing other required fields
				}
			};

			expect(() => loadUpgradesFromData(invalidData)).toThrow(/invalid upgrade configuration/);
		});

		it('should reject invalid upgrade data (wrong type)', () => {
			const invalidData = {
				'test-upgrade': {
					id: 'test-upgrade',
					name: 'Test Upgrade',
					description: 'A test upgrade',
					effect: '+1 test per level',
					baseCost: -100, // Negative cost (invalid)
					costMultiplier: 1.5,
					maxLevel: 10,
					category: 'click',
					effectType: 'clickMultiplier',
					effectValue: 1
				}
			};

			expect(() => loadUpgradesFromData(invalidData)).toThrow(/invalid upgrade configuration/);
		});

		it('should reject invalid category', () => {
			const invalidData = {
				'test-upgrade': {
					id: 'test-upgrade',
					name: 'Test Upgrade',
					description: 'A test upgrade',
					effect: '+1 test per level',
					baseCost: 100,
					costMultiplier: 1.5,
					maxLevel: 10,
					category: 'invalid-category', // Invalid category
					effectType: 'clickMultiplier',
					effectValue: 1
				}
			};

			expect(() => loadUpgradesFromData(invalidData)).toThrow(/invalid upgrade configuration/);
		});

		it('should reject invalid effectType', () => {
			const invalidData = {
				'test-upgrade': {
					id: 'test-upgrade',
					name: 'Test Upgrade',
					description: 'A test upgrade',
					effect: '+1 test per level',
					baseCost: 100,
					costMultiplier: 1.5,
					maxLevel: 10,
					category: 'click',
					effectType: 'invalidEffect', // Invalid effect type
					effectValue: 1
				}
			};

			expect(() => loadUpgradesFromData(invalidData)).toThrow(/invalid upgrade configuration/);
		});

		it('should accept optional minLevel field', () => {
			const validData = {
				'test-upgrade': {
					id: 'test-upgrade',
					name: 'Test Upgrade',
					description: 'A test upgrade',
					effect: '+1 test per level',
					baseCost: 100,
					costMultiplier: 1.5,
					maxLevel: 10,
					category: 'click',
					effectType: 'clickMultiplier',
					effectValue: 1,
					minLevel: 5
				}
			};

			const result = loadUpgradesFromData(validData);
			expect(result['test-upgrade'].minLevel).toBe(5);
		});
	});
});

describe('Balance config (design 0002 step 1 / 0014 section 6)', () => {
	// Pins every balance number: changing balance.yaml on purpose means
	// updating this snapshot in the same commit, so drift is never silent.
	it('loads the pinned Act I numbers', () => {
		expect(loadBalance()).toEqual({
			unlocks: {
				header: 10,
				menu: 50,
				upgrades: 50,
				trainingLevel: 2,
				statsLevel: 3,
				statTrainingLevel: 3,
				adventureGoalLevel: 4,
				upgradePreviewLevel: 2,
				versionNoticeLevel: 2
			},
			story: { buttonDelay: 3000, repeatButtonDelays: [1000, 0], settingRetreats: 3 },
			levels: {
				baseCost: 1000,
				costMultiplier: 1000,
				powerMultiplier: 10,
				cap: 5,
				retreatCapGain: 1,
				retreatRevealRuns: 5,
				retreatRevealKills: 75
			},
			stats: {
				adventureRequirement: 5,
				expBase: 100,
				expGrowth: 1.5,
				expRounding: 5,
				studyingCostBase: 100000,
				studyingCostExponent: 1.3,
				levelsPerCharacterLevel: 5,
				minCharacterLevel: 3
			},
			actions: {
				studying: { baseCost: 10, reward: 25, baseDuration: 15000 },
				ruminate: { baseReward: 10, baseDuration: 15000, minDuration: 100 },
				meditationDisassociate: { cost: 100, duration: 30000 }
			},
			crit: { baseDamage: 0.5, chanceCap: 0.25, damageCap: 1.5 }
		});
	});

	it('pins a seeded sim result so a balance drift fails here', () => {
		const holder = PERSONAS.find((p) => p.id === 'holder')!;
		const r = runPersona(holder, ACT_1, { until: (g) => g.level >= 2, maxSeconds: 600 });
		expect(r.endReason).toBe('done');
		expect(r.milestones['level:2'].seconds).toBe(54);
	});

	it('names the bad path when a value is invalid', () => {
		const bad = structuredClone(loadBalance());
		bad.levels.baseCost = -1;
		expect(() => loadBalanceFromData(bad)).toThrow(
			/invalid balance configuration: levels\.baseCost/
		);
	});

	it('rejects missing sections and unknown keys', () => {
		const { crit: _crit, ...missing } = loadBalance();
		expect(() => loadBalanceFromData(missing)).toThrow(
			'invalid balance configuration: crit: Invalid input: expected object'
		);
		const extra = { ...loadBalance(), typo: 1 };
		expect(() => loadBalanceFromData(extra)).toThrow(
			'invalid balance configuration: (root): Unrecognized key: "typo"'
		);
	});

	it('rejects a level cap that is not a positive whole number', () => {
		for (const cap of [0, -1, 2.5]) {
			const bad = structuredClone(loadBalance());
			bad.levels.cap = cap;
			expect(() => loadBalanceFromData(bad)).toThrow(/levels\.cap/);
		}
	});

	it('feeds the act-1 sim phase its level cap from the same constant', () => {
		expect(ACT_1.levelCap).toBe(LEVEL_CAP);
		expect(LEVEL_CAP).toBe(loadBalance().levels.cap);
	});

	it('rejects a crit chance cap above 1', () => {
		const bad = structuredClone(loadBalance());
		bad.crit.chanceCap = 2;
		expect(() => loadBalanceFromData(bad)).toThrow(/crit\.chanceCap/);
	});
});
