import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { sveltekit } from '@sveltejs/kit/vite';
import yaml from '@rollup/plugin-yaml';

const isGitHubPages = process.env.GITHUB_PAGES === 'true';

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
				// Use APP_VERSION if set (git SHA for preview, package.json version for prod)
				name: process.env.APP_VERSION || Date.now().toString(),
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
