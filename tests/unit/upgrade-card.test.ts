import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import UpgradeCard, { type CardModel } from '#lib/components/UpgradeCard.svelte';

afterEach(() => cleanup());

function model(over: Partial<CardModel> = {}): CardModel {
	return {
		id: 'x',
		name: 'click power',
		level: 'lv 1/5',
		effect: '+1 per click',
		total: '+1 total',
		cost: '10',
		affordable: true,
		maxed: false,
		label: 'click power. lv 1/5. cost: 10 EXP',
		onSelect: vi.fn(),
		onBuy: vi.fn(),
		...over
	};
}

describe('UpgradeCard', () => {
	it('opens details on tap when tap-to-buy is off', async () => {
		const card = model();
		const { container } = render(UpgradeCard, { props: { card } });
		await fireEvent.click(container.querySelector('button.upgrade-btn')!);
		expect(card.onSelect).toHaveBeenCalledOnce();
		expect(card.onBuy).not.toHaveBeenCalled();
	});

	it('buys an affordable card on tap in tap-to-buy mode and shows the details strip', async () => {
		const card = model();
		const { container } = render(UpgradeCard, { props: { card, tapToBuy: true } });
		await fireEvent.click(container.querySelector('button.upgrade-btn')!);
		expect(card.onBuy).toHaveBeenCalledOnce();
		await fireEvent.click(container.querySelector('button.details-strip')!);
		expect(card.onSelect).toHaveBeenCalledOnce();
	});

	it('is inert in tap-to-buy mode when unaffordable', async () => {
		const card = model({ affordable: false });
		const { container } = render(UpgradeCard, { props: { card, tapToBuy: true } });
		const btn = container.querySelector('button.upgrade-btn')!;
		expect(btn.getAttribute('aria-disabled')).toBe('true');
		await fireEvent.click(btn);
		expect(card.onBuy).not.toHaveBeenCalled();
	});

	it('reflects state classes and the max badge', () => {
		const { container } = render(UpgradeCard, {
			props: { card: model({ affordable: false, maxed: true }), selected: true, flash: true }
		});
		const root = container.querySelector('.card')!;
		for (const c of ['selected', 'maxed', 'flash']) expect(root.classList).toContain(c);
		expect(container.querySelector('.max-badge')?.textContent).toBe('max');
	});

	it('renders a preview tile with no buttons', () => {
		const { container } = render(UpgradeCard, {
			props: { preview: { name: 'insight', label: 'unlocks at lv 5' } }
		});
		expect(container.querySelector('.card.preview')).not.toBeNull();
		expect(container.querySelector('button')).toBeNull();
		expect(container.textContent).toContain('unlocks at lv 5');
	});

	it('keeps the effect and the cost pill in one wrapping row so a long cost drops down, not off the card', () => {
		// happy-dom has no layout, so this pins the structure the CSS relies on: the
		// pill and the effect text share the flex-wrap foot (clipped cost, 2026-12-21)
		const { container } = render(UpgradeCard, { props: { card: model({ cost: '1.171 T' }) } });
		const foot = container.querySelector('.upgrade-foot')!;
		expect(foot.querySelector('.upgrade-benefit')).not.toBeNull();
		expect(foot.querySelector('.upgrade-cost')?.textContent).toBe('1.171 T EXP');
	});
});

describe('UpgradeCard cost pill', () => {
	it('shows the compact cost and keeps the full cost in the title', () => {
		const card = model({ cost: '1.2e12', costFull: '1.171e12' });
		const { container } = render(UpgradeCard, { props: { card } });
		const pill = container.querySelector('.upgrade-cost')!;
		expect(pill.textContent).toBe('1.2e12 EXP');
		expect(pill.getAttribute('title')).toBe('1.171e12 EXP');
	});
});
