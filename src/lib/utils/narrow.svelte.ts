/**
 * Reactive "is the screen too narrow for long number names". The long suffix
 * form ("33.751 billion") overflows the header and stat lines on a phone, so
 * those places force the short form below this width.
 */
const QUERY = '(max-width: 600px)';

export const narrowScreen = $state({ value: false });

/** The same width, read once: for a default picked when a component mounts */
export const isPhone = () => typeof matchMedia === 'function' && matchMedia(QUERY).matches;

/** Call once from a component's setup; tracks the query and cleans up on destroy. */
export function trackNarrowScreen(): void {
	$effect(() => {
		if (typeof matchMedia !== 'function') return;
		const query = matchMedia(QUERY);
		const update = () => (narrowScreen.value = query.matches);
		update();
		query.addEventListener('change', update);
		return () => query.removeEventListener('change', update);
	});
}
