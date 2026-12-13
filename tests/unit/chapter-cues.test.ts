import { describe, it, expect } from 'vitest';
import { chapterArrowCues } from '#lib/utils/chapter-cues.ts';

const read = { unread: false, fresh: false };
const unread = { unread: true, fresh: false };
const fresh = { unread: true, fresh: true };
const off = { glow: false, pulse: false };

describe('chapterArrowCues', () => {
	it('is quiet when nothing is unread', () => {
		expect(chapterArrowCues([read, read, read], 1)).toEqual({ prev: off, next: off });
	});

	it('glows the next arrow for an unread entry in any later chapter', () => {
		expect(chapterArrowCues([read, read, unread], 0).next).toEqual({ glow: true, pulse: false });
		expect(chapterArrowCues([read, read, unread], 0).prev).toEqual(off);
	});

	it('glows the previous arrow for an unread entry in an earlier chapter', () => {
		expect(chapterArrowCues([unread, read, read], 2).prev).toEqual({ glow: true, pulse: false });
	});

	it('ignores the current chapter', () => {
		expect(chapterArrowCues([read, unread, read], 1)).toEqual({ prev: off, next: off });
	});

	it('pulses only for entries unlocked while the page is open', () => {
		expect(chapterArrowCues([read, unread, fresh], 0).next).toEqual({ glow: true, pulse: true });
	});
});
