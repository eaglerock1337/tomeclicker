/**
 * Seedable randomness (design 0014 §2). The browser uses Math.random; the
 * balance simulator seeds it so one seed replays one exact run.
 *
 * Rolls come from named streams, each derived from the run seed, so adding a
 * new random mechanic (combat, drops) doesn't shift the rolls of existing ones.
 */

// crit: click and idle crits. combat: fight rolls (extra actions, 0006 §9a).
// drops: loot rolls (0006 §4), reserved for the drop tables. spawns: which
// enemies a run meets (0006 §8a spawn weights), kept apart from combat so a
// change to the spawn table doesn't shift the fight rolls. refunds: haggling's
// chance to refund part of an entry (0018). roaming: whether a fight is the
// roaming boss instead (0006 §8a), apart from spawns so a run without one keeps
// the lineup it always had. damage-player, damage-enemy: each
// side's per-hit damage roll (0023), apart from combat so turning the range on
// never shifts the action rolls. defense-player, defense-enemy: the offhand
// roll of the side being hit (deflect, block, parry; 0023). followup-player,
// followup-enemy: the follow-up roll of the side that acted. All four are drawn
// only when the relevant offhand exists, so fights without one never shift.
// dodge-player, dodge-enemy: whether the side being hit dodges (0030), drawn only by
// one faster than its attacker. elemental-player, elemental-enemy: whether a main hit adds elemental damage (0024 §6),
// drawn only by a fighter whose weapon can. regen: the player's chance to heal
// each round (0027 §2), drawn only with it.
export type RngStream =
	| 'crit'
	| 'combat'
	| 'drops'
	| 'spawns'
	| 'roaming'
	| 'refunds'
	| 'damage-player'
	| 'damage-enemy'
	| 'defense-player'
	| 'dodge-player'
	| 'dodge-enemy'
	| 'defense-enemy'
	| 'followup-player'
	| 'followup-enemy'
	| 'elemental-player'
	| 'elemental-enemy'
	| 'regen';

export interface Rng {
	/** A number in [0, 1) from the named stream. */
	next(stream: RngStream): number;
}

/** Production default: unseeded, every stream is Math.random. */
export const mathRandomRng: Rng = {
	next: () => Math.random()
};

/**
 * mulberry32: a small 32-bit PRNG, good enough for game rolls (not crypto).
 * https://gist.github.com/tommyettinger/46a874533244883189143505d203312c
 */
function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** FNV-1a hash of the stream name, mixed with the seed to derive a stream seed. */
function streamSeed(seed: number, stream: string): number {
	let h = 0x811c9dc5 ^ (seed >>> 0);
	for (let i = 0; i < stream.length; i++) {
		h ^= stream.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** A deterministic Rng: the same seed gives the same sequence on every stream. */
export function createSeededRng(seed: number): Rng {
	const streams = new Map<string, () => number>();
	return {
		next(stream) {
			let gen = streams.get(stream);
			if (!gen) {
				gen = mulberry32(streamSeed(seed, stream));
				streams.set(stream, gen);
			}
			return gen();
		}
	};
}
