/* eslint-disable-next-line @typescript-eslint/ban-ts-comment -- a CI script, untyped like the others here */
// @ts-nocheck
// One release per merged PR (0032). A GitHub stack lands on main as one push, and
// semantic-release makes one version per run, so this uses its commit analyzer and
// release notes once for each PR that landed since the last tag.
//
// Usage: node scripts/release.mjs             tag and publish what is on HEAD (CI only)
//        node scripts/release.mjs --dry-run [ref]   print the plan, counting open PRs too
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { analyzeCommits } from '@semantic-release/commit-analyzer';
import { generateNotes } from '@semantic-release/release-notes-generator';

const REPO = process.env.GITHUB_REPOSITORY ?? 'eaglerock1337/tomeclicker';

/** Types not listed here follow the analyzer's defaults: only a breaking change releases, as a major */
const RELEASE_RULES = [
	{ type: 'feat', release: 'minor' },
	{ type: 'fix', release: 'patch' },
	{ type: 'perf', release: 'patch' },
	{ type: 'improvement', release: 'patch' },
	{ type: 'refactor', release: 'patch' },
	{ type: 'docs', release: false },
	{ type: 'chore', release: false },
	{ type: 'style', release: false },
	{ type: 'test', release: false },
	{ type: 'ci', release: false }
];

/** Rebasing changes a commit's SHA but keeps its author date and title. */
export const commitKey = ({ date, message }) =>
	`${Math.floor(Date.parse(date) / 1000)} ${message.split('\n')[0]}`;

/**
 * Splits commits (oldest first) after each one that ends a PR. What follows the
 * last PR, such as a direct push, is a group of its own.
 */
export function groupByPr(commits, isPrEnd) {
	const groups = [[]];
	for (const commit of commits) {
		groups.at(-1).push(commit);
		if (isPrEnd(commit)) groups.push([]);
	}
	return groups.filter((group) => group.length > 0);
}

export function bump(version, type) {
	const [major, minor, patch] = version.split('.').map(Number);
	if (type === 'major') return `${major + 1}.0.0`;
	return type === 'minor' ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
}

const quiet = { log() {}, error: console.error };

const notesFor = (commits, lastRelease, nextRelease) =>
	generateNotes(
		{},
		{
			cwd: process.cwd(),
			logger: quiet,
			commits,
			lastRelease,
			nextRelease,
			options: { repositoryUrl: `https://github.com/${REPO}` }
		}
	);

/** The releases to make. A group that releases nothing joins the next one's notes. */
export async function planReleases(groups, lastTag, lastSha) {
	const releases = [];
	let last = { version: lastTag.replace(/^v/, ''), gitTag: lastTag, gitHead: lastSha };
	let commits = [];
	for (const group of groups) {
		commits = [...commits, ...group];
		const context = { cwd: process.cwd(), logger: quiet, commits };
		const type = await analyzeCommits({ releaseRules: RELEASE_RULES }, context);
		if (!type) continue;
		const version = bump(last.version, type);
		const next = { version, gitTag: `v${version}`, gitHead: group.at(-1).hash };
		const notes = await notesFor(commits, last, next);
		releases.push({ ...next, notes });
		last = next;
		commits = [];
	}
	return releases;
}

const run = (command, args, options) =>
	execFileSync(command, args, { encoding: 'utf8', ...options }).trim();
const git = (...args) => run('git', args);
const api = (path, jq) => JSON.parse(run('gh', ['api', `repos/${REPO}/${path}`, '--jq', jq]));

function commitsSince(tag, ref) {
	return git('log', '--reverse', '-z', '--format=%H%n%aI%n%cI%n%B', `${tag}..${ref}`)
		.split('\0')
		.filter(Boolean)
		.map((entry) => {
			const [hash, date, committerDate, ...body] = entry.split('\n');
			return { hash, date, committerDate, message: body.join('\n').trim() };
		});
}

/**
 * Finds where each PR ends. GitHub links a landed commit to its PR only for the
 * last one of a stacked PR, so this looks for each PR's own last commit instead.
 */
