import { z } from 'zod';
import type { AdventureGoal } from '#lib/game.ts';
import yaml from './where-am-i.yaml';

const text = z.string().min(1);
const texts = z.record(z.string(), text);

const words = z
	.object({
		title: text,
		here: text,
		lines: z
			.object({
				'first-run': text,
				far: text,
				near: text,
				'boss-unseen': text,
				'boss-met': text,
				'boss-beaten': text,
				marathon: text
			})
			.strict(),
		/** Share of an area's wins from which `near` replaces `far` */
		nearShare: z.number().min(0).max(1),
		places: texts,
		bosses: texts,
		wayOut: texts
	})
	.strict()
	.parse(yaml);

function lineFor(goal: AdventureGoal): keyof typeof words.lines {
	switch (goal.kind) {
		case 'open-area':
			return goal.have / goal.need >= words.nearShare ? 'near' : 'far';
		case 'open-marathon':
			return 'boss-beaten';
		case 'boss':
			return goal.met ? 'boss-met' : 'boss-unseen';
		default:
			return goal.kind;
	}
}

/** What the character says about where they are (0029 §2) */
export function whereAmI(goal: AdventureGoal): { title: string; here: string; line: string } {
	const zone = goal.area.split('/')[0];
	const fill = (template: string) =>
		template
			.replace('<place>', words.places[goal.area])
			.replace('<boss>', words.bosses[zone])
			.replace('<way out>', words.wayOut[zone]);
	return { title: words.title, here: fill(words.here), line: fill(words.lines[lineFor(goal)]) };
}
