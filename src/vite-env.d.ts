/// <reference types="svelte" />
/// <reference types="vite/client" />

// Declaration for YAML imports via @rollup/plugin-yaml
declare module '*.yaml' {
	// Untyped until a loader's zod schema (or cast) checks it
	const content: unknown;
	export default content;
}
