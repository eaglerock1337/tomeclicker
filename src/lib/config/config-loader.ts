/**
 * Configuration loader for game balance and upgrade definitions
 * Loads YAML config files and validates them with Zod schemas
 */

import { z } from 'zod';
import adventureYaml from './adventure.yaml';
import apUpgradesYaml from './ap-upgrades.yaml';
import balanceYaml from './balance.yaml';
import upgradesYaml from './upgrades.yaml';

// Zod schema for upgrade definitions
const UpgradeConfigSchema = z.object({
	id: z.string(),
	name: z.string(),
	description: z.string(),
	effect: z.string(),
	baseCost: z.number().positive(),
	costMultiplier: z.number().positive(),
	maxLevel: z.number().int().positive(),
	category: z.enum(['click', 'research', 'studying', 'special']),
	effectType: z.enum([
		'clickMultiplier',
		'clickCrit',
		'clickCritDamage',
		'clickMultiplierPercent',
		'researchSpeed',
		'researchPower',
		'researchCrit',
		'researchCritDamage',
		'researchMultiplierPercent',
		'studyingSpeed',
		'studyingEfficiency',
		'statGain',
		'statGainPercent',
		'statGainMultiplier',
		'studyingCrit',
		'studyingCritDamage',
		'levelUp',
		'discipline',
		'critChance',
		'critDamage',
		'globalIdleSpeed',
		'idleExp',
		'idleFocus',
		'autoResearch',
		'studyingCost'
	]),
	effectValue: z.number(),
	minLevel: z.number().int().positive().optional()
});

// Type inference from Zod schema
export type UpgradeConfig = z.infer<typeof UpgradeConfigSchema>;

// Schema for the entire upgrades YAML file
const UpgradesFileSchema = z.record(z.string(), UpgradeConfigSchema);

/**
 * Loads and validates upgrade definitions from parsed YAML data
 * @param yamlData - Parsed YAML data object
 * @returns Validated upgrade configurations indexed by ID
 * @throws {Error} If validation fails
 */
