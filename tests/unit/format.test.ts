import { describe, it, expect, afterEach } from 'vitest';
import {
	statExpLabel,
	formatValue,
	formatRate,
	formatFine,
	formatFineRange,
	EXACT_COUNT,
	formatPercent,
	formatDuration,
	formatMultiplier,
	formatUpgradeEffect,
	setNumberNotation,
	HEADER_CONDENSE_FROM,
	getNumberNotation,
	isNumberNotation
} from '#lib/utils/format.ts';

describe('formatFine', () => {
	it('keeps one decimal under 10 and defers to formatValue above', () => {
		expect(formatFine(0.46)).toBe('0.4');
		expect(formatFine(9.99)).toBe('9.9');
		expect(formatFine(7)).toBe('7');
		expect(formatFine(250.7)).toBe('250');
		expect(formatFine(15_000)).toBe('15.000 K');
	});
});

describe('formatFineRange', () => {
	it('rounds the low end down and the high end up at formatFine precision', () => {
		expect(formatFineRange(3.21, 4.01)).toBe('3.2–4.1');
		expect(formatFineRange(3.1, 4.2)).toBe('3.1–4.2');
		expect(formatFineRange(12.9, 15.1)).toBe('12–16');
		// A spread narrower than one display step still shows both ends
		expect(formatFineRange(3.51, 3.52)).toBe('3.5–3.6');
		expect(formatFineRange(3.01, 3.02)).toBe('3–3.1');
	});

	it('shows one number when there is no spread', () => {
		expect(formatFineRange(3.5, 3.5)).toBe('3.5');
	});
});

