import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { render } from '@testing-library/svelte';
import { StatsManager } from '#lib/managers/stats-manager.ts';
import { scaleCombatant } from '#lib/adventure/gear.ts';
import type { Combatant } from '#lib/adventure/combat.ts';
import { Game } from '#lib/game.ts';
import { loadKnowledge, loadKnowledgeFromData } from '#lib/config/knowledge.ts';
import { loadAdventure } from '#lib/config/config-loader.ts';
import { loadZones } from '#lib/config/zones.ts';
import { loadGear } from '#lib/config/gear.ts';
import { buildPlayerCombatant } from '#lib/adventure/gear.ts';
import { KnowledgeManager } from '#lib/managers/knowledge-manager.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { SAVE_VERSION } from '#lib/managers/save-schema.ts';
import {
	bossAward,
	knowledgeEffects,
	nodeSpend,
	retreatGate,
	owedKnowledge,
	retreatAward
} from '#lib/utils/knowledge.ts';
import { calculateStatGainBoost } from '#lib/utils/calculations.ts';
import Retreat from '#lib/views/retreat.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { GameBuilder } from '../helpers/gameFactory';
import { SNAPSHOT_NOW } from '../helpers/save-snapshot';
import { adventureGame, play } from '../helpers/adventure-fixtures';

// Numbers come from the config, so tuning knowledge.yaml doesn't touch a test
const config = loadKnowledge();
const BOSS = 'zone-1/boss';
const ROAMING = 'zone-1/roaming-boss';
const AREA = 'zone-1/area-1';
const BOSS_AREA = 'zone-1/area-5';

const fixture = (name: string) => readFileSync(`tests/fixtures/saves/${name}.json`, 'utf8');

function load(raw: string): Game {
	const game = new Game();
	expect(game.importSave(raw).error).toBeUndefined();
	return game;
}

/** A game at the zone 1 boss, strong enough to beat it. */
function atBoss(): Game {
	const game = adventureGame(29, 100);
	const areaCompletions = Object.fromEntries(
		[1, 2, 3, 4].map((n) => [`zone-1/area-${n}`, loadZones().rules.areaUnlockCompletions])
	);
	game.adventure.load({ ...emptyAdventureState(), areaCompletions });
	return game;
}

function finishRun(game: Game): void {
	for (let i = 0; i < 1000 && game.adventure.isRunning(); i++) play(game, 30);
	expect(game.adventure.isRunning()).toBe(false);
}

/** Gives a level of each id and the KP it costs, whatever the node needs. */
function learn(game: Game, ...ids: string[]): Game {
	const state = game.knowledge.serialize();
	const nodes = { ...state.nodes };
	for (const id of ids) nodes[id] = (nodes[id] ?? 0) + 1;
	game.knowledge.load({ ...state, nodes });
	const cost = nodeSpend(config, nodes) - nodeSpend(config, state.nodes);
	game.knowledge.ensureEarned(state.earned + cost);
	return game;
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(SNAPSHOT_NOW);
});
afterEach(() => vi.useRealTimers());

describe('knowledge config', () => {
	const data = () => structuredClone(config) as unknown as Record<string, never>;
	const broken = (change: (c: ReturnType<typeof loadKnowledge>) => void) => {
		const copy = structuredClone(config);
		change(copy);
		return () => loadKnowledgeFromData(copy);
	};

	it('accepts what it ships with', () => {
		expect(() => loadKnowledgeFromData(data())).not.toThrow();
	});

	it('names a tree the page could not draw', () => {
		const node = (needs?: string, main = false) => ({
			...structuredClone(config.nodes.stats),
			needs,
			main
		});
		expect(broken((c) => (c.nodes.x = node()))).toThrow(/branch x needs no node/);
		expect(broken((c) => (c.nodes.x = node('nope')))).toThrow(/needs nope/);
		expect(broken((c) => (c.nodes.x = node('fights', true)))).toThrow(/needs a branch/);
		expect(broken((c) => (c.nodes.x = node('fights')))).toThrow(/branch fights forks/);
	});

	it('names what is wrong', () => {
		expect(broken((c) => delete c.awards.bosses['zone-1'])).toThrow(/zone-1 has no boss award/);
		expect(broken((c) => (c.awards.bosses['zone-99'] = c.awards.bosses['zone-1']))).toThrow(
			/unknown zone zone-99/
		);
		expect(broken((c) => Object.values(c.nodes)[0].costs.pop())).toThrow(/costs and levels/);
	});
});