function prEndFinder(since, includeOpen) {
	const prs = api(
		'pulls?state=all&sort=updated&direction=desc&per_page=100',
		'[.[] | { state, merged_at, merge_commit_sha, head: .head.sha }]'
	).filter((pr) => (pr.merged_at ? pr.merged_at > since : includeOpen && pr.state === 'open'));
	// A squash merge has a title of its own, but there GitHub's link does work
	const shas = new Set(prs.map((pr) => pr.merge_commit_sha));
	const keys = new Set(
		prs.map((pr) =>
			commitKey(api(`commits/${pr.head}`, '.commit | { date: .author.date, message }'))
		)
	);
	return (commit) => shas.has(commit.hash) || keys.has(commitKey(commit));
}

/** The newest tags without a GitHub release, oldest first */
function missingReleases() {
	const tags = git('tag', '--merged', 'HEAD', '--list', 'v[0-9]*', '--sort=-v:refname').split('\n');
	const released = new Set(api('releases?per_page=100', '[.[].tag_name]'));
	return tags
		.slice(0, 20)
		.map((tag, i) => ({ tag, previous: tags[i + 1], latest: i === 0 }))
		.filter(({ tag, previous }) => previous && !released.has(tag))
		.reverse();
}

/**
 * Writes the releases from the tags, not from this run's plan: a run that failed
 * after pushing its tags is made good by running it again, or by the next one.
 */
async function publishMissing() {
	for (const { tag, previous, latest } of missingReleases()) {
		const at = (gitTag) => ({
			gitTag,
			version: gitTag.slice(1),
			gitHead: git('rev-parse', `${gitTag}^{commit}`)
		});
		const input = await notesFor(commitsSince(previous, tag), at(previous), at(tag));
		run(
			'gh',
			[
				'release',
				'create',
				tag,
				'-R',
				REPO,
				'--verify-tag',
				'-t',
				tag,
				`--latest=${latest}`,
				'-F',
				'-'
			],
			{ input }
		);
		console.log(`Published ${tag}.`);
	}
}

async function main() {
	const dryRun = process.argv[2] === '--dry-run';
	const ref = (dryRun && process.argv[3]) || 'HEAD';
	const lastTag = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', ref);
	if (!dryRun && !process.env.CI) throw new Error('releases are made by CI: use --dry-run here');
	await tagReleases(lastTag, ref, dryRun);
	if (dryRun) return;

	// GitHub's API can fail for a moment. A release it made anyway isn't missing next time
	for (let tries = 1; ; tries++) {
		try {
			return await publishMissing();
		} catch (error) {
			if (tries === 4) throw error;
			console.log(`Publishing failed, trying again: ${error.message}`);
			await new Promise((resolve) => setTimeout(resolve, 15_000));
		}
	}
}

async function tagReleases(lastTag, ref, dryRun) {
	const commits = commitsSince(lastTag, ref);
	if (commits.length === 0) return console.log(`Nothing new since ${lastTag}.`);

	const since = new Date(git('log', '-1', '--format=%cI', lastTag))
		.toISOString()
		.replace('.000', '');
	let isPrEnd = prEndFinder(since, dryRun);
	// GitHub may take a moment to mark the PRs of a fresh push as merged
	for (let tries = 0; !dryRun && !isPrEnd(commits.at(-1)) && tries < 3; tries++) {
		await new Promise((resolve) => setTimeout(resolve, 10_000));
		isPrEnd = prEndFinder(since, dryRun);
	}
	const groups = groupByPr(commits, isPrEnd);
	const releases = await planReleases(groups, lastTag, git('rev-parse', `${lastTag}^{commit}`));
	console.log(`${commits.length} commits in ${groups.length} PRs since ${lastTag}.`);
	for (const { gitTag, gitHead, notes } of releases) {
		console.log(`\n${gitTag} at ${gitHead.slice(0, 7)}\n${notes}`);
	}
	if (dryRun || releases.length === 0) return;

	// All tags or none, so a failed run can simply be run again
	for (const { gitTag, gitHead } of releases) git('tag', gitTag, gitHead);
	git('push', '--atomic', 'origin', ...releases.map((r) => `refs/tags/${r.gitTag}`));
	// The workflow deploys this one only
	appendFileSync(process.env.GITHUB_OUTPUT, `tag=${releases.at(-1).gitTag}\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