describe('formatValue', () => {
	afterEach(() => setNumberNotation('suffix'));

	describe('suffix notation', () => {
		it('floors values under a thousand to plain integers', () => {
			expect(formatValue(0)).toBe('0');
			expect(formatValue(999.9)).toBe('999');
			expect(formatValue(0.5)).toBe('0');
		});

		it('condenses to a fixed 3 decimals from ten thousand', () => {
			expect(formatValue(10_000)).toBe('10.000 K');
			expect(formatValue(15_000)).toBe('15.000 K');
			expect(formatValue(33_751_000_000)).toBe('33.751 B');
			expect(formatValue(42_800_000_000_000)).toBe('42.800 T');
		});

		it('shows non-finite values readably', () => {
			expect(formatValue(Infinity)).toBe('∞');
			expect(formatValue(-Infinity)).toBe('-∞');
			expect(formatValue(NaN)).toBe('0');
		});

		it('uses the short suffix in suffix-long when narrow', () => {
			setNumberNotation('suffix-long');
			expect(formatValue(15_000)).toBe('15.000 thousand');
			expect(formatValue(15_000, { narrow: true })).toBe('15.000 K');
		});

		it('keeps the same width as a value ticks', () => {
			const widths = [12_000, 12_000.5, 12_345.678, 19_999.9].map((v) => formatValue(v).length);
			expect(new Set(widths).size).toBe(1);
		});

		it('carries rounding into the next tier', () => {
			expect(formatValue(999.9996e9)).toBe('1.000 T');
			expect(formatValue(999_999_999)).toBe('1.000 B');
		});

		it('names every short tier, then falls back to e-notation', () => {
			expect(formatValue(1e33)).toBe('1.000 Dc');
			expect(formatValue(1e30)).toBe('1.000 No');
			expect(formatValue(1.5e36)).toBe('1.500e36');
		});

		it('keeps the sign', () => {
			expect(formatValue(-15_000)).toBe('-15.000 K');
			expect(formatValue(-5)).toBe('-5');
		});
	});

	describe('exactBelow', () => {
		it('prints exact comma-separated counts below the threshold', () => {
			expect(formatValue(1_234_567, { exactBelow: 1e9 })).toBe('1,234,567');
			expect(formatValue(HEADER_CONDENSE_FROM - 1, { exactBelow: HEADER_CONDENSE_FROM })).toBe(
				'999,999,999'
			);
		});

		it('condenses at the threshold', () => {
			expect(formatValue(HEADER_CONDENSE_FROM, { exactBelow: HEADER_CONDENSE_FROM })).toBe(
				'1.000 B'
			);
		});

		it('keeps exact counts exact at any size with EXACT_COUNT', () => {
			expect(formatValue(12_345_678, EXACT_COUNT)).toBe('12,345,678');
			expect(formatValue(1234.99, EXACT_COUNT)).toBe('1,234');
			expect(formatValue(-1234.99, EXACT_COUNT)).toBe('-1,235');
		});
	});

	describe('suffix-long notation', () => {
		it('spells the suffix out', () => {
			setNumberNotation('suffix-long');
			expect(formatValue(33_751_000_000)).toBe('33.751 billion');
			expect(formatValue(20_000)).toBe('20.000 thousand');
			expect(formatValue(1e33)).toBe('1.000 decillion');
			expect(formatValue(999.9996e9)).toBe('1.000 trillion');
			expect(formatValue(1.5e36)).toBe('1.500e36');
		});

		it('reads like suffix when narrow', () => {
			setNumberNotation('suffix-long');
			expect(formatValue(33_751_000_000, { narrow: true })).toBe('33.751 B');
		});

		it('ignores narrow in the other notations', () => {
			expect(formatValue(33_751_000_000, { narrow: true })).toBe('33.751 B');
		});

		it('keeps exact counts comma-separated', () => {
			setNumberNotation('suffix-long');
			expect(formatValue(12_345_678, EXACT_COUNT)).toBe('12,345,678');
		});
	});

	describe('scientific notation', () => {
		it('writes condensed values as mantissa and exponent, 3 decimals', () => {
			setNumberNotation('scientific');
			expect(formatValue(15_000)).toBe('1.500e4');
			expect(formatValue(12_345_678)).toBe('1.235e7');
			expect(formatValue(1e15)).toBe('1.000e15');
		});

		it('carries a rounded-up mantissa into the exponent', () => {
			setNumberNotation('scientific');
			expect(formatValue(9_999_600)).toBe('1.000e7');
		});

		it('leaves values under 10,000 alone', () => {
			setNumberNotation('scientific');
			expect(formatValue(999)).toBe('999');
		});

		it('caps exactBelow at a million', () => {
			setNumberNotation('scientific');
			expect(formatValue(999_999, EXACT_COUNT)).toBe('999,999');
			expect(formatValue(1_000_000, EXACT_COUNT)).toBe('1.000e6');
			expect(formatValue(999_999, { exactBelow: HEADER_CONDENSE_FROM })).toBe('999,999');
			expect(formatValue(12_345_678, { exactBelow: HEADER_CONDENSE_FROM })).toBe('1.235e7');
		});

		it('keeps the sign', () => {
			setNumberNotation('scientific');
			expect(formatValue(-12_345_678)).toBe('-1.235e7');
		});
	});

	describe('engineering notation', () => {
		it('uses exponents in steps of three', () => {
			setNumberNotation('engineering');
			expect(formatValue(15_000)).toBe('15.000e3');
			expect(formatValue(12_345_678)).toBe('12.346e6');
			expect(formatValue(123_456_789)).toBe('123.457e6');
		});

		it('carries 999.9996e3 into 1.000e6', () => {
			setNumberNotation('engineering');
			expect(formatValue(999_999.6)).toBe('1.000e6');
		});

		it('writes exact counts from a million up', () => {
			setNumberNotation('engineering');
			expect(formatValue(999_999, EXACT_COUNT)).toBe('999,999');
			expect(formatValue(12_345_678, EXACT_COUNT)).toBe('12.346e6');
		});
	});
});

