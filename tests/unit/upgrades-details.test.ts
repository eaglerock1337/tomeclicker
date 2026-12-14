import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import Upgrades from '#lib/views/upgrades.svelte';
import { Config } from '#lib/config.ts';
import { createGameAtLevel } from '../helpers/gameFactory.ts';

afterEach(() => cleanup());

/** Opens an upgrade's details panel by tapping its card (tap-to-buy off) */
async function openDetails(name: string) {
	const config = new Config();
	config.tapToBuy = false;
	// Level 3 shows Breakthrough (one level) beside the repeatable upgrades
	const { container } = render(Upgrades, { props: { game: createGameAtLevel(3), config } });
	const card = container.querySelector<HTMLButtonElement>(
		`button.upgrade-btn[aria-label^="details for ${name}."]`
	);
	expect(card).not.toBeNull();
	await fireEvent.click(card!);
	const panel = container.querySelector('.details-content');
	expect(panel).not.toBeNull();
	return panel!.textContent ?? '';
}

describe('upgrade details panel', () => {
	// 0002 round 3: the button already says owned, so a one-level upgrade has no status row
	it('shows no status row for a one-level upgrade', async () => {
		const text = await openDetails('breakthrough');
		expect(text).toContain('cost:');
		expect(text).not.toContain('status:');
		expect(text).not.toContain('level:');
	});

	it('keeps the level row for a repeatable upgrade', async () => {
		const text = await openDetails('click power');
		expect(text).toContain('level:');
		expect(text).toMatch(/level:\s*0\/\d+/);
	});
});
