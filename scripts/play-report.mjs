// Prints how a game was played, from an exported save's play log (design 0036).
//
// Usage: npm run play:report -- <save.json> [--all]
//   --all lists every event, not only the splits
import { readFileSync } from 'node:fs';
import { SAMPLE_FIELDS } from '../src/lib/constants/play-log.ts';

const [file, ...flags] = process.argv.slice(2);
if (!file) {
	console.error('usage: npm run play:report -- <save.json> [--all]');
	process.exit(1);
}
const save = JSON.parse(readFileSync(file, 'utf8'));
const log = save.gameState?.playLog;
if (!log) {
	console.error('this save has no play log: it was last written before save 3.4.');
	process.exit(1);
}

/** @param {number} s */
const time = (s) => {
	const pad = (/** @type {number} */ n) => String(Math.floor(n)).padStart(2, '0');
	return `${Math.floor(s / 3600)}:${pad((s % 3600) / 60)}:${pad(s % 60)}`;
};
/** @param {number[]} row */
const named = (row) => Object.fromEntries(SAMPLE_FIELDS.map((field, i) => [field, row[i] ?? 0]));
/** @param {number} part @param {number} whole */
const share = (part, whole) => `${time(part)} (${whole ? Math.round((part / whole) * 100) : 0}%)`;

const ms = log.ms;
const since = log.sincePlayMs / 1000;
const played = save.gameState.playTimeMs / 1000 - since;
console.log(
	`save ${save.saveVersion}, game ${save.appVersion}, started ${new Date(log.startedAt)}`
);
if (since > 0) console.log(`the log starts ${time(since)} into the game`);
console.log(`\nplay time    ${time(played)}, over ${time((log.lastAt - log.startedAt) / 1000)}`);
for (const key of ['engaged', 'clicking', 'research', 'training', 'adventure', 'nothing']) {
	console.log(`  ${key.padEnd(10)} ${share(ms[key] / 1000, played)}`);
}
console.log(`away         ${time(ms.away / 1000)}\nhidden       ${time(ms.hidden / 1000)}`);

console.log(`\nper stretch of ${time(log.sampleSeconds * Math.ceil(log.samples.length / 24))}`);
console.log('   play      level  engaged clicking  empty   away      taps   deaths  lifetime EXP');
const step = Math.max(1, Math.ceil(log.samples.length / 24));
let before = named([]);
log.samples
	.filter((/** @type {number[]} */ _, /** @type {number} */ i) => i % step === 0)
	.forEach((/** @type {number[]} */ row) => {
		const now = named(row);
		const span = now.playSeconds - before.playSeconds;
		const pct = (/** @type {string} */ key) =>
			`${span > 0 ? Math.round(((now[key] - before[key]) / span) * 100) : 0}%`.padStart(7);
		console.log(
			`${time(now.playSeconds).padStart(9)} ${String(now.level).padStart(5)}  ${pct('engaged')}  ${pct('clicking')} ${pct('nothing')} ` +
				`${time(now.away - before.away).padStart(8)} ${String(now.taps - before.taps).padStart(7)} ${String(now.deaths - before.deaths).padStart(7)}  ${now.lifetimeExp.toExponential(2)}`
		);
		before = now;
	});

const SPLIT = /^(retreats|level|named|adventure|win|kill|marathon|kp)\b/;
console.log(`\n${flags.includes('--all') ? 'events' : 'splits'} (play time, clock time)`);
for (const [play, clock, key, value] of log.events) {
	if (!flags.includes('--all') && !SPLIT.test(key)) continue;
	console.log(`${time(play).padStart(9)} ${time(clock).padStart(9)}  ${key} ${value}`);
}