export function loadUpgradesFromData(yamlData: unknown): Record<string, UpgradeConfig> {
	try {
		// Validate against schema
		const validated = UpgradesFileSchema.parse(yamlData);
		return validated;
	} catch (error) {
		if (error instanceof z.ZodError) {
			throw new Error(
				`invalid upgrade configuration: ${error.issues.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
				{ cause: error }
			);
		}
		throw new Error(`failed to load upgrades: ${error}`, { cause: error });
	}
}

/**
 * Loads upgrade definitions from the bundled YAML file
 * Uses Rollup YAML plugin to import and parse at build time
 * This makes it work synchronously in both dev and production
 */
export function loadUpgrades(): Record<string, UpgradeConfig> {
	return loadUpgradesFromData(upgradesYaml);
}

const positive = z.number().positive();
const positiveInt = z.number().int().positive();

// strict() so a typo'd key fails loudly instead of silently using nothing
const BalanceSchema = z
	.object({
		unlocks: z
			.object({
				header: positive,
				menu: positive,
				upgrades: positive,
				trainingLevel: positiveInt,
				statsLevel: positiveInt,
				statTrainingLevel: positiveInt,
				adventureGoalLevel: positiveInt,
				upgradePreviewLevel: positiveInt,
				versionNoticeLevel: positiveInt
			})
			.strict(),
		story: z
			.object({
				buttonDelay: z.number().min(0),
				repeatButtonDelays: z.array(z.number().min(0)).min(1)
			})
			.strict(),
		levels: z
			.object({
				baseCost: positive,
				costMultiplier: positive,
				powerMultiplier: positive,
				cap: positiveInt,
				retreatCapGain: positiveInt,
				retreatRevealRuns: positiveInt,
				retreatRevealKills: positiveInt
			})
			.strict(),
		stats: z
			.object({
				adventureRequirement: positiveInt,
				expBase: positive,
				expGrowth: positive,
				expRounding: positiveInt,
				studyingCostBase: positive,
				studyingCostExponent: positive,
				levelsPerCharacterLevel: positiveInt,
				minCharacterLevel: positiveInt
			})
			.strict(),
		actions: z
			.object({
				studying: z
					.object({ baseCost: positive, reward: positive, baseDuration: positive })
					.strict(),
				ruminate: z
					.object({ baseReward: positive, baseDuration: positive, minDuration: positive })
					.strict(),
				meditationDisassociate: z.object({ cost: positive, duration: positive }).strict()
			})
			.strict(),
		crit: z
			.object({
				baseDamage: positive,
				chanceCap: z.number().positive().max(1),
				damageCap: positive
			})
			.strict()
	})
	.strict();

export type BalanceConfig = z.infer<typeof BalanceSchema>;

/**
 * Validates parsed balance YAML
 * @throws {Error} naming each bad path if validation fails
 */
export function loadBalanceFromData(yamlData: unknown): BalanceConfig {
	const result = BalanceSchema.safeParse(yamlData);
	if (!result.success) {
		throw new Error(
			`invalid balance configuration: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return result.data;
}

/** Loads the bundled balance.yaml */
export function loadBalance(): BalanceConfig {
	return loadBalanceFromData(balanceYaml);
}

/** Weapon kinds (0023): what a hand weapon is, beyond its stats. */
export const WEAPON_KINDS = ['heavy', 'normal', 'light'] as const;
export type WeaponKindId = (typeof WEAPON_KINDS)[number];
/**
 * Damage elements an item can add to a hit (0024 §6). A label only for now: the damage is
 * ordinary until elements get rules of their own (0008).
 */
export const ELEMENTS = ['shock'] as const;
export type ElementId = (typeof ELEMENTS)[number];
/** Reach tags (0023 Distance): recorded on each kind, no effect yet. */
export const REACH_TAGS = ['melee', 'short-range', 'long-range', 'area'] as const;

const WeaponKindSchema = z
	.object({
		/** Display name, the operator's to write */
		name: z.string().min(1),
		/** Multiplies the wielder's speed (the player only: enemy speed is authored) */
		speed: z.number().positive(),
		/** Replaces `speed` while the off hand holds a weapon */
		pairedSpeed: z.number().positive().optional(),
		/** Multiplies the wielder's attack */
		damage: z.number().positive(),
		/** `damage` before KIND_RULES, for enemies in a run from before it */
		retiredDamage: z.number().positive().optional(),
		/** Half-width of the per-hit damage roll, as a fraction */
		range: z.number().min(0).lt(1),
		reach: z.enum(REACH_TAGS)
	})
	.strict();

// Adventure combat constants (design 0006 §9a). strict() for the same reason
// as BalanceSchema. Every value is a placeholder until the scaling pass.
const AdventureSchema = z
	.object({
		combat: z
			.object({
				stats: z
					.object({
						attackPerStrength: positive,
						speedPerAgility: positive,
						defensePerWillpower: positive,
						hpPerEndurance: positive
					})
					.strict(),
				damage: z
					.object({
						defenseFactor: z.number().min(0),
						// A share of the attacker's attack, so the floor scales with it
						minDamageShare: positive.max(1),
						// Half-width of the per-hit roll (0023); 0 is fixed damage
						range: z.number().min(0).lt(1)
					})
					.strict(),
				speed: z
					.object({
						// Excess speed ratio (own / opponent − 1) at which the chance is 100%
						secondActionFullAt: positive,
						thirdActionFullAt: positive
					})
					.strict()
					.refine((s) => s.thirdActionFullAt > s.secondActionFullAt, {
						message: 'thirdActionFullAt must be above secondActionFullAt',
						path: ['thirdActionFullAt']
					}),
				// Follow-up hits after a surplus action (0023)
				followUp: z
					.object({
						// Added to the base chance per step of excess speed ratio; 0 ignores speed
						slope: z.number().min(0),
						// Chance above this has diminishing returns and never reaches 1
						softCap: z.number().gt(0).lt(1)
					})
					.strict(),
				// Dodging (0030): the faster fighter's chance to avoid a hit; a slope of 0 turns it off
				dodge: z.object({ slope: z.number().min(0), softCap: z.number().gt(0).lt(1) }).strict(),
				// Weapon kinds (0023): speed and damage multipliers on the wielder (enemies
				// take the damage and range only), the half-width of the damage roll and a
				// reach tag with no effect yet
				weaponKinds: z
					.object({ heavy: WeaponKindSchema, normal: WeaponKindSchema, light: WeaponKindSchema })
					.strict(),
				// The kind of an unarmed player and of enemies without a weapon drop
				defaultKind: z.enum(WEAPON_KINDS),
				// What a shield or an offhand weapon does, for the player and for enemies (0023)
				offhand: z
					.object({
						shield: z
							.object({
								deflectChance: z.number().min(0).max(1),
								blockChance: z.number().min(0).max(1),
								blockShare: z.number().min(0).max(1)
							})
							.strict()
							.refine((s) => s.deflectChance + s.blockChance <= 1, {
								message: 'deflectChance + blockChance must not exceed 1',
								path: ['blockChance']
							}),
						weapon: z
							.object({
								parryChance: z.number().min(0).max(1),
								parryShare: z.number().min(0).max(1),
								// Share of Strength attack (or of an enemy's attack) a follow-up adds to the item's
								followUpStrengthShare: z.number().min(0).max(1)
							})
							.strict()
					})
					.strict(),
				roundCap: positiveInt
			})
			.strict(),
		run: z.object({ fights: positiveInt }).strict(),
		estimate: z.object({ runs: positiveInt, winChanceRuns: positiveInt }).strict(),
		// Run time (0006 §11), read by src/lib/adventure/time.ts
		time: z
			.object({
				// The two phases around a run's fights (0006 §14)
				prepare: z.object({ baseSeconds: z.number().min(0) }).strict(),
				recover: z.object({ baseSeconds: z.number().min(0) }).strict(),
				// A lost run recovers for R × (1 + extraShare × decay^n), R being a normal return
				// and n the defeat-recovery scaler's level (0021 §6)
				defeatRecover: z.object({ extraShare: z.number().min(0) }).strict(),
				// How speed shortens both: linearly from the base at a ratio of 1 down to
				// base × minShare at maxSpeedRatio, where ratio = player speed / the
				// area's mean enemy speed
				phaseSpeed: z
					.object({
						maxSpeedRatio: z.number().gt(1),
						minShare: z.number().min(0).max(1)
					})
					.strict(),
				secondsPerRound: positive,
				roundRamp: z
					.object({ startSpeed: positive, endSpeed: positive, endSeconds: positive })
					.strict()
					.refine((r) => r.endSpeed > r.startSpeed, 'endSpeed must exceed startSpeed'),
				maxTickSeconds: positive
			})
			.strict(),
		// Bestiary bonus tiers (0007, draft ap-upgrades-and-bestiary §6)
		bestiary: z
			.object({
				perRecordBonus: z.number().min(0),
				tierShares: z.array(z.number().min(0)).min(1),
				zoneCompleteFactor: z.number().min(1),
				thresholds: z
					.object({
						regular: z.array(positiveInt),
						elite: z.array(positiveInt),
						boss: z.array(positiveInt),
						roamingBoss: z.array(positiveInt)
					})
					.strict()
			})
			.strict()
			.superRefine((b, ctx) => {
				for (const [rank, list] of Object.entries(b.thresholds)) {
					if (list.length !== b.tierShares.length) {
						ctx.addIssue({
							code: 'custom',
							path: ['thresholds', rank],
							message: `expected ${b.tierShares.length} thresholds, one per tier share`
						});
					}
					if (list.some((n, i) => i > 0 && n <= list[i - 1])) {
						ctx.addIssue({
							code: 'custom',
							path: ['thresholds', rank],
							message: 'thresholds must rise'
						});
					}
				}
			}),
		// Bestiary intel milestones, in lifetime kills of one enemy (0021 §4)
		bestiaryIntel: z
			.object({ discover: positiveInt, stats: positiveInt, sheet: positiveInt })
			.strict()
			.refine((i) => i.discover < i.stats && i.stats < i.sheet, {
				message: 'intel thresholds must rise: discover < stats < sheet'
			})
	})
	.strict();

export type AdventureConfig = z.infer<typeof AdventureSchema>;

/**
 * Validates parsed adventure YAML
 * @throws {Error} naming each bad path if validation fails
 */
export function loadAdventureFromData(yamlData: unknown): AdventureConfig {
	const result = AdventureSchema.safeParse(yamlData);
	if (!result.success) {
		throw new Error(
			`invalid adventure configuration: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return result.data;
}

/** Loads the bundled adventure.yaml */
export function loadAdventure(): AdventureConfig {
	return loadAdventureFromData(adventureYaml);
}

// AP upgrades: the adventure grid (design 0018, draft ap-upgrades-and-bestiary
// §2-§3, §8). strict() so a typo'd effect key fails loudly.
const AP_COLUMNS = ['supplies', 'training', 'active', 'passive'] as const;
export type ApColumn = (typeof AP_COLUMNS)[number];

const ApCellEffectSchema = z
	.object({
		/** A feature the cell unlocks (0018: free features may move behind AP) */
		unlock: z.enum(['autoRetry', 'autoFarm']).optional(),
		/** autoFarm: the entries' worth of EXP research saves up before setting out */
		farmEntries: z.number().min(1).optional(),
		/** autoFarm: defeats in a row that pause it */
		farmDefeatLimit: positiveInt.optional(),
		/** Entry cost × value^level */
		entryFactor: positive.optional(),
		/** Chance a level that a won run refunds refundShare of its entry */
		refundChanceAdd: positive.optional(),
		refundShare: positive.max(1).optional(),
		/** Prepare and recover × value^level */
		phaseFactor: positive.optional(),
		/** Adventure stat EXP +value a level (adds within the cell) */
		statExpAdd: positive.optional(),
		/** Adventure stat EXP × value^level */
		statExpFactor: positive.optional(),
		/** Wins to open the next area, +value a level (negative lowers it) */
		unlockCompletionsAdd: z.number().int().optional(),
		/** The favoured stats' share of a kill's stat EXP, +value a level */
		favouredShareAdd: z.number().optional(),
		/** Practice EXP during a run +value a level */
		practiceInRunAdd: positive.optional(),
		/** Practice EXP during a run × value^level */
		practiceInRunFactor: positive.optional(),
		/** Hold rate +value clicks a second a level */
		holdRateAdd: positive.optional(),
		/** A Practice click while preparing or recovering trims seconds per level */
		clickedPhaseSeconds: positive.optional(),
		/** Research EXP +value a level */
		researchAdd: positive.optional(),
		/** Research EXP × value^level */
		researchFactor: positive.optional(),
		/** Fraction of recovery removed per level on an affordable repeat */
		recoverCutAdd: positive.max(1).optional()
	})
	.strict()
	.refine((e) => Object.keys(e).length > 0, { message: 'a cell needs an effect' })
	.refine(
		(e) =>
			[e.farmEntries, e.farmDefeatLimit].every(
				(v) => (v !== undefined) === (e.unlock === 'autoFarm')
			),
		{ message: 'farmEntries and farmDefeatLimit go with unlock autoFarm' }
	);

const ApCellSchema = z
	.object({
		name: z.string().min(1),
		description: z.string().min(1),
		column: z.enum(AP_COLUMNS),
		row: positiveInt,
		/** AP for each level in turn; the cell's maximum level is their count */
		costs: z.array(positive).min(1),
		effect: ApCellEffectSchema
	})
	.strict();

const ApScalerSchema = z
	.object({
		name: z.string().min(1),
		description: z.string().min(1),
		/**
		 * What opens it, a consequence the player has felt (0018 "Life lessons"): lost runs
		 * ever, an area's entry grown this many times over by its wins, AP spent this
		 * journey, one stat at a level, or hours played at one character level.
		 * Once open it never relocks.
		 */
		opens: z.union([
			z.object({ defeats: positiveInt }).strict(),
			z.object({ entryGrowth: z.number().gt(1) }).strict(),
			z.object({ apSpent: positive }).strict(),
			z.object({ stat: positiveInt }).strict(),
			z.object({ levelHours: positive }).strict()
		]),
		baseCost: positive,
		/** The (n+1)-th level costs round(baseCost × costGrowth^n) */
		costGrowth: z.number().gt(1),
		effect: z
			.object({
				/** Entry ÷ (1 + value × level) */
				entryDivisorAdd: positive.optional(),
				/** Stat EXP × Discipline^(shareCap × (1 − shareDecay^level)) */
				shareCap: positive.max(1).optional(),
				shareDecay: positive.lt(1).optional(),
				/** AP × (1 + value × level) */
				apAdd: positive.optional(),
				/** Research and practice EXP × value^level */
				ownExpFactor: z.number().gt(1).optional(),
				/** Defeat recovery's extra time × value^level (0021 §6) */
				defeatExtraDecay: positive.lt(1).optional()
			})
			.strict()
			.refine((e) => Object.keys(e).length > 0, { message: 'a scaler needs an effect' })
			.refine((e) => (e.shareCap === undefined) === (e.shareDecay === undefined), {
				message: 'shareCap and shareDecay go together'
			})
	})
	.strict();

const ApUpgradesSchema = z
	.object({
		grid: z
			.object({
				columns: z.array(z.enum(AP_COLUMNS)).length(AP_COLUMNS.length),
				/** Rows of these columns that are an exclusive choice until retreat */
				exclusive: z
					.object({
						rows: z.array(positiveInt).min(1),
						columns: z.array(z.enum(AP_COLUMNS)).length(2)
					})
					.strict()
			})
			.strict(),
		cells: z.record(z.string().regex(/^[a-z][a-z-]*$/), ApCellSchema),
		scalers: z.record(z.string().regex(/^[a-z][a-z-]*$/), ApScalerSchema)
	})
	.strict()
	.superRefine((file, ctx) => {
		const seen = new Set<string>();
		for (const [id, cell] of Object.entries(file.cells)) {
			const slot = `${cell.column}/${cell.row}`;
			if (seen.has(slot)) {
				ctx.addIssue({ code: 'custom', path: ['cells', id], message: `two cells at ${slot}` });
			}
			seen.add(slot);
		}
		for (const id of Object.keys(file.scalers)) {
			if (id in file.cells) {
				ctx.addIssue({ code: 'custom', path: ['scalers', id], message: 'id also names a cell' });
			}
		}
	});

export type ApUpgradesConfig = z.infer<typeof ApUpgradesSchema>;
export type ApCellConfig = ApUpgradesConfig['cells'][string];
export type ApScalerConfig = ApUpgradesConfig['scalers'][string];

/**
 * Validates parsed AP upgrades YAML
 * @throws {Error} naming each bad path if validation fails
 */
export function loadApUpgradesFromData(yamlData: unknown): ApUpgradesConfig {
	const result = ApUpgradesSchema.safeParse(yamlData);
	if (!result.success) {
		throw new Error(
			`invalid AP upgrades configuration: ${result.error.issues.map((e) => `${e.path.join('.') || '(root)'}: ${e.message}`).join(', ')}`,
			{ cause: result.error }
		);
	}
	return result.data;
}

/** Loads the bundled ap-upgrades.yaml */
export function loadApUpgrades(): ApUpgradesConfig {
	return loadApUpgradesFromData(apUpgradesYaml);
}
