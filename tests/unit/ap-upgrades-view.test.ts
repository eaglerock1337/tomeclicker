import { describe, it, expect, afterEach } from 'vitest';
import { COST_PILL, formatValue } from '#lib/utils/format.ts';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import ApUpgrades from '#lib/views/ap-upgrades.svelte';
import PageHarness from '../components/PageHarness.svelte';
import { Config } from '#lib/config.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import {
	countAffordableAp,
	cellStatusNote,
	scalerOpenNote,
	scalerNextEffect
} from '#lib/utils/ap-display.ts';
import { loadApUpgrades } from '#lib/config/config-loader.ts';

afterEach(() => cleanup());

function gameWithAp(ap: number, apUpgrades: Record<string, number> = {}) {
	const game = new GameBuilder().withLevel(5).build();
	game.adventure.load({ ...emptyAdventureState(), ap, apUpgrades, apUnlocked: true });
	return game;
}

function mount(game = gameWithAp(100), tapToBuy = false) {
	const config = new Config();
	config.tapToBuy = tapToBuy;
	return { game, ...render(PageHarness, { props: { page: ApUpgrades, game, config } }) };
}

const cellButton = (c: Element, name: string) =>
	c.querySelector<HTMLButtonElement>(`button.cell[aria-label^="${name},"]`)!;

