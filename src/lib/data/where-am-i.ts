import { z } from 'zod';
import type { AdventureGoal } from '#lib/game.ts';
import yaml from './where-am-i.yaml';

const text = z.string().min(1);
const texts = z.record(z.string(), text);

const words = z
	.object({
		title: text,
		here: text,
		/** From this share of an area's wins, lowest first */
		winning: z.array(z.object({ from: z.number().min(0).max(1), line: text }).strict()).nonempty(),
		lines: z
			.object({
				'boss-unseen': text,
				'boss-met': text,
				'boss-beaten': text,
				marathon: text
			})
			.strict(),
		places: texts,
		bosses: texts,
		wayOut: texts
	})
	.strict()
	.parse(yaml);

function lineFor(goal: AdventureGoal): string {
	switch (goal.kind) {
		case 'first-run':
			return words.winning[0].line;
		case 'open-area': {
			const share = goal.have / goal.need;
			return (words.winning.findLast(({ from }) => share >= from) ?? words.winning[0]).line;
		}
		case 'open-marathon':
			return words.lines['boss-beaten'];
		case 'boss':
			return words.lines[goal.met ? 'boss-met' : 'boss-unseen'];
		case 'marathon':
			return words.lines.marathon;
	}
}

/** What the character says about where they are (0029 §2) */
export function whereAmI(goal: AdventureGoal): { title: string; text: string } {
	const zone = goal.area.split('/')[0];
	const fill = (template: string) =>
		template
			.replace('<place>', words.places[goal.area])
			.replace('<boss>', words.bosses[zone])
			.replace('<way out>', words.wayOut[zone]);
	const line = lineFor(goal);
	const text = line.includes('<place>') ? line : `${words.here} ${line}`;
	return { title: words.title, text: fill(text) };
}
