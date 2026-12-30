// The links to the operator's two forms. No test pins their wording
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/svelte';
import PageHarness from '../components/PageHarness.svelte';
import About from '#lib/views/about.svelte';
import Knowledge from '#lib/views/knowledge.svelte';
import { loadZones } from '#lib/config/zones.ts';
import { emptyAdventureState } from '#lib/managers/adventure-manager.ts';
import { describeDevice, feedbackUrl } from '#lib/utils/feedback.ts';
import { KNOWLEDGE_NODES } from '#lib/utils/knowledge-display.ts';
import { GameBuilder } from '../helpers/gameFactory.ts';

// Only a real build has a version
vi.mock('$app/env', () => ({ version: '0.100.0 (abc1234)' }));

const { zones } = loadZones();
const newGame = () => new GameBuilder().withLevel(5).build();
const formLinks = (c: Element) =>
	[...c.querySelectorAll<HTMLAnchorElement>('a[href*="docs.google.com/forms"]')].map((a) => a.href);

afterEach(() => cleanup());

describe('feedback links', () => {
	it('fills in the version and level, and names no zone before adventure is open', () => {
		const url = new URL(feedbackUrl('general', newGame()));
		expect(url.searchParams.get('entry.547639058')).toBe('0.100.0 (abc1234)');
		expect(url.searchParams.get('entry.878547358')).toBe('level 5');
	});

	it('fills in the play time and the browser', () => {
		const game = newGame();
		game.playTimeMs = (12 * 60 + 34) * 60_000 + 56_000;
		const url = new URL(feedbackUrl('general', game));
		expect(url.searchParams.get('entry.1501813364')).toBe('12h 34m');
		expect(url.searchParams.get('entry.1762061899')).toContain(
			`${window.innerWidth}×${window.innerHeight}`
		);
	});

	const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
	const SAFARI = 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15';
	const CHROME = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0';
	it.each([
		[
			`Mozilla/5.0 (Linux; Android 10; K) ${CHROME} Mobile Safari/537.36`,
			5,
			'Android, Chrome 143, touch'
		],
		[
			`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Safari/537.36 Edg/143.0.0.0`,
			0,
			'Windows, Edge 143, no touch'
		],
		[
			'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
			0,
			'Linux, Firefox 146, no touch'
		],
		[`${MAC} ${SAFARI}`, 0, 'macOS, Safari 19, no touch'],
		[`${MAC} ${SAFARI}`, 5, 'iPadOS, Safari 19, touch'],
		['something else', 0, 'unknown system, unknown browser, no touch']
	])('describes %s', (userAgent, touch, expected) => {
		expect(describeDevice(userAgent, touch, 412, 915)).toBe(`${expected}, 412×915`);
	});

	it('names the furthest open zone', () => {
		const game = newGame();
		game.adventureModeUnlocked = true;
		game.checkStoryUnlocks();
		game.dismissStoryModal('act2-interlude');
		const progress = () => new URL(feedbackUrl('end', game)).searchParams.get('entry.281022622');
		expect(progress()).toBe(`level 5, ${zones[0].name}`);
		const areaCompletions = Object.fromEntries(
			[1, 2, 3, 4, 5].map((a) => [`zone-1/area-${a}`, 100])
		);
		game.adventure.load({ ...emptyAdventureState(), areaCompletions, marathonsWon: ['zone-1'] });
		expect(progress()).toBe(`level 5, ${zones[1].name}`);
	});

	it('is on the about page', () => {
		const { container } = render(PageHarness, { props: { page: About, game: newGame() } });
		expect(formLinks(container)).toHaveLength(1);
	});

	it('comes to the KP page once the main line, which opens the next tier, is owned', () => {
		const game = newGame();
		game.knowledge.ensureEarned(1000);
		const page = () => render(PageHarness, { props: { page: Knowledge, game } }).container;
		const main = KNOWLEDGE_NODES.filter((n) => n.main);
		for (const node of main) {
			expect(formLinks(page())).toHaveLength(0);
			cleanup();
			expect(game.knowledge.buy(node.id)).toBe(true);
		}
		const done = page();
		expect(formLinks(done)).toHaveLength(1);
		expect(done.querySelector('.out-of-content')!.textContent).toContain('tier 2');
		expect(new URL(formLinks(done)[0]).searchParams.get('entry.1266868861')).toBe('KP tier 2');
	});
});