describe('exact below 10,000 in every notation (0021 §4)', () => {
	afterEach(() => setNumberNotation('suffix'));

	const condensed: Record<string, string> = {
		suffix: '10.000 K',
		'suffix-long': '10.000 thousand',
		scientific: '1.000e4',
		engineering: '10.000e3'
	};

	for (const notation of ['suffix', 'suffix-long', 'scientific', 'engineering'] as const) {
		it(`${notation}: 999 to 9,999 stay as digits, 10,000 condenses`, () => {
			setNumberNotation(notation);
			expect(formatValue(999)).toBe('999');
			expect(formatValue(1_000)).toBe('1,000');
			expect(formatValue(1_500)).toBe('1,500');
			expect(formatValue(9_999)).toBe('9,999');
			expect(formatValue(10_000)).toBe(condensed[notation]);
		});

		it(`${notation}: a narrow pill and a rate follow the same threshold`, () => {
			setNumberNotation(notation);
			expect(formatValue(9_999, { narrow: true })).toBe('9,999');
			expect(formatRate(1_500, 's')).toBe('1,500/s');
		});
	}

	it('keeps fractional damage under 10 as one decimal', () => {
		expect(formatFine(0.46)).toBe('0.4');
		expect(formatFine(1_500)).toBe('1,500');
	});

	it('floors a fractional value in the exact range', () => {
		expect(formatValue(9_999.9)).toBe('9,999');
	});
});

describe('formatRate', () => {
	afterEach(() => setNumberNotation('suffix'));

	it('always appends the unit', () => {
		expect(formatRate(5, 's')).toBe('5/s');
		expect(formatRate(5, 'min')).toBe('5/min');
		expect(formatRate(5, 'hr')).toBe('5/hr');
	});

	it('condenses like formatValue and takes its options', () => {
		expect(formatRate(15_000, 's')).toBe('15.000 K/s');
		expect(formatRate(15_000, 's', EXACT_COUNT)).toBe('15,000/s');
		setNumberNotation('suffix-long');
		expect(formatRate(20_000, 'hr')).toBe('20.000 thousand/hr');
		expect(formatRate(20_000, 'hr', { narrow: true })).toBe('20.000 K/hr');
	});
});

describe('Percent Formatting', () => {
	describe('formatPercent', () => {
		it('should format 0 as 0%', () => {
			expect(formatPercent(0)).toBe('0%');
		});

		it('should format 0.5 as 50%', () => {
			expect(formatPercent(0.5)).toBe('50%');
		});

		it('should format 1 as 100%', () => {
			expect(formatPercent(1)).toBe('100%');
		});

		it('should format 0.1 as 10%', () => {
			expect(formatPercent(0.1)).toBe('10%');
		});

		it('should format 0.01 as 1%', () => {
			expect(formatPercent(0.01)).toBe('1%');
		});

		it('should format very small decimals', () => {
			expect(formatPercent(0.001)).toBe('0%');
		});

		it('should default to 0 decimal places', () => {
			expect(formatPercent(0.123)).toBe('12%');
		});

		it('should handle custom decimal places', () => {
			expect(formatPercent(0.123, 1)).toBe('12.3%');
		});

		it('should handle custom decimal places with 2 decimals', () => {
			expect(formatPercent(0.123, 2)).toBe('12.30%');
		});

		it('should handle custom decimal places with 3 decimals', () => {
			expect(formatPercent(0.12345, 3)).toBe('12.345%');
		});

		it('should format precise decimals with high precision', () => {
			expect(formatPercent(0.5555, 3)).toBe('55.550%');
		});

		it('should handle negative values', () => {
			expect(formatPercent(-0.5)).toBe('-50%');
		});

		it('should handle negative with custom decimals', () => {
			expect(formatPercent(-0.123, 2)).toBe('-12.30%');
		});

		it('should handle values greater than 1', () => {
			expect(formatPercent(1.5)).toBe('150%');
		});

		it('should handle values greater than 1 with decimals', () => {
			expect(formatPercent(2.345, 2)).toBe('234.50%');
		});

		it('should handle very large values', () => {
			expect(formatPercent(100)).toBe('10000%');
		});
	});
});