describe('AP upgrades view', () => {
	it('keeps the retreat unnamed until its teaser reveals (0021 §1)', () => {
		const { container } = mount();
		expect(container.textContent).not.toMatch(/retreat/i);
		expect(container.querySelector('.note')!.textContent).toContain('reopens later');
	});

	it('names the retreat on excluded cells only once it is revealed', () => {
		// Owning an active row-3 cell takes that side, so passive rows 3-4 show excluded
		const row3 = gameWithAp(0)
			.adventure.getApGrid()
			.find((c) => c.column === 'active' && c.row === 3)!;
		const game = gameWithAp(100, { [row3.id]: 1 });
		expect(game.adventure.getApGrid().some((c) => c.status === 'excluded')).toBe(true);
		const hidden = mount(game).container;
		expect(hidden.innerHTML).not.toMatch(/retreat/i);
		cleanup();
		game.showRetreatStats = () => true;
		const shown = mount(game).container;
		expect(shown.innerHTML).toMatch(/reopens at the retreat/);
	});

	it('shows the whole 4x4 grid with a cell in every slot', () => {
		const { container, game } = mount();
		// the balance lives in the bottom bar, not on the page (navbar test covers it)
		expect(container.querySelector('[data-testid="balance"]')).toBeNull();
		expect(container.querySelectorAll('.col-head')).toHaveLength(4);
		expect(game.adventure.getApGrid()).toHaveLength(16);
		expect(container.querySelectorAll('button.cell')).toHaveLength(16);
		expect(container.querySelectorAll('.empty')).toHaveLength(0);
	});

	it('marks each cell open, locked, affordable or maxed', () => {
		const { container } = mount(gameWithAp(1000, { 'light-pack': 1 }));
		// packed lunch opened by light pack's first level
		const lunch = cellButton(container, 'packed lunch');
		expect(lunch.className).toMatch(/affordable|unaffordable/);
		expect(cellButton(container, 'muscle memory').classList.contains('locked')).toBe(true);
		expect(cellButton(container, 'elbow grease').classList.contains('affordable')).toBe(true);
	});

	it('shows the other side as excluded once one is taken', () => {
		const { container } = mount(
			gameWithAp(0, { 'elbow-grease': 1, 'steady-hand': 1, 'in-the-zone': 1 })
		);
		expect(cellButton(container, 'deep study').classList.contains('excluded')).toBe(true);
		expect(cellButton(container, 'long haul').classList.contains('excluded')).toBe(true);
		expect(cellButton(container, 'in the zone').classList.contains('excluded')).toBe(false);
		expect(container.querySelector('.note')!.textContent).toContain('you took the active side');
	});

	it('lists the scalers as rows with level and next cost, locked until opened', () => {
		const game = gameWithAp(0, { bounty: 2 });
		const { container } = mount(game);
		const rows = [...container.querySelectorAll('button.scaler')];
		expect(rows).toHaveLength(game.adventure.getApScalers().length);
		const closed = rows.filter((row) => row.classList.contains('closed'));
		expect(closed).toHaveLength(rows.length - 1);
		expect(rows.find((row) => !closed.includes(row))!.textContent).toMatch(/lv 2/);
	});

	it('shows the name, description, level and cost on every cell face', () => {
		const { container, game } = mount();
		for (const c of game.adventure.getApGrid()) {
			const face = cellButton(container, c.name);
			expect(face.textContent).toContain(c.description);
			expect(face.textContent).toContain(`${c.level}/${c.maxLevel}`);
		}
		const open = cellButton(container, 'light pack');
		expect(open.textContent).toContain(`${game.adventure.getApUpgradeCost('light-pack')} AP`);
	});

	it('previews the price of a locked cell next to its unlock condition', () => {
		const { container } = mount();
		const autoRetry = cellButton(container, 'auto-retry');
		expect(autoRetry.classList.contains('locked')).toBe(true);
		const price = loadApUpgrades().cells['auto-retry'].costs[0];
		expect(autoRetry.textContent).toContain(`${price} AP`);
		expect(autoRetry.textContent).toContain('locked: buy packed lunch first.');
		expect(autoRetry.getAttribute('aria-label')).toContain(`costs ${price} AP`);
		// still not buyable
		expect(autoRetry.getAttribute('aria-disabled')).toBe('true');
	});

	it('renders the choice as one group: both halves with the label between them', () => {
		const { container } = mount();
		const groups = container.querySelectorAll('.choice[role="group"]');
		expect(groups).toHaveLength(1);
		const region = groups[0];
		expect(region.getAttribute('aria-label')).toMatch(/choose one/);
		const kids = [...region.children].map((k) =>
			k.classList.contains('half') ? 'half' : k.classList.contains('choice-label') ? 'label' : '?'
		);
		expect(kids).toEqual(['half', 'label', 'half']);
		// two cells in each half (rows 3 and 4), none left outside the region
		for (const half of region.querySelectorAll('.half')) {
			expect(half.querySelectorAll('button.cell')).toHaveLength(2);
		}
		expect(region.querySelectorAll('button.cell')).toHaveLength(4);
		expect(region.querySelector('.choice-label')!.textContent).toContain('choose one');
		// the plain column groups no longer carry the choice rows
		expect(container.querySelectorAll('section.group .choice')).toHaveLength(0);
	});

	it('words the choice state in the label: choose one, then which side is chosen', () => {
		const fresh = mount();
		expect(fresh.container.querySelector('.choice-label svg')).toBeNull();
		cleanup();

		const { container } = mount(
			gameWithAp(0, { 'elbow-grease': 1, 'steady-hand': 1, 'in-the-zone': 1 })
		);
		const label = container.querySelector('.choice-label')!;
		expect(label.textContent).not.toContain('choose one');
		expect(label.textContent).toContain('active');
		expect(label.textContent).toContain('chosen');
		expect(label.querySelectorAll('svg')).toHaveLength(1);
		const halves = container.querySelectorAll('.half');
		expect(halves[0].classList.contains('out')).toBe(false);
		expect(halves[1].classList.contains('out')).toBe(true);
	});

	it('reads the label as words, not as the stacked letters', () => {
		const { container } = mount();
		const badge = container.querySelector('.choice-label .badge')!;
		const words = badge.querySelector('.words')!;
		const stack = badge.querySelector('.stack')!;
		expect(words.closest('[aria-hidden="true"]')).toBeNull();
		expect(stack.getAttribute('aria-hidden')).toBe('true');
		// one letter per line, spelling the same words
		const letters = [...stack.querySelectorAll('.word > span')].map((l) => l.textContent);
		expect(letters.every((l) => l!.length === 1)).toBe(true);
		expect(letters.join('')).toBe(words.textContent!.replaceAll(' ', ''));
	});

	it('buying a row 1-2 cell commits no side', () => {
		const { container } = mount(gameWithAp(1000, { 'elbow-grease': 1, 'steady-hand': 1 }));
		expect(container.querySelector('.choice-label')!.textContent).toContain('choose one');
		expect(cellButton(container, 'deep study').classList.contains('excluded')).toBe(false);
	});

	it('keeps a lesson a mystery until it is tapped, and shows all of it once learned', async () => {
		const { container, game } = mount();
		for (const [i, s] of game.adventure.getApScalers().entries()) {
			const card = container.querySelectorAll('button.scaler')[i];
			const note = scalerOpenNote(s.opens, s.progress);
			expect(s.open).toBe(false);
			expect(card.textContent).toContain(s.name);
			for (const hidden of [note, s.description, 'AP']) {
				expect(card.textContent).not.toContain(hidden);
			}
			await fireEvent.click(card);
			expect(card.textContent).toContain(note);
			expect(card.textContent).not.toContain(s.description);
			await fireEvent.click(card);
			expect(card.textContent).not.toContain(note);
		}
		cleanup();

		const learned = gameWithAp(1e6);
		const ids = learned.adventure.getApScalers().map(({ id }) => id);
		learned.adventure.load({ ...learned.adventure.serialize(), learned: ids });
		const open = mount(learned).container.querySelectorAll('button.scaler');
		for (const [i, s] of learned.adventure.getApScalers().entries()) {
			expect(open[i].textContent).toContain(`${formatValue(s.nextCost, COST_PILL)} AP`);
			expect(open[i].textContent).toContain(s.description);
			expect(open[i].textContent).toContain(scalerNextEffect(s.id, 0)!);
		}
		await fireEvent.click(open[0]);
		expect(learned.adventure.getApUpgradeLevel(ids[0])).toBe(1);
	});

	it('says per level in every AP description', () => {
		const { container, game } = mount();
		const per = game.adventure
			.getApGrid()
			.filter((c) => c.maxLevel > 1)
			.map((c) => c.description);
		for (const d of per) expect(d).toContain('per level');
		for (const s of game.adventure.getApScalers()) expect(s.description).toContain('per level');
		expect(container.textContent).not.toMatch(/ a level( to| while|[.,])/);
	});

	it('has no details panel or tap-to-buy toggle', () => {
		const { container } = mount();
		expect(container.querySelector('.upgrade-details')).toBeNull();
		expect(container.querySelector('[role="switch"], input[type="checkbox"]')).toBeNull();
	});

	it('buys an affordable cell with one click, even when config has tap to buy off', async () => {
		const { container, game } = mount();
		const cost = game.adventure.getApUpgradeCost('light-pack')!;
		await fireEvent.click(cellButton(container, 'light pack'));
		expect(game.adventure.getApUpgradeLevel('light-pack')).toBe(1);
		expect(game.adventure.getAp()).toBe(100 - cost);
		expect(cellButton(container, 'light pack').textContent).toContain('1/');
	});

	it('does nothing when a cell is locked, excluded or unaffordable, and says why', async () => {
		const { container, game } = mount();
		const haggling = cellButton(container, 'muscle memory');
		expect(haggling.textContent).toContain('locked: buy quiet study first.');
		await fireEvent.click(haggling);
		expect(game.adventure.getApUpgradeLevel('haggling')).toBe(0);

		const broke = mount(gameWithAp(0));
		await fireEvent.click(cellButton(broke.container, 'light pack'));
		expect(broke.game.adventure.getApUpgradeLevel('light-pack')).toBe(0);

		const { container: c2 } = mount(
			gameWithAp(1000, { 'elbow-grease': 1, 'steady-hand': 1, 'in-the-zone': 1 })
		);
		expect(cellButton(c2, 'deep study').textContent).toContain('excluded');
	});
});

