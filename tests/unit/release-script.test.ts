// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { bump, commitKey, groupByPr, planReleases } from '../../scripts/release.mjs';

const commit = (hash: string, message: string) => ({ hash, message });
const plan = async (groups: ReturnType<typeof commit>[][], from = 'v0.72.1') =>
	(await planReleases(groups, from, 'base')).map((r: { gitTag: string; gitHead: string }) => [
		r.gitTag,
		r.gitHead
	]);

describe('release script (0032)', () => {
	it('gives each PR its own version, on its last commit', async () => {
		const stack = [
			[commit('a1', 'feat: one'), commit('a2', 'fix: one')],
			[commit('b1', 'fix(ui): two')],
			[commit('c1', 'feat: three')]
		];
		expect(await plan(stack)).toEqual([
			['v0.73.0', 'a2'],
			['v0.73.1', 'b1'],
			['v0.74.0', 'c1']
		]);
	});

	it('gives a PR without a releasable commit no version', async () => {
		expect(await plan([[commit('a', 'docs: one')], [commit('b', 'feat: two')]])).toEqual([
			['v0.73.0', 'b']
		]);
		expect(await plan([[commit('a', 'ci: one')]])).toEqual([]);
	});

	it('releases 0.100.0 from a v0.99.0 tag', async () => {
		expect(await plan([[commit('a', 'feat: share it')]], 'v0.99.0')).toEqual([['v0.100.0', 'a']]);
	});

	it('bumps like semver', () => {
		expect(bump('0.72.9', 'patch')).toBe('0.72.10');
		expect(bump('0.72.9', 'major')).toBe('1.0.0');
	});

	it('splits after each PR, with a direct push in a group of its own', () => {
		const commits = ['a1', 'a2', 'b1', 'x'];
		const ends = new Set(['a2', 'b1']);
		expect(groupByPr(commits, (c: string) => ends.has(c))).toEqual([['a1', 'a2'], ['b1'], ['x']]);
	});

	it('knows a commit again after a rebase, whatever the time zone', () => {
		const message = 'feat: one\n\nbody';
		expect(commitKey({ date: '2026-12-30T17:52:58Z', message })).toBe(
			commitKey({ date: '2026-12-30T12:52:58-05:00', message: 'feat: one' })
		);
	});
});
