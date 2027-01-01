import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';
import yaml from '@rollup/plugin-yaml';

// Balance simulator (design 0014). Separate from vitest.config.ts so the slow
// full run stays out of `npm run validate`; same plugins so #lib and YAML
// imports resolve exactly as in the game.
export default defineConfig({
	plugins: [sveltekit(), yaml()],
	test: {
		include: ['tests/sim/**/*.sim.ts'],
		// The long ones run only when asked for by name. It also keeps `sim -- gear`,
		// which filters by substring, to the gear sizing sim alone.
		exclude: ['arrivals', 'gear-progression', 'playstyles', 'retreat']
			.filter((name) => !process.argv.includes(name))
			.map((name) => `tests/sim/${name}.sim.ts`),
		environment: 'happy-dom',
		globals: true,
		testTimeout: 600_000,
		// Print the table straight to the terminal, without per-test console headers
		disableConsoleIntercept: true
	}
});