describe('AP display helpers', () => {
	it('counts what is affordable for the nav badge', () => {
		const g = gameWithAp(100);
		const buyable = [...g.adventure.getApGrid(), ...g.adventure.getApScalers()].filter(
			(u) => u.affordable
		);
		expect(buyable.length).toBeGreaterThan(0);
		expect(countAffordableAp(g.adventure.getApGrid(), g.adventure.getApScalers())).toBe(
			buyable.length
		);
		const broke = gameWithAp(0);
		expect(countAffordableAp(broke.adventure.getApGrid(), broke.adventure.getApScalers())).toBe(0);
	});

	it('words a scaler\u2019s next level from its data', () => {
		expect(scalerNextEffect('supply-lines', 0)).toContain('÷1.1');
		expect(scalerNextEffect('supply-lines', 1)).toContain('÷1.2');
		expect(scalerNextEffect('bounty', 0)).toContain('+10% AP');
		expect(scalerNextEffect('disciplines-echo', 0)).toContain('share of discipline');
		expect(scalerNextEffect('fresh-perspective', 1)).toContain('×2.25');
		expect(scalerNextEffect('nope', 0)).toBeNull();
	});

	it('says what opens a life lesson and how far along it is, never rounding up to met', () => {
		expect(scalerOpenNote({ defeats: 3 }, 1)).toBe('lose 1/3 fights.');
		expect(scalerOpenNote({ entryGrowth: 2 }, 1.99)).toContain('×1.9/×2');
		expect(scalerOpenNote({ apSpent: 1000 }, 999.9)).toContain('999/1,000 AP');
		expect(scalerOpenNote({ stat: 18 }, 12)).toContain('12/18');
		expect(scalerOpenNote({ levelHours: 3 }, 2.99)).toContain('2.9/3 hours');
	});

	it('words the locked and excluded notes', () => {
		const excluded = { status: 'excluded', needs: 'steady hand' } as const;
		expect(cellStatusNote({ status: 'open', needs: 'light pack' })).toBeNull();
		expect(cellStatusNote(excluded)).toContain('other side');
		// Unnamed until the retreat teaser reveals (0021 §1)
		expect(cellStatusNote(excluded)).not.toMatch(/retreat/);
		expect(cellStatusNote(excluded, true)).toMatch(/retreat/);
	});
});