describe('Duration Formatting', () => {
	describe('formatDuration', () => {
		it('should format 0 seconds as 0.0s', () => {
			expect(formatDuration(0)).toBe('0.0s');
		});

		it('should format seconds only', () => {
			expect(formatDuration(45)).toBe('45s');
		});

		it('should format exactly 60 seconds as 1m', () => {
			expect(formatDuration(60)).toBe('1m');
		});

		it('should format minutes and seconds', () => {
			expect(formatDuration(90)).toBe('1m 30s');
		});

		it('should format 1 hour', () => {
			expect(formatDuration(3600)).toBe('1h');
		});

		it('should format hours and minutes', () => {
			expect(formatDuration(3900)).toBe('1h 5m');
		});

		it('should format hours, minutes, and seconds', () => {
			expect(formatDuration(3665)).toBe('1h 1m 5s');
		});

		it('should format complex time 1h 23m 45s', () => {
			expect(formatDuration(5025)).toBe('1h 23m 45s');
		});

		it('should floor decimal seconds', () => {
			expect(formatDuration(45.9)).toBe('45s');
		});

		it('should floor decimal minutes', () => {
			expect(formatDuration(90.9)).toBe('1m 30s');
		});

		it('should format large durations', () => {
			expect(formatDuration(86400)).toBe('24h');
		});

		it('should format very large durations', () => {
			expect(formatDuration(360000)).toBe('100h');
		});

		it('should handle 59 seconds', () => {
			expect(formatDuration(59)).toBe('59s');
		});

		it('should handle 119 seconds (1m 59s)', () => {
			expect(formatDuration(119)).toBe('1m 59s');
		});

		it('should handle 3599 seconds (59m 59s)', () => {
			expect(formatDuration(3599)).toBe('59m 59s');
		});

		it('should include seconds when no hours but has minutes and seconds', () => {
			expect(formatDuration(125)).toBe('2m 5s');
		});

		it('should omit minutes when zero', () => {
			expect(formatDuration(65)).toBe('1m 5s');
		});

		it('should omit minutes when zero but show hours', () => {
			expect(formatDuration(3605)).toBe('1h 5s');
		});

		it('should handle 1 second', () => {
			expect(formatDuration(1)).toBe('1.0s');
		});

		it('should show tenths of seconds under 30s', () => {
			expect(formatDuration(29.5)).toBe('29.5s');
		});

		it('should not show tenths of seconds at exactly 30s', () => {
			expect(formatDuration(30)).toBe('30s');
		});

		it('should not show tenths of seconds over 30s', () => {
			expect(formatDuration(30.9)).toBe('30s');
		});

		it('should handle 1 minute exactly', () => {
			expect(formatDuration(60)).toBe('1m');
		});

		it('should include seconds even when 0 if no minutes or hours', () => {
			expect(formatDuration(0)).toBe('0.0s');
		});

		it('should correctly handle 2 hours 30 minutes', () => {
			expect(formatDuration(9000)).toBe('2h 30m');
		});

		it('should correctly handle 2 hours 30 minutes 15 seconds', () => {
			expect(formatDuration(9015)).toBe('2h 30m 15s');
		});
	});
});

describe('Multiplier Formatting', () => {
	describe('formatMultiplier', () => {
		it('should format 1 as 1.0x', () => {
			expect(formatMultiplier(1)).toBe('1.0x');
		});

		it('should format 2.5 as 2.5x', () => {
			expect(formatMultiplier(2.5)).toBe('2.5x');
		});

		it('should format 10 as 10.0x', () => {
			expect(formatMultiplier(10)).toBe('10.0x');
		});

		it('should default to 1 decimal place', () => {
			expect(formatMultiplier(2.55)).toBe('2.5x');
		});

		it('should handle custom decimal places with 0 decimals', () => {
			// toFixed(0) rounds 2.5 to 3 (banker's rounding)
			expect(formatMultiplier(2.5, 0)).toBe('3x');
		});

		it('should handle custom decimal places with 2 decimals', () => {
			// toFixed(2) rounds 2.555 to 2.56
			expect(formatMultiplier(2.555, 2)).toBe('2.56x');
		});

		it('should handle custom decimal places with 3 decimals', () => {
			expect(formatMultiplier(2.5555, 3)).toBe('2.555x');
		});

		it('should format 0 as 0.0x', () => {
			expect(formatMultiplier(0)).toBe('0.0x');
		});

		it('should format 0.5 as 0.5x', () => {
			expect(formatMultiplier(0.5)).toBe('0.5x');
		});

		it('should format very large multipliers', () => {
			expect(formatMultiplier(1000)).toBe('1000.0x');
		});

		it('should format very small multipliers', () => {
			expect(formatMultiplier(0.1)).toBe('0.1x');
		});

		it('should handle negative multipliers', () => {
			expect(formatMultiplier(-2.5)).toBe('-2.5x');
		});

		it('should handle negative with custom decimals', () => {
			// toFixed(2) rounds -2.555 to -2.56
			expect(formatMultiplier(-2.555, 2)).toBe('-2.56x');
		});

		it('should handle precise rounding', () => {
			expect(formatMultiplier(1.99, 1)).toBe('2.0x');
		});

		it('should handle 1.05 multiplier', () => {
			// toFixed(1) rounds 1.05 to 1.1
			expect(formatMultiplier(1.05)).toBe('1.1x');
		});

		it('should handle 1.05 with 2 decimals', () => {
			expect(formatMultiplier(1.05, 2)).toBe('1.05x');
		});

		it('should handle 1.005 with 2 decimals', () => {
			expect(formatMultiplier(1.005, 2)).toBe('1.00x');
		});
	});
});

