import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import yaml from '@rollup/plugin-yaml';

export default defineConfig({
	plugins: [sveltekit(), yaml()],
	// Resolve svelte to its client build so runes (effects, flushSync) run in unit tests of .svelte.ts modules
	resolve: { conditions: ['browser'] },
	test: {
		include: ['tests/**/*.{test,spec}.{js,ts}'],
		environment: 'happy-dom',
		coverage: {
			provider: 'v8',
			reporter: ['text', 'json', 'html'],
			include: ['src/lib/**/*.{js,ts}'],
			exclude: [
				'src/lib/**/*.spec.{js,ts}',
				'src/lib/**/*.test.{js,ts}',
				'**/*.d.ts',
				'**/*.config.*'
			],
			// Coverage ratchet: floors are the measured values rounded down, and
			// autoUpdate raises them (never lowers them) whenever a coverage run beats
			// them. Commit the bumped numbers with your change. Lowering a floor is a
			// deliberate, reviewed edit (ROADMAP: health pass).
			thresholds: {
				lines: 96,
				functions: 95,
				// 69, not the old 75: Vitest 5 measures branches more strictly (operator-approved drop, v0.7.0).
				// 86, not 87: the 0021 Bestiary slice lands at 86.99% in CI (operator-approved drop, PR #101).
				branches: 90,
				statements: 95,
				autoUpdate: (newThreshold: number) => Math.floor(newThreshold)
			}
		},
		globals: true
	}
});
