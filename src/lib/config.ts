import { THEMES, type ThemeName, isValidTheme } from './constants/themes';
import { type NumberNotation, isNumberNotation } from './utils/format';

export type DisplayMode = 'light' | 'dark' | 'system';

/** Where the header's running-action line shows (the fight pane already says the same on Adventure). */
export type StatusLine = 'everywhere' | 'not-adventure' | 'off';
export const STATUS_LINES: readonly StatusLine[] = ['everywhere', 'not-adventure', 'off'];
export function isStatusLine(v: unknown): v is StatusLine {
	return typeof v === 'string' && (STATUS_LINES as readonly string[]).includes(v);
}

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
	/** Adventure page: repeat the area after a won run. UI preference, not game state. */
	public autoRetry: boolean = false;
	/** Upgrades page: show owned/maxed upgrades instead of hiding them. UI preference, not game state. */
	public showOwned: boolean = false;
	/** How large numbers are written. UI preference, not game state. */
	public numberNotation: NumberNotation = 'suffix';
	/** Where the header's running-action line shows. UI preference, not game state. */
	public statusLine: StatusLine = 'not-adventure';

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
		this.autoRetry = fresh.autoRetry;
		this.showOwned = fresh.showOwned;
		this.numberNotation = fresh.numberNotation;
		this.statusLine = fresh.statusLine;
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
				autoRetry: this.autoRetry,
				showOwned: this.showOwned,
				numberNotation: this.numberNotation,
				statusLine: this.statusLine,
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
				if (typeof configData.autoRetry === 'boolean') {
					this.autoRetry = configData.autoRetry;
				}
				if (typeof configData.showOwned === 'boolean') {
					this.showOwned = configData.showOwned;
				}
				if (isNumberNotation(configData.numberNotation)) {
					this.numberNotation = configData.numberNotation;
				}
				if (isStatusLine(configData.statusLine)) {
					this.statusLine = configData.statusLine;
				}
				// dfb9fe2 kept the wording in a separate suffixStyle field; fold it in
				if (this.numberNotation === 'suffix' && configData.suffixStyle === 'long') {
					this.numberNotation = 'suffix-long';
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