describe('Upgrade Effect Formatting', () => {
	describe('formatUpgradeEffect', () => {
		describe('clickMultiplier effect type', () => {
			it('should format 0.1 as +10% EXP per click', () => {
				expect(formatUpgradeEffect(0.1, 'clickMultiplier')).toBe('+10% EXP per click');
			});

			it('should format 0.5 as +50% EXP per click', () => {
				expect(formatUpgradeEffect(0.5, 'clickMultiplier')).toBe('+50% EXP per click');
			});

			it('should format 1 as +100% EXP per click', () => {
				expect(formatUpgradeEffect(1, 'clickMultiplier')).toBe('+100% EXP per click');
			});

			it('should format 0 as +0% EXP per click', () => {
				expect(formatUpgradeEffect(0, 'clickMultiplier')).toBe('+0% EXP per click');
			});

			it('should handle decimal effect values', () => {
				expect(formatUpgradeEffect(0.123, 'clickMultiplier')).toBe('+12% EXP per click');
			});

			it('should handle large effect values', () => {
				expect(formatUpgradeEffect(10, 'clickMultiplier')).toBe('+1000% EXP per click');
			});

			it('should handle small decimal effect values', () => {
				expect(formatUpgradeEffect(0.001, 'clickMultiplier')).toBe('+0% EXP per click');
			});

			it('should handle precise decimal effect values', () => {
				expect(formatUpgradeEffect(0.2, 'clickMultiplier')).toBe('+20% EXP per click');
			});

			it('should handle negative effect values', () => {
				expect(formatUpgradeEffect(-0.1, 'clickMultiplier')).toBe('+-10% EXP per click');
			});
		});

		describe('levelUp effect type', () => {
			it('should format levelUp with numeric effect', () => {
				expect(formatUpgradeEffect(5, 'levelUp')).toBe('effect: 5');
			});

			it('should format levelUp with 0 effect', () => {
				expect(formatUpgradeEffect(0, 'levelUp')).toBe('effect: 0');
			});

			it('should format levelUp with decimal effect', () => {
				expect(formatUpgradeEffect(1.5, 'levelUp')).toBe('effect: 1.5');
			});

			it('should format levelUp with large effect', () => {
				expect(formatUpgradeEffect(1000, 'levelUp')).toBe('effect: 1000');
			});

			it('should format levelUp with negative effect', () => {
				expect(formatUpgradeEffect(-5, 'levelUp')).toBe('effect: -5');
			});

			it('should format levelUp with very small effect', () => {
				expect(formatUpgradeEffect(0.001, 'levelUp')).toBe('effect: 0.001');
			});
		});

		describe('both effect types comparison', () => {
			it('should use different formatting for different effect types', () => {
				const clickEffect = formatUpgradeEffect(0.1, 'clickMultiplier');
				const levelEffect = formatUpgradeEffect(0.1, 'levelUp');
				expect(clickEffect).not.toBe(levelEffect);
				expect(clickEffect).toContain('EXP per click');
				expect(levelEffect).toContain('effect:');
			});

			it('should handle 1.0 effect value for both types', () => {
				const clickEffect = formatUpgradeEffect(1.0, 'clickMultiplier');
				const levelEffect = formatUpgradeEffect(1.0, 'levelUp');
				expect(clickEffect).toBe('+100% EXP per click');
				expect(levelEffect).toBe('effect: 1');
			});
		});
	});
});

