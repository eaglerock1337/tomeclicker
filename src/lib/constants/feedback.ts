/** A Google Form that opens with the game version and progress filled in (HANDOFF "end of content") */
export interface FeedbackForm {
	/** The form's address, ending in `/viewform` */
	url: string;
	/** The `entry.<number>` names of its first two questions, from "get pre-filled link" */
	versionField: string;
	progressField: string;
}

/** For players who ran out of content (form 2). Null until the operator has made it: no link shows */
export const END_FORM: FeedbackForm | null = null;

export function feedbackLink(form: FeedbackForm, version: string, progress: string): string {
	const query = new URLSearchParams({
		usp: 'pp_url',
		[form.versionField]: version,
		[form.progressField]: progress
	});
	return `${form.url}?${query}`;
}
