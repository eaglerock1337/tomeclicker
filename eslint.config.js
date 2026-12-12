import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';

// Flat config (ESLint 9+). Lints JS, TS and Svelte (including
// <script lang="ts">). Type-aware rules are not enabled: they need a full
// program build per lint run, and svelte-check already type-checks.
export default ts.config(
	{
		ignores: ['docs/', 'build/', '.svelte-kit/', 'coverage/', 'package/', '.claude/worktrees/']
	},
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs.recommended,
	prettier,
	...svelte.configs.prettier,
	{
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: { ...globals.browser, ...globals.node }
		},
		rules: {
			// Leading underscore marks a deliberately unused binding (e.g. a legacy-mode
			// argument passed only so a template call re-runs).
			'@typescript-eslint/no-unused-vars': [
				'error',
				{ argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }
			],
			// Warn, not error: existing `any`s are mostly YAML/save boundaries that want zod
			// types, not casts. Ratchet: don't add new ones.
			'@typescript-eslint/no-explicit-any': 'warn'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: { parser: ts.parser }
		}
	}
);