describe('Stat EXP label', () => {
	it('names the stat, so bare EXP can always mean character EXP', () => {
		expect(statExpLabel('agility')).toBe('AGI EXP');
		expect(statExpLabel('strength')).toBe('STR EXP');
	});

	it('hides the stat while it is locked', () => {
		expect(statExpLabel('agility', true)).toBe('??? EXP');
		expect(statExpLabel('agility', false)).toBe('AGI EXP');
	});
});

describe('number notation', () => {
	afterEach(() => setNumberNotation('suffix'));

	it('defaults to suffix', () => {
		expect(getNumberNotation()).toBe('suffix');
	});

	it('recognises only the four notations', () => {
		expect(isNumberNotation('suffix')).toBe(true);
		expect(isNumberNotation('suffix-long')).toBe(true);
		expect(isNumberNotation('scientific')).toBe(true);
		expect(isNumberNotation('engineering')).toBe(true);
		expect(isNumberNotation('roman')).toBe(false);
		expect(isNumberNotation(undefined)).toBe(false);
	});
});

describe('formatValue compact / roundUp (cost pills)', () => {
	afterEach(() => setNumberNotation('suffix'));
	const pill = { narrow: true, compact: true, roundUp: true };

	it('suffix: one decimal, rounded up, full precision untouched', () => {
		setNumberNotation('suffix');
		expect(formatValue(1.171e12, { compact: true })).toBe('1.2 T');
		expect(formatValue(1.171e12)).toBe('1.171 T');
		expect(formatValue(1.1001e12, pill)).toBe('1.2 T');
		expect(formatValue(1.2e12, pill)).toBe('1.2 T');
		expect(formatValue(15_000, pill)).toBe('15.0 K');
		// carries across a tier: 999.91 B rounds up to 1.0 T
		expect(formatValue(999.91e9, pill)).toBe('1.0 T');
	});

	it('scientific: 1.2e12 style, carries across a magnitude', () => {
		setNumberNotation('scientific');
		expect(formatValue(1.171e12, { compact: true })).toBe('1.2e12');
		expect(formatValue(1.171e12, pill)).toBe('1.2e12');
		expect(formatValue(1.171e12)).toBe('1.171e12');
		expect(formatValue(9.96e12, { compact: true })).toBe('1.0e13');
		expect(formatValue(9.91e12, pill)).toBe('1.0e13');
		expect(formatValue(1e12, pill)).toBe('1.0e12');
	});

	it('engineering: exponent steps of 3', () => {
		setNumberNotation('engineering');
		expect(formatValue(1.171e12, pill)).toBe('1.2e12');
		expect(formatValue(12.34e9, pill)).toBe('12.4e9');
		expect(formatValue(999.91e9, pill)).toBe('1.0e12');
		expect(formatValue(999.96e9, { compact: true })).toBe('1.0e12');
	});

	it('stays exact below the condense thresholds, and rounds fractional costs up', () => {
		for (const n of ['suffix', 'scientific', 'engineering'] as const) {
			setNumberNotation(n);
			expect(formatValue(999, pill)).toBe('999');
			expect(formatValue(9_999, pill)).toBe('9,999');
		}
		setNumberNotation('suffix');
		expect(formatValue(10.2, pill)).toBe('11');
		expect(formatValue(10.2, { compact: true })).toBe('10');
		expect(formatValue(10_000, pill)).toBe('10.0 K');
	});

	it('is never shorter than the real cost for costs (rounds up)', () => {
		setNumberNotation('scientific');
		for (const v of [1_234_567, 3.3e9, 7.77e15, 9.99e20]) {
			expect(Number(formatValue(v, pill))).toBeGreaterThanOrEqual(v);
		}
	});
});
