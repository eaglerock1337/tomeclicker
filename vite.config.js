import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import yaml from '@rollup/plugin-yaml';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const isGitHubPages = process.env.GITHUB_PAGES === 'true';

// The About page version (operator, 2026-12-13):
// - production release (APP_VERSION set by the Docker build): "0.8.0"
// - main, locally or on the Pages test site: "0.8.0 (deadbee)"
// - any other branch, including PR previews: "deadbee", since there's no release yet
// The SHA is the 7-character one GitHub shows. CI passes APP_SHA and APP_BRANCH,
// because a PR checkout is GitHub's merge commit on a detached HEAD.
/** @param {string} args */
function git(args) {
	try {
		return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return '';
	}
}
function appVersion() {
	if (process.env.APP_VERSION) return process.env.APP_VERSION;
	// The last release's tag (0032). package.json's version is only for a checkout without tags
	const version =
		git('describe --tags --abbrev=0 --match v[0-9]*').slice(1) ||
		JSON.parse(readFileSync('./package.json', 'utf8')).version;
	const sha = (process.env.APP_SHA || git('rev-parse HEAD')).slice(0, 7);
	const branch = process.env.APP_BRANCH || git('rev-parse --abbrev-ref HEAD');
	if (!sha) return version;
	return branch === 'main' ? `${version} (${sha})` : sha;
}

/** @type {import('vite').UserConfig} */
const config = {
	plugins: [
		// SvelteKit 3 takes its configuration here; svelte.config.js is no longer read.
		sveltekit({
			preprocess: vitePreprocess(),
			adapter: adapter({
				pages: isGitHubPages ? 'docs' : 'build',
				assets: isGitHubPages ? 'docs' : 'build',
				precompress: false
			}),
			paths: { base: '' },
			version: {
				name: appVersion(),
				// Kit 3 polls for new deployments hourly by default. Nothing reads
				// `updated`, so keep 2.x behaviour: no polling.
				pollInterval: 0
			}
		}),
		yaml()
	],
	optimizeDeps: { include: ['@lucide/svelte'] }
};

export default config;
