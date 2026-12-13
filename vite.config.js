import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import yaml from '@rollup/plugin-yaml';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const isGitHubPages = process.env.GITHUB_PAGES === 'true';

// Shown on the About page as "0.8.0 (deadbee)": the release version plus the
// commit, matching the 7-character SHA GitHub shows. CI passes APP_SHA, since a
// PR checkout is GitHub's merge commit and Docker builds have no .git.
function commitSha() {
	if (process.env.APP_SHA) return process.env.APP_SHA.slice(0, 7);
	try {
		return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return '';
	}
}
const baseVersion =
	process.env.APP_VERSION || JSON.parse(readFileSync('./package.json', 'utf8')).version;
const sha = commitSha();
const appVersion = sha ? `${baseVersion} (${sha})` : baseVersion;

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
				name: appVersion,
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