describe('knowledge maths', () => {
	it('changes nothing with no KP and no nodes', () => {
		expect(knowledgeEffects(config, 0, {})).toEqual({
			charExp: 1,
			statExp: 1,
			ap: 1,
			combat: 1,
			unlockWins: 0,
			awayMinutes: 0,
			autoFarm: 0
		});
	});

	it('multiplies the lifetime bonus, on all KP earned, with the node', () => {
		const node = config.nodes.levels.levels[1];
		const effects = knowledgeEffects(config, 3, { levels: 2 });
		expect(effects.charExp).toBeCloseTo((1 + 3 * config.lifetime.charExp) * node.charExp!);
		expect(effects.statExp).toBeCloseTo((1 + 3 * config.lifetime.statExp) * node.statExp!);
		expect(effects.ap).toBeCloseTo(1 + 3 * config.lifetime.ap);
	});

	it('ignores ids it does not know and stops at a node’s last level', () => {
		const { costs } = config.nodes.fights;
		const nodes = { fights: costs.length + 5, 'newer-node': 3, constructor: 2 };
		expect(nodeSpend(config, nodes)).toBe(costs.reduce((a, b) => a + b, 0));
		expect(knowledgeEffects(config, 0, nodes).combat).toBe(
			config.nodes.fights.levels.at(-1)!.combat
		);
	});

	it('pays bosses only', () => {
		expect(bossAward(config, BOSS)).toBe(config.awards.bosses['zone-1'].zoneBoss);
		expect(bossAward(config, ROAMING)).toBe(config.awards.bosses['zone-1'].roamingBoss);
		expect(bossAward(config, 'zone-1/enemy-1')).toBe(0);
		expect(bossAward(config, 'zone-99/boss')).toBe(0);
	});

	it('pays each retreat its listed KP, then repeats the last, and saves owe the same', () => {
		const list = config.awards.perRetreat;
		let paid = 0;
		for (let before = 0; before < list.length + 3; before++) {
			expect(owedKnowledge(config, before, {})).toBe(paid);
			expect(retreatAward(config, before)).toBe(list[before] ?? list.at(-1));
			paid += retreatAward(config, before);
		}
	});

	it('reads the listed gates, then grows the last one', () => {
		const { list, beyond } = config.gates;
		list.forEach((gate, retreats) => expect(retreatGate(config, retreats)).toEqual(gate));
		const last = list.at(-1)!;
		expect(retreatGate(config, list.length + 1)).toEqual({
			ap: last.ap * beyond.apFactor ** 2,
			exp: last.exp * beyond.expFactor ** 2
		});
	});
});

