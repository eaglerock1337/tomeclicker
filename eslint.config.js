import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

// Flat config (ESLint 9+). Same coverage as the old .eslintrc.cjs: only
// plain JS files are linted. TypeScript and Svelte linting is a separate
// follow-up (ROADMAP health pass).
export default [
	{
		ignores: [
			'**/*.svelte',
			'docs/',
			'build/',
			'.svelte-kit/',
			'coverage/',
			'package/',
			'.claude/worktrees/'
		]
	},
	js.configs.recommended,
	prettier,
	{
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: { ...globals.browser, ...globals.node }
		}
	}
];
