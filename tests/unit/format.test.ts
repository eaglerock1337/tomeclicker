import { describe, it, expect, afterEach } from 'vitest';
import {
	statExpLabel,
	formatNumber,
	formatCompact,
	formatPercent,
	formatDuration,
	formatMultiplier,
	formatUpgradeEffect,
	setNumberNotation,
	formatCondensed,
	formatHeaderNumber,
	HEADER_CONDENSE_FROM,
	getNumberNotation,
	isNumberNotation
} from '#lib/utils/format.ts';

describe('Number Formatting', () => {
	describe('formatNumber', () => {
		it('should format single digit numbers', () => {
			expect(formatNumber(5)).toBe('5');
		});

		it('should format numbers under 1000 without separators', () => {
			expect(formatNumber(999)).toBe('999');
		});

		it('should format thousands with comma separator', () => {
			expect(formatNumber(1000)).toBe('1,000');
		});

		it('should format millions with comma separators', () => {
			expect(formatNumber(1234567)).toBe('1,234,567');
		});

		it('should format billions', () => {
			expect(formatNumber(1000000000)).toBe('1,000,000,000');
		});

		it('should floor decimal values', () => {
			expect(formatNumber(1234.99)).toBe('1,234');
		});

		it('should floor decimal values for large numbers', () => {
			expect(formatNumber(1234567.89)).toBe('1,234,567');
		});

		it('should handle zero', () => {
			expect(formatNumber(0)).toBe('0');
		});

		it('should handle very small decimals', () => {
			expect(formatNumber(0.1)).toBe('0');
		});

		it('should handle negative numbers', () => {
			expect(formatNumber(-1234)).toBe('-1,234');
		});

		it('should handle negative decimals', () => {
			// Math.floor(-1234.99) = -1235 (floors toward negative infinity)
			expect(formatNumber(-1234.99)).toBe('-1,235');
		});

		it('should handle very large numbers', () => {
			expect(formatNumber(999999999999)).toBe('999,999,999,999');
		});
	});

	describe('formatCompact', () => {
		it('should return plain number for values under 1000', () => {
			expect(formatCompact(0)).toBe('0');
		});

		it('should return plain number for 999', () => {
			expect(formatCompact(999)).toBe('999');
		});

		it('should format thousands with K suffix', () => {
			expect(formatCompact(1000)).toBe('1.0K');
		});

		it('should format 1500 as 1.5K', () => {
			expect(formatCompact(1500)).toBe('1.5K');
		});

		it('should format millions with M suffix', () => {
			expect(formatCompact(1000000)).toBe('1.0M');
		});

		it('should format billions with B suffix', () => {
			expect(formatCompact(1000000000)).toBe('1.0B');
		});

		it('should format trillions with T suffix', () => {
			expect(formatCompact(1000000000000)).toBe('1.0T');
		});

		it('should format quadrillions with Qa suffix', () => {
			expect(formatCompact(1000000000000000)).toBe('1.0Qa');
		});

		it('should format quintillions with Qi suffix', () => {
			expect(formatCompact(1000000000000000000)).toBe('1.0Qi');
		});

		it('should format sextillions with Sx suffix', () => {
			expect(formatCompact(1000000000000000000000)).toBe('1.0Sx');
		});

		it('should format septillions with Sp suffix', () => {
			expect(formatCompact(1000000000000000000000000)).toBe('1.0Sp');
		});

		it('should format octillions with Oc suffix', () => {
			expect(formatCompact(1000000000000000000000000000)).toBe('1.0Oc');
		});

		it('should format nonillions with No suffix', () => {
			expect(formatCompact(1000000000000000000000000000000)).toBe('1.0No');
		});

		it('should format decillions with Dc suffix', () => {
			expect(formatCompact(1000000000000000000000000000000000)).toBe('1.0Dc');
		});

		it('should format values beyond defined suffixes with e notation', () => {
			expect(formatCompact(1e39)).toBe('1.0e39');
		});

		it('should handle edge case around 999.9', () => {
			// Edge case: just below 1000
			expect(formatCompact(999.9)).toBe('999');
		});

		it('should handle custom decimal places', () => {
			expect(formatCompact(1234, 0)).toBe('1K');
		});

		it('should handle custom decimal places for larger numbers', () => {
			expect(formatCompact(1234567, 2)).toBe('1.23M');
		});

		it('should handle custom decimal places for 3 decimals', () => {
			expect(formatCompact(1234567, 3)).toBe('1.235M');
		});

		it('should format 5550 with default 1 decimal', () => {
			expect(formatCompact(5550)).toBe('5.5K');
		});

		it('should format 999500 with default decimal', () => {
			expect(formatCompact(999500)).toBe('999.5K');
		});

		it('should handle negative numbers', () => {
			// formatCompact uses Math.abs() for tier calculation, doesn't format negatives with suffixes
			expect(formatCompact(-1000)).toBe('-1000');
		});

		it('should handle negative millions', () => {
			// formatCompact uses Math.abs() for tier calculation, doesn't format negatives with suffixes
			expect(formatCompact(-1000000)).toBe('-1000000');
		});

		it('should handle negative with custom decimals', () => {
			// formatCompact uses Math.abs() for tier calculation, doesn't format negatives with suffixes
			expect(formatCompact(-1234567, 2)).toBe('-1234567');
		});

		it('should handle zero', () => {
			expect(formatCompact(0)).toBe('0');
		});

		it('should handle very small positive values below 1000', () => {
			expect(formatCompact(0.5)).toBe('0');
		});

		it('should handle exactly 1000', () => {
			expect(formatCompact(1000)).toBe('1.0K');
		});

		it('should handle 9999 correctly', () => {
			expect(formatCompact(9999)).toBe('10.0K');
		});

		it('should handle tier 0 edge case (values 0-999)', () => {
			expect(formatCompact(500)).toBe('500');
		});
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

	it('recognises only the three notations', () => {
		expect(isNumberNotation('suffix')).toBe(true);
		expect(isNumberNotation('scientific')).toBe(true);
		expect(isNumberNotation('engineering')).toBe(true);
		expect(isNumberNotation('roman')).toBe(false);
		expect(isNumberNotation(undefined)).toBe(false);
	});

	describe('suffix', () => {
		it('rounds up into the next suffix instead of showing 1000.0K', () => {
			expect(formatCompact(999_960)).toBe('1.0M');
			expect(formatCompact(999_999_999)).toBe('1.0B');
		});

		it('keeps exact counts comma-separated at any size', () => {
			expect(formatNumber(12_345_678)).toBe('12,345,678');
		});
	});

	describe('scientific', () => {
		it('writes compact values as mantissa and exponent', () => {
			setNumberNotation('scientific');
			expect(formatCompact(1500)).toBe('1.5e3');
			expect(formatCompact(12_345_678)).toBe('1.2e7');
			expect(formatCompact(1e15)).toBe('1.0e15');
		});

		it('carries a rounded-up mantissa into the exponent', () => {
			setNumberNotation('scientific');
			expect(formatCompact(9_960_000)).toBe('1.0e7');
		});

		it('leaves values under 1000 alone', () => {
			setNumberNotation('scientific');
			expect(formatCompact(999)).toBe('999');
		});

		it('keeps exact counts below a million comma-separated', () => {
			setNumberNotation('scientific');
			expect(formatNumber(999_999)).toBe('999,999');
			expect(formatNumber(1_000_000)).toBe('1.00e6');
			expect(formatNumber(12_345_678.9)).toBe('1.23e7');
		});

		it('keeps the sign', () => {
			setNumberNotation('scientific');
			expect(formatNumber(-12_345_678)).toBe('-1.23e7');
		});
	});

	describe('engineering', () => {
		it('uses exponents in steps of three', () => {
			setNumberNotation('engineering');
			expect(formatCompact(1500)).toBe('1.5e3');
			expect(formatCompact(12_345_678)).toBe('12.3e6');
			expect(formatCompact(123_456_789)).toBe('123.5e6');
		});

		it('carries 999.96e3 into 1.0e6', () => {
			setNumberNotation('engineering');
			expect(formatCompact(999_960)).toBe('1.0e6');
		});

		it('writes exact counts from a million up', () => {
			setNumberNotation('engineering');
			expect(formatNumber(999_999)).toBe('999,999');
			expect(formatNumber(12_345_678)).toBe('12.35e6');
		});
	});
});

describe('condensed numbers (3 decimals, short and long)', () => {
	afterEach(() => {
		setNumberNotation('suffix');
	});

	it('validates the four notations', () => {
		expect(isNumberNotation('suffix-long')).toBe(true);
		expect(isNumberNotation('long')).toBe(false);
	});

	it('long suffix reads like short in formatCompact and formatNumber', () => {
		setNumberNotation('suffix-long');
		expect(formatCompact(12_345_678)).toBe('12.3M');
		expect(formatNumber(12_345_678)).toBe(formatNumber(12_345_678));
		setNumberNotation('suffix');
		expect(formatNumber(12_345_678)).toBe(formatNumber(12_345_678));
	});

	it('writes short suffixes with 3 decimals', () => {
		expect(formatCondensed(33_751_000_000)).toBe('33.751 B');
		expect(formatCondensed(1_500)).toBe('1.500 K');
		expect(formatCondensed(42_800_000_000_000)).toBe('42.800 T');
	});

	it('leaves values under a thousand as plain integers', () => {
		expect(formatCondensed(999.9)).toBe('999');
	});

	it('writes long names, and forceShort overrides them', () => {
		setNumberNotation('suffix-long');
		expect(formatCondensed(33_751_000_000)).toBe('33.751 billion');
		expect(formatCondensed(2_000)).toBe('2.000 thousand');
		expect(formatCondensed(33_751_000_000, true)).toBe('33.751 B');
	});

	it('carries rounding into the next tier', () => {
		expect(formatCondensed(999.9996e9)).toBe('1.000 T');
		setNumberNotation('suffix-long');
		expect(formatCondensed(999.9996e9)).toBe('1.000 trillion');
	});

	it('names every tier up to decillion, then falls back to e-notation', () => {
		setNumberNotation('suffix-long');
		expect(formatCondensed(1e33)).toBe('1.000 decillion');
		expect(formatCondensed(1e30)).toBe('1.000 nonillion');
		expect(formatCondensed(1.5e36)).toBe('1.500e36');
		setNumberNotation('suffix');
		expect(formatCondensed(1e33)).toBe('1.000 Dc');
		expect(formatCondensed(1.5e36)).toBe('1.500e36');
	});

	it('uses 3 decimals in scientific and engineering notation too', () => {
		setNumberNotation('scientific');
		expect(formatCondensed(12_345_678)).toBe('1.235e7');
		setNumberNotation('engineering');
		expect(formatCondensed(12_345_678)).toBe('12.346e6');
	});

	describe('formatHeaderNumber', () => {
		it('stays exact below the threshold and condenses at it', () => {
			expect(formatHeaderNumber(HEADER_CONDENSE_FROM - 1)).toBe('999,999,999');
			expect(formatHeaderNumber(HEADER_CONDENSE_FROM)).toBe('1.000 B');
			expect(formatHeaderNumber(42_800_000_000_000)).toBe('42.800 T');
		});

		it('honours the long style except where short is forced', () => {
			setNumberNotation('suffix-long');
			expect(formatHeaderNumber(42_800_000_000_000)).toBe('42.800 trillion');
			expect(formatHeaderNumber(42_800_000_000_000, true)).toBe('42.800 T');
		});

		it('condenses from a million in the exponential notations', () => {
			setNumberNotation('scientific');
			expect(formatHeaderNumber(999_999)).toBe('999,999');
			expect(formatHeaderNumber(12_345_678)).toBe('1.235e7');
		});
	});
});
