import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import DetailsPanel from '#lib/components/DetailsPanel.svelte';

afterEach(() => cleanup());

const text = (t: string) =>
	createRawSnippet(() => ({ render: () => `<p class="effect">${t}</p>` }));
const button = (t: string) =>
	createRawSnippet(() => ({ render: () => `<button class="purchase-btn">${t}</button>` }));

describe('DetailsPanel', () => {
	it('shows the prompt when there is no title', () => {
		const { container } = render(DetailsPanel);
		expect(container.querySelector('.select-prompt')?.textContent).toBe(
			'select an upgrade to view details'
		);
		expect(container.querySelector('.details-header')).toBeNull();
	});

	it('uses a custom empty prompt', () => {
		const { container } = render(DetailsPanel, { props: { emptyText: 'select an entry.' } });
		expect(container.querySelector('.select-prompt')?.textContent).toBe('select an entry.');
	});

	it('renders the title, body and actions snippets', () => {
		const { container } = render(DetailsPanel, {
			props: { title: 'click power', children: text('hello'), actions: button('buy') }
		});
		expect(container.querySelector('h2')?.textContent).toBe('click power');
		expect(container.querySelector('.details-content')?.textContent).toBe('hello');
		expect(container.querySelector('.details-actions .purchase-btn')?.textContent).toBe('buy');
	});

	it('omits the actions footer when none is given', () => {
		const { container } = render(DetailsPanel, { props: { title: 'a', children: text('b') } });
		expect(container.querySelector('.details-actions')).toBeNull();
	});

	it('marks a prose panel so phones lay it out for reading', () => {
		const { container } = render(DetailsPanel, { props: { title: 'a', reading: true } });
		expect(container.querySelector('.upgrade-details')!.classList).toContain('reading');
	});

	it('calls onclose from the close button', async () => {
		const onclose = vi.fn();
		const { container } = render(DetailsPanel, { props: { title: 'a', onclose } });
		await fireEvent.click(container.querySelector('button.close-btn')!);
		expect(onclose).toHaveBeenCalledOnce();
	});
});