describe('knowledge manager', () => {
	const manager = (earned = 0, nodes: Record<string, number> = {}) => {
		const onChange = vi.fn();
		const knowledge = new KnowledgeManager(onChange);
		knowledge.load({ earned, nodes, planned: null });
		return { knowledge, onChange };
	};

	it('spends unspent KP a level at a time, never touching the total earned', () => {
		const { knowledge, onChange } = manager(2);
		expect(knowledge.buy('levels')).toBe(true);
		expect(knowledge.getLevel('levels')).toBe(1);
		expect(knowledge.getUnspent()).toBe(2 - config.nodes.levels.costs[0]);
		expect(knowledge.getEarned()).toBe(2);
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it('refuses an unknown node, a maxed one and one it cannot pay for', () => {
		const max = config.nodes.levels.costs.length;
		const { knowledge } = manager(100, { levels: max });
		expect(knowledge.buy('levels')).toBe(false);
		expect(knowledge.buy('newer-node')).toBe(false);
		expect(knowledge.buy('toString')).toBe(false);
		expect(manager(0).knowledge.buy('levels')).toBe(false);
	});

	it('refuses a node until the one it needs has a level, and keeps one owned without it', () => {
		const { knowledge } = manager(100);
		expect(knowledge.buy('fights')).toBe(false);
		expect(knowledge.buy('levels')).toBe(true);
		expect(knowledge.buy('fights')).toBe(true);

		const old = manager(100, { fights: 1 }).knowledge;
		expect(old.effects().combat).toBe(config.nodes.fights.levels[0].combat);
		expect(old.buy('fights')).toBe(false);
		expect(old.plan({ fights: 1, away: 1 })).toBe(true);
	});

	it('never goes negative when more is owned than was earned', () => {
		const { knowledge } = manager(1, { levels: 3 });
		expect(knowledge.getUnspent()).toBe(0);
		expect(knowledge.getLevel('levels')).toBe(3);
		expect(knowledge.buy('fights')).toBe(false);
	});

	it('holds a respec until it is applied, keeping a newer build’s nodes', () => {
		const { knowledge, onChange } = manager(2, { levels: 2, 'newer-node': 1 });
		expect(knowledge.plan({ fights: 2 })).toBe(true);
		expect(knowledge.getLevel('levels')).toBe(2);
		expect(knowledge.effects().combat).toBe(1);

		expect(knowledge.applyPlanned()).toBe(true);
		expect(knowledge.serialize().nodes).toEqual({ fights: 2, 'newer-node': 1 });
		expect(knowledge.getPlanned()).toBeNull();
		expect(knowledge.effects().combat).toBe(config.nodes.fights.levels[1].combat);
		expect(onChange).toHaveBeenCalledTimes(1);
		expect(knowledge.applyPlanned()).toBe(false);
	});

	it('can plan a full refund, cancel a plan, and refuses one it cannot honour', () => {
		const { knowledge } = manager(1, { levels: 1 });
		expect(knowledge.plan({ fights: 2 })).toBe(false);
		expect(knowledge.plan({ 'newer-node': 1 })).toBe(false);
		expect(knowledge.plan({ fights: 0.5 })).toBe(false);
		expect(knowledge.plan({ fights: 1 })).toBe(true);
		expect(knowledge.plan(null)).toBe(true);
		expect(knowledge.applyPlanned()).toBe(false);
		expect(knowledge.plan({})).toBe(true);
		expect(knowledge.applyPlanned()).toBe(true);
		expect(knowledge.getUnspent()).toBe(1);
	});
});

describe('knowledge in the game', () => {
	const rich = () => new GameBuilder().withLevel(3).withUpgrade('discipline', 2).build();

	it('leaves every rate exactly as it was with no KP', () => {
		const game = rich();
		game.setStats({ ...game.stats, strength: 7, agility: 8, willpower: 9, endurance: 10 });
		expect(game.getDisciplineMultiplier()).toBe(game.getDisciplineFactor());
		expect(game.getStatGainBoost()).toBe(calculateStatGainBoost(game.upgrades));
		expect(game.adventure.getApMultiplier()).toBe(game.adventure.getBestiaryMultiplier());
		expect(game.adventure.getUnlockCompletions()).toBe(loadZones().rules.areaUnlockCompletions);
		expect(game.adventure.getPlayerCombatant()).toEqual(
			buildPlayerCombatant(game.stats, [], loadGear(), loadAdventure())
		);
	});

	it('raises character EXP from clicks, idle, Research and adventure prices', () => {
		const plain = rich();
		const game = learn(rich(), 'levels');
		const factor = game.knowledge.effects().charExp;
		expect(factor).toBeGreaterThan(1);
		expect(game.getClickValue()).toBeCloseTo(plain.getClickValue() * factor);
		expect(game.idleExpRate).toBeCloseTo(plain.idleExpRate * factor);
		expect(game.getRuminateReward()).toBeCloseTo(plain.getRuminateReward() * factor);
		expect(game.adventure.getEntryCost(AREA)).toBeCloseTo(
			plain.adventure.getEntryCost(AREA) * factor
		);
		// Discipline's echo reads Discipline alone
		expect(game.getDisciplineFactor()).toBe(plain.getDisciplineFactor());
	});

	it('pays Research completions and won runs at the raised rate', () => {
		const research = (game: Game) => {
			game.startIdleAction('studying', 'study-research');
			game.rng = { next: () => 0.99 };
			game.updateIdleActions();
			vi.advanceTimersByTime(game.getStudyingDuration('study-research'));
			game.updateIdleActions();
			return game.exp;
		};
		const plain = research(new GameBuilder().withLevel(2).build());
		const game = learn(new GameBuilder().withLevel(2).build(), 'levels');
		expect(plain).toBeGreaterThan(0);
		expect(research(game)).toBeCloseTo(plain * game.knowledge.effects().charExp);

		const won = (game: Game) => {
			const before = game.lifetimeExp;
			expect(game.startAdventure(AREA)).toBe(true);
			finishRun(game);
			return game.lifetimeExp - before;
		};
		const base = won(adventureGame(3));
		const learned = learn(adventureGame(3), 'levels');
		expect(won(learned)).toBeCloseTo(base * learned.knowledge.effects().charExp, -2);
	});

	it('multiplies stat EXP from studying and from kills, on top of Second Wind', () => {
		const wind = () => new GameBuilder().withUpgrade('second-wind', 1).build();
		const game = learn(wind(), 'levels');
		const factor = game.knowledge.effects().statExp;
		expect(game.getStatExpGainPerStudying()).toBeCloseTo(
			wind().getStatExpGainPerStudying() * factor
		);
		expect(game.getStatGainBoost()).toBeCloseTo(wind().getStatGainBoost() * factor);

		// What one run's kills pay, before the stat cap or a level's cost get in the way
		const trained = (game: Game) => {
			const spy = vi.spyOn(StatsManager.prototype, 'addStatExp');
			expect(game.startAdventure(AREA)).toBe(true);
			finishRun(game);
			const paid = spy.mock.calls.reduce((sum, [, amount]) => sum + (amount ?? 0), 0);
			spy.mockRestore();
			return paid;
		};
		const plain = trained(adventureGame(3));
		expect(plain).toBeGreaterThan(0);
		expect(trained(learn(adventureGame(3), 'levels')) / plain).toBeCloseTo(factor);
	});

	it('multiplies AP, combined with the bestiary', () => {
		const plain = adventureGame(1);
		const game = learn(adventureGame(1), 'adventure');
		const factor = game.knowledge.effects().ap;
		expect(game.adventure.getApMultiplier()).toBeCloseTo(
			plain.adventure.getApMultiplier() * factor
		);
		expect(game.adventure.getExpectedRunAp(AREA)).toBeCloseTo(
			plain.adventure.getExpectedRunAp(AREA) * factor
		);
	});

	it('scales an offhand weapon with the four stats, and leaves a shield alone', () => {
		const base = {
			name: 'test',
			maxHp: 100,
			attack: 10,
			defense: 5,
			speed: 1
		};
		const weapon = {
			type: 'weapon' as const,
			followUpBase: 0.2,
			followUpAttack: 4,
			parryChance: 0.1,
			parryShare: 0.5
		};
		const player = { ...base, offhand: weapon } as Combatant;
		const scaled = scaleCombatant(player, 1.5);
		expect(scaled).toMatchObject({ maxHp: 150, attack: 15, defense: 7.5, speed: 1.5 });
		expect(scaled.offhand).toEqual({ ...weapon, followUpAttack: 6 });
		// The block it came from may be a run's snapshot
		expect(player.offhand).toEqual(weapon);

		const shield = {
			type: 'shield' as const,
			deflectChance: 0.1,
			blockChance: 0.2,
			blockShare: 0.5
		};
		expect(scaleCombatant({ ...base, offhand: shield } as Combatant, 1.5).offhand).toEqual(shield);
		expect(scaleCombatant(player, 1)).toEqual(player);
	});

	it('strengthens the four combat stats, the win chance and the next run, not this one', () => {
		const game = adventureGame(1, 8);
		const before = game.adventure.getPlayerCombatant();
		const chance = game.adventure.getWinChance(BOSS_AREA);
		expect(game.startAdventure(AREA)).toBe(true);

		learn(game, 'fights');
		const factor = game.knowledge.effects().combat;
		const after = game.adventure.getPlayerCombatant();
		for (const stat of ['maxHp', 'attack', 'defense', 'speed'] as const) {
			expect(after[stat]).toBeCloseTo(before[stat] * factor);
		}
		expect(game.adventure.getWinChance(BOSS_AREA)).toBeGreaterThanOrEqual(chance);
		expect(game.adventure.serialize().run!.player).toEqual(before);

		finishRun(game);
		// The finished run's kills trained the stats, so read the block again
		const next = game.adventure.getPlayerCombatant();
		expect(game.startAdventure(AREA)).toBe(true);
		expect(game.adventure.serialize().run!.player).toEqual(next);
		// The snapshot is what a reload fights with
		expect(load(game.exportSave()).adventure.serialize().run!.player).toEqual(next);
	});

	it('opens areas in fewer wins, never fewer than one', () => {
		const base = loadZones().rules.areaUnlockCompletions;
		const game = learn(adventureGame(1), 'adventure');
		const fewer = config.nodes.adventure.levels[0].unlockWins!;
		expect(game.adventure.getUnlockCompletions()).toBe(Math.max(1, base - fewer));

		const state = emptyAdventureState();
		game.adventure.load({ ...state, areaCompletions: { [AREA]: base - fewer } });
		expect(game.adventure.isUnlocked('zone-1/area-2')).toBe(true);

		// With shortcuts and every level together
		while (game.knowledge.getLevel('adventure') < config.nodes.adventure.costs.length) {
			learn(game, 'adventure');
		}
		const all = config.nodes.adventure.levels.at(-1)!.unlockWins!;
		expect(game.adventure.getUnlockCompletions()).toBe(Math.max(1, base - all));
		// Together with every shortcuts level, more than the wins there are
		game.adventure.load({ ...state, apUpgrades: { shortcuts: 2 } });
		expect(game.adventure.getUnlockCompletions()).toBe(1);
	});
});

describe('boss KP', () => {
	const zoneAward = config.awards.bosses['zone-1'].zoneBoss;

	it('is paid once, when the run that beat the boss gets home, and works at once', () => {
		const game = atBoss();
		expect(game.startAdventure(BOSS_AREA)).toBe(true);
		const click = game.clickMultiplier;
		while (game.adventure.getRunStatus()!.phase !== 'recover') play(game, 1);
		expect(game.adventure.getDefeats(BOSS)).toBe(1);
		expect(game.knowledge.getEarned()).toBe(0);

		finishRun(game);
		expect(game.knowledge.getEarned()).toBe(zoneAward);
		expect(game.clickMultiplier).toBeGreaterThan(click);

		expect(game.startAdventure(BOSS_AREA)).toBe(true);
		finishRun(game);
		expect(game.adventure.getDefeats(BOSS)).toBe(2);
		expect(game.knowledge.getEarned()).toBeLessThanOrEqual(
			zoneAward + config.awards.bosses['zone-1'].roamingBoss
		);
		expect(load(game.exportSave()).knowledge.getEarned()).toBe(game.knowledge.getEarned());
	});

	it('is paid once across a reload between the kill and the return', () => {
		const game = atBoss();
		expect(game.startAdventure(BOSS_AREA)).toBe(true);
		while (game.adventure.getRunStatus()!.phase !== 'recover') play(game, 1);

		const reloaded = load(game.exportSave());
		expect(reloaded.knowledge.getEarned()).toBe(0);
		finishRun(reloaded);
		expect(reloaded.knowledge.getEarned()).toBe(zoneAward);
		expect(load(reloaded.exportSave()).knowledge.getEarned()).toBe(zoneAward);
	});
});

describe('level cap and retreat gate', () => {
	it('raises the cap, and the stat target, by retreat', () => {
		const game = new GameBuilder().withLevel(5).withExp(1e30).build();
		const [cap, statCap] = [game.getLevelCap(), game.getRunStatCap()];
		expect(game.canLevelUp()).toBe(false);

		game.retreatCount = 1;
		expect(game.getLevelCap()).toBeGreaterThan(cap);
		expect(game.getRunStatCap()).toBeGreaterThan(statCap);
		expect(game.isAtLevelCap()).toBe(false);
		expect(game.levelUp()).toBe(true);

		const page = render(PageHarness, { props: { game, page: Retreat } });
		expect(page.getByText(new RegExp(`/\\s*${game.getLevelCap()}\\b`))).toBeTruthy();
	});

	it('needs the level, all four stats, journey AP and journey EXP', () => {
		const ready = () => {
			const game = new GameBuilder().build();
			const n = game.getRunStatCap();
			game.level = game.getLevelCap();
			game.setStats({ ...game.stats, strength: n, agility: n, willpower: n, endurance: n });
			game.journeyExp = game.getRetreatGate().exp;
			game.adventure.load({ ...emptyAdventureState(), journeyAp: game.getRetreatGate().ap });
			return game;
		};
		expect(ready().meetsRetreatGate()).toBe(true);

		const short: ((game: Game) => void)[] = [
			(g) => g.level--,
			(g) => g.setStats({ ...g.stats, willpower: g.getRunStatCap() - 1 }),
			(g) => g.journeyExp--,
			(g) => g.adventure.load({ ...emptyAdventureState(), journeyAp: g.getRetreatGate().ap - 1 }),
			// The next retreat asks for more than the first
			(g) => g.retreatCount++
		];
		for (const change of short) {
			const game = ready();
			change(game);
			expect(game.meetsRetreatGate()).toBe(false);
		}
	});
});

describe('saves (2.13)', () => {
	const owed = bossAward(config, BOSS) + bossAward(config, ROAMING);

	it('pays a 2.9 save for the bosses it has beaten, once', () => {
		const game = load(fixture('save-v29-zone1-bosses-beaten'));
		expect(game.knowledge.getEarned()).toBe(owed);
		expect(game.knowledge.getUnspent()).toBe(owed);
		expect(game.knowledge.serialize().nodes).toEqual({});
		expect(game.retreatCount).toBe(0);
		expect(game.clickMultiplier).toBeGreaterThan(
			load(fixture('save-v29-zone1-no-boss')).clickMultiplier
		);

		const saved = JSON.parse(game.exportSave());
		expect(saved.saveVersion).toBe(SAVE_VERSION);
		expect(load(JSON.stringify(saved)).knowledge.getEarned()).toBe(owed);
	});

	it.each(['save-v29-zone1-no-boss', 'save-level-3', 'save-adventure-v24-zone1-area2'])(
		'gives %s no retreats and no KP',
		(name) => {
			const game = load(fixture(name));
			expect(game.retreatCount).toBe(0);
			expect(game.knowledge.serialize()).toEqual({ earned: 0, nodes: {}, planned: null });
		}
	);

	it('pays a boss that an older build beat in a save already marked 2.13', () => {
		const save = JSON.parse(fixture('save-v29-zone1-bosses-beaten'));
		save.saveVersion = '2.13';
		save.gameState.retreatCount = 1;
		save.gameState.knowledge = { earned: config.awards.perRetreat[0], nodes: {}, planned: null };
		expect(load(JSON.stringify(save)).knowledge.getEarned()).toBe(
			config.awards.perRetreat[0] + owed
		);
	});

	it('pays a save from when every retreat paid 1 KP the difference', () => {
		const save = JSON.parse(fixture('save-v29-zone1-bosses-beaten'));
		save.saveVersion = '2.13';
		save.gameState.retreatCount = 5;
		save.gameState.knowledge = { earned: 5 + owed, nodes: { levels: 2 }, planned: null };
		const game = load(JSON.stringify(save));
		const listed = config.awards.perRetreat.slice(0, 5).reduce((a, b) => a + b, 0);
		expect(game.knowledge.getEarned()).toBe(listed + owed);
		expect(game.knowledge.getLevel('levels')).toBe(2);
	});

	it('never lowers the KP a save holds', () => {
		const save = JSON.parse(fixture('save-v29-zone1-bosses-beaten'));
		save.gameState.knowledge = { earned: owed + 7 };
		expect(load(JSON.stringify(save)).knowledge.getEarned()).toBe(owed + 7);
	});

	it('round-trips every new field, including what this build does not know', () => {
		const item = 'zone-1/enemy-1/hand';
		const save = {
			saveVersion: '2.13',
			gameState: {
				exp: 1,
				lifetimeExp: 1,
				retreatCount: 2,
				knowledge: {
					earned: 3,
					nodes: { levels: 1, 'newer-node': 4 },
					planned: { fights: 1 },
					newerField: 'kept'
				},
				adventure: {
					items: { [item]: { drops: 2, level: 2, itemExp: 5, locked: true, bestMasteryExp: 90 } }
				}
			}
		};
		const game = load(JSON.stringify(save));
		expect(game.retreatCount).toBe(2);
		expect(game.getLevelCap()).toBeGreaterThan(new Game().getLevelCap());
		expect(game.knowledge.getLevel('levels')).toBe(1);

		const out = JSON.parse(game.exportSave()).gameState;
		expect(out.retreatCount).toBe(2);
		expect(out.knowledge).toEqual(save.gameState.knowledge);
		expect(out.adventure.items).toEqual(save.gameState.adventure.items);
	});

	it('leaves an item without the lock fields as it was', () => {
		const game = load(fixture('save-v29-zone1-no-boss'));
		for (const item of Object.values(game.adventure.serialize().items)) {
			expect(item).not.toHaveProperty('locked');
			expect(item).not.toHaveProperty('bestMasteryExp');
		}
	});
});
