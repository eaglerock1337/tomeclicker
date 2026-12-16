import { describe, expect, it } from 'vitest';
import { pickEdgeCues, type NavSide } from '#lib/utils/nav-cues.ts';

const order = ['practice', 'upgrades', 'library', 'journal', 'settings', 'about'];
const hide = (entries: Record<string, NavSide>) => entries;

describe('pickEdgeCues', () => {
	it('shows nothing when nothing with a cue is hidden', () => {
		expect(pickEdgeCues(order, { upgrades: 'green' }, hide({}))).toEqual({
			left: null,
			right: null
		});
	});

	it('ignores hidden buttons without a cue', () => {
		expect(pickEdgeCues(order, {}, hide({ about: 'right', practice: 'left' }))).toEqual({
			left: null,
			right: null
		});
	});

	it('puts each cue on the side its button is hidden past', () => {
		const r = pickEdgeCues(
			order,
			{ upgrades: 'green', settings: 'blue' },
			hide({ upgrades: 'left', settings: 'right' })
		);
		expect(r.left).toEqual({ id: 'upgrades', cue: 'green' });
		expect(r.right).toEqual({ id: 'settings', cue: 'blue' });
	});

	it('picks the highest priority cue: yellow, green, blue, accent', () => {
		const cues = {
			upgrades: 'accent',
			library: 'blue',
			journal: 'green',
			settings: 'yellow'
		} as const;
		const all = hide({ upgrades: 'right', library: 'right', journal: 'right', settings: 'right' });
		expect(pickEdgeCues(order, cues, all).right?.cue).toBe('yellow');
		const noYellow = { ...cues, settings: undefined };
		expect(pickEdgeCues(order, noYellow, all).right?.cue).toBe('green');
		expect(pickEdgeCues(order, { upgrades: 'accent', library: 'blue' }, all).right?.cue).toBe(
			'blue'
		);
	});

	it('breaks ties toward the button nearest the visible area', () => {
		const cues = {
			practice: 'green',
			upgrades: 'green',
			journal: 'green',
			settings: 'green'
		} as const;
		const h = hide({ practice: 'left', upgrades: 'left', journal: 'right', settings: 'right' });
		const r = pickEdgeCues(order, cues, h);
		expect(r.left?.id).toBe('upgrades');
		expect(r.right?.id).toBe('journal');
	});

	it('ranks red just below yellow and above green', () => {
		const hidden = hide({ upgrades: 'left', library: 'left', journal: 'left' });
		expect(
			pickEdgeCues(order, { upgrades: 'green', library: 'red', journal: 'blue' }, hidden).left
		).toEqual({ id: 'library', cue: 'red' });
		expect(
			pickEdgeCues(order, { upgrades: 'yellow', library: 'red', journal: 'green' }, hidden).left
		).toEqual({ id: 'upgrades', cue: 'yellow' });
	});
});
