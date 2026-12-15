import { THEMES, type ThemeName, isValidTheme } from './constants/themes';
import {
	type NumberNotation,
	type SuffixStyle,
	isNumberNotation,
	isSuffixStyle
} from './utils/format';

export type DisplayMode = 'light' | 'dark' | 'system';

/**
 * Tips the player has seen. UI state, kept in the config (not the game save)
 * so no save migration is needed. New hints add fields here with a default.
 */
export interface HintsState {
	/** Times the press-and-hold tip has been shown (0-2). */
	holdTipShows: number;
	/** The player has held long enough to know the trick; the tip never shows again. */
	holdLearned: boolean;
}

export const DEFAULT_HINTS: HintsState = { holdTipShows: 0, holdLearned: false };

/** Reads hints from untrusted JSON, falling back to defaults per field. */
function parseHints(raw: unknown): HintsState {
	const hints = { ...DEFAULT_HINTS };
	if (raw && typeof raw === 'object') {
		const r = raw as Record<string, unknown>;
		if (typeof r.holdTipShows === 'number' && Number.isInteger(r.holdTipShows)) {
			hints.holdTipShows = Math.min(2, Math.max(0, r.holdTipShows));
		}
		if (typeof r.holdLearned === 'boolean') {
			hints.holdLearned = r.holdLearned;
		}
	}
	return hints;
}

export class Config {
	public displayMode: DisplayMode;
	public theme: ThemeName;
	/** Upgrades page: tap an affordable card to buy it at once. UI preference, not game state. */
	public tapToBuy: boolean = false;
	/** Upgrades page: show owned/maxed upgrades instead of hiding them. UI preference, not game state. */
	public showOwned: boolean = false;
	/** How large numbers are written. UI preference, not game state. */
	public numberNotation: NumberNotation = 'suffix';
	/** Short (B) or long (billion) suffixes; only matters in suffix notation. UI preference, not game state. */
	public suffixStyle: SuffixStyle = 'short';

	/** True while another tab owns the save: settings aren't written either (utils/tab-lock.ts) */
	public writesPaused: boolean = false;

	/** Seen-flags for UI tips. Reset by hard reset and "Show tips again". */
	public hints: HintsState = { ...DEFAULT_HINTS };

	constructor(theme: string = 'prussian-blue', displayMode: DisplayMode = 'system') {
		this.displayMode = displayMode;
		this.theme = isValidTheme(theme) ? theme : 'prussian-blue';
	}

	/**
	 * Back to a fresh install's settings, and forget the stored copy. Touches
	 * only `tomeclicker_config`, never the game save.
	 */
	resetToDefaults(): void {
		const fresh = new Config();
		this.theme = fresh.theme;
		this.displayMode = fresh.displayMode;
		this.tapToBuy = fresh.tapToBuy;
		this.showOwned = fresh.showOwned;
		this.numberNotation = fresh.numberNotation;
		this.suffixStyle = fresh.suffixStyle;
		this.hints = fresh.hints;
		if (this.writesPaused || typeof localStorage === 'undefined') return;
		try {
			localStorage.removeItem('tomeclicker_config');
		} catch (error) {
			console.error('Failed to clear config from localStorage:', error);
		}
	}

	/** Makes every tip eligible to show again. */
	resetHints(): void {
		this.hints = { ...DEFAULT_HINTS };
	}

	/**
	 * Gets the current theme class name for CSS
	 * @returns Theme class string (e.g., "prussian-blue-dark")
	 */
	getTheme(): string {
		const shade = this.getEffectiveShade();
		return `${this.theme}-${shade}`;
	}

	/**
	 * Determines the effective light/dark shade based on displayMode
	 * @returns 'light' or 'dark'
	 */
	private getEffectiveShade(): 'light' | 'dark' {
		if (this.displayMode === 'system') {
			// Check system preference
			if (typeof window !== 'undefined' && window.matchMedia) {
				return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
			}
			return 'light'; // Fallback for SSR or browsers without matchMedia
		}
		return this.displayMode;
	}

	/**
	 * Sets the theme with validation
	 * @param theme - Theme name to set
	 * @returns True if theme was set, false if invalid
	 */
	setTheme(theme: string): boolean {
		if (isValidTheme(theme)) {
			this.theme = theme;
			return true;
		}
		return false;
	}

	/**
	 * Sets the display mode (light, dark, or system)
	 * @param mode - Display mode to set
	 */
	setDisplayMode(mode: DisplayMode): void {
		this.displayMode = mode;
	}

	/**
	 * Gets all available theme names
	 */
	getAvailableThemes(): ThemeName[] {
		return Object.keys(THEMES) as ThemeName[];
	}

	/**
	 * Legacy method for backward compatibility
	 * @deprecated Use displayMode property instead
	 */
	get darkmode(): boolean {
		return this.getEffectiveShade() === 'dark';
	}

	/**
	 * Legacy method for backward compatibility
	 * @deprecated Use setDisplayMode() instead
	 */
	set darkmode(value: boolean) {
		this.displayMode = value ? 'dark' : 'light';
	}

	/**
	 * Legacy method for backward compatibility
	 * @deprecated Use setDisplayMode() instead
	 */
	toggleDarkMode(): void {
		this.displayMode = this.getEffectiveShade() === 'dark' ? 'light' : 'dark';
	}

	/**
	 * Saves current config to browser localStorage
	 */
	saveToLocalStorage(): void {
		if (this.writesPaused || typeof localStorage === 'undefined') return;
		try {
			const configData = {
				theme: this.theme,
				displayMode: this.displayMode,
				tapToBuy: this.tapToBuy,
				showOwned: this.showOwned,
				numberNotation: this.numberNotation,
				suffixStyle: this.suffixStyle,
				hints: this.hints
			};
			localStorage.setItem('tomeclicker_config', JSON.stringify(configData));
		} catch (error) {
			console.error('Failed to save config to localStorage:', error);
		}
	}

	/**
	 * Attempts to load config from browser localStorage
	 * @returns True if load succeeded, false otherwise
	 */
	loadFromLocalStorage(): boolean {
		if (typeof localStorage === 'undefined') return false;
		try {
			const savedConfig = localStorage.getItem('tomeclicker_config');
			if (savedConfig) {
				const configData = JSON.parse(savedConfig);
				if (configData.theme && isValidTheme(configData.theme)) {
					this.theme = configData.theme;
				}
				if (configData.displayMode) {
					this.displayMode = configData.displayMode;
				}
				// Configs stored before this field existed keep the default
				if (typeof configData.tapToBuy === 'boolean') {
					this.tapToBuy = configData.tapToBuy;
				}
				if (typeof configData.showOwned === 'boolean') {
					this.showOwned = configData.showOwned;
				}
				if (isNumberNotation(configData.numberNotation)) {
					this.numberNotation = configData.numberNotation;
				}
				// Configs stored before this field existed keep the short default
				if (isSuffixStyle(configData.suffixStyle)) {
					this.suffixStyle = configData.suffixStyle;
				}
				// Missing, partial or mistyped hints fall back to defaults per field
				this.hints = parseHints(configData.hints);
				return true;
			}
			return false;
		} catch (error) {
			console.error('Error loading config from localStorage:', error);
			return false;
		}
	}
}
