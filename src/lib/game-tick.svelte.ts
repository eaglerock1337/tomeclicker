// The one bridge between the plain Game and runes components (design 0011 §1).
// Game and the managers stay free of signals; whoever mutates the game (the
// root's 100 ms loop, a load, a tab-lock swap) calls bump() afterwards, and
// runes components read game data through the tick so they re-run.
//
// A module-level counter, not tied to a Game instance, so it survives the
// root replacing `game` with `new Game()`. It is a plain $state(0) rather than
// createSubscriber: see 0011 §1 for why.

let version = $state(0);

export const tick = {
	/** Reading this inside a $derived/$effect/template subscribes it to every bump(). */
	get current(): number {
		return version;
	},
	/** Call after any mutation of the game that the UI should see. */
	bump(): void {
		version += 1;
	}
};

/**
 * Read from the game through the tick, so the read is never untracked.
 * Prefer this to touching `game` directly in a runes component.
 */
export function fromGame<G, T>(game: G, read: (game: G) => T): T {
	void tick.current;
	return read(game);
}
