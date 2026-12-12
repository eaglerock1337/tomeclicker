import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Game } from '#lib/game.ts';

// Real exported player saves (design 0009 rollout step 2). Every fixture must
// keep loading into a valid current state. Fixtures are never deleted.
const dir = join(process.cwd(), 'tests/fixtures/saves');
const fixtures = readdirSync(dir).filter((f) => f.endsWith('.json'));

describe('save fixtures (0009)', () => {
	it('has fixtures to check', () => {
		expect(fixtures.length).toBeGreaterThan(0);
	});

	describe.each(fixtures)('%s', (file) => {
		const raw = readFileSync(join(dir, file), 'utf8');
		const saved = JSON.parse(raw).gameState;

		it('imports without error', () => {
			const game = new Game();
			const result = game.importSave(raw);
			expect(result.error).toBeUndefined();
			expect(result.success).toBe(true);
		});

		it('restores the core progress', () => {
			const game = new Game();
			game.importSave(raw);
			expect(game.level).toBe(saved.level);
			expect(game.exp).toBeCloseTo(saved.exp);
			expect(game.lifetimeExp).toBeCloseTo(saved.lifetimeExp);
			for (const [id, upgrade] of Object.entries<{ currentLevel: number }>(saved.upgrades)) {
				expect(game.upgrades[id]?.currentLevel, id).toBe(upgrade.currentLevel);
			}
		});

		it('survives an export and re-import unchanged', () => {
			const first = new Game();
			first.importSave(raw);
			const second = new Game();
			second.importSave(first.exportSave());
			const strip = (s: string) => {
				const { timestamp: _t, ...rest } = JSON.parse(s);
				return rest;
			};
			expect(strip(second.exportSave())).toEqual(strip(first.exportSave()));
		});
	});
});
