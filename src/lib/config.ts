import { type ThemeName, isValidTheme } from './constants/themes';
import { STORY_POPUPS, type StoryPopups } from './managers/story-manager';
import { type NumberNotation, isNumberNotation } from './utils/format';

export type DisplayMode = 'light' | 'dark' | 'system';

/**
 * The header's running-action line (0021 §3). Stored under `statusLineSwitches`;
 * the older single-valued `statusLine` setting is ignored, not migrated (it is
 * config, not the save: operator, 2026-12-19).
 */
export interface StatusLineSwitches {
	/** Show the line at all. */
	show: boolean;
	/** Hide it on the page that already shows the running action (Library for research, Adventure for a run). */
	hideOnActivePage: boolean;
	/** Say so when nothing is running. */
	showIdle: boolean;
}

export const DEFAULT_STATUS_LINE_SWITCHES: StatusLineSwitches = {
	show: true,
	hideOnActivePage: true,
	showIdle: false
};

/** Reads the switches from untrusted JSON, falling back to defaults per field. */
function parseStatusLineSwitches(raw: unknown): StatusLineSwitches {
	const switches = { ...DEFAULT_STATUS_LINE_SWITCHES };
	if (raw && typeof raw === 'object') {
		const r = raw as Record<string, unknown>;
		if (typeof r.show === 'boolean') switches.show = r.show;
		if (typeof r.hideOnActivePage === 'boolean') switches.hideOnActivePage = r.hideOnActivePage;
		if (typeof r.showIdle === 'boolean') switches.showIdle = r.showIdle;
	}
	return switches;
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
	/** The adventure page has been opened, so its nav glow goes from green to blue. Absent: not yet */
	adventureSeen?: boolean;
	/** The same for the "?" page that stands in for it first, so the reveal glows green again */
	adventureTeaserSeen?: boolean;
	/** The Library has been opened, ending its glow (0029 §1). Absent: not yet */
	librarySeen?: boolean;
	/** Upgrades has been opened while its goal was on, so its glow goes from green to blue */
	upgradesGoalSeen?: boolean;
	/** The about page has been opened, ending the early version banner (0029 §7) */
	aboutSeen?: boolean;
	/** The notice that Settings can hide the tutorial bar was dismissed, or Settings opened (0033) */
	tutorialSettingSeen?: boolean;
	/** The retreat count at the milestones page's last visit: later ones are new (0034 §4) */
	milestonesSeen?: number;
	/** The color theme list has been opened: the theme step before adventure (0035) */
	themeSeen?: boolean;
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
		if (r.adventureSeen === true) hints.adventureSeen = true;
		if (r.adventureTeaserSeen === true) hints.adventureTeaserSeen = true;
		if (r.librarySeen === true) hints.librarySeen = true;
		if (r.upgradesGoalSeen === true) hints.upgradesGoalSeen = true;
		if (r.aboutSeen === true) hints.aboutSeen = true;
		if (r.tutorialSettingSeen === true) hints.tutorialSettingSeen = true;
		if (r.themeSeen === true) hints.themeSeen = true;
		if (typeof r.milestonesSeen === 'number') hints.milestonesSeen = r.milestonesSeen;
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
	/** Research starts when stat training ends, once bought (0034 §2). UI preference, not game state. */
	public autoResearch: boolean = true;
	/** Auto-farm's preferred area key, null for research only. UI preference, not game state. */
	public farmArea: string | null = null;
	/** Which stories pop up from the third retreat on (0026). UI preference, not game state. */
	public storyPopups: StoryPopups = 'new';
	/** Upgrades page: show owned/maxed upgrades instead of hiding them. UI preference, not game state. */
	public showOwned: boolean = false;
	/** How large numbers are written. UI preference, not game state. */
	public numberNotation: NumberNotation = 'suffix';
	/** The header's running-action line. UI preference, not game state. */
	public statusLineSwitches: StatusLineSwitches = { ...DEFAULT_STATUS_LINE_SWITCHES };

	/** The header's tutorial bar (0033). UI preference, not game state. */
	public tutorialBar: boolean = true;

	/** The header's EXP line says what it fills toward (0034 §7). UI preference, not game state. */
	public bigProgressLine: boolean = false;

	/** True while another tab owns the save: settings aren't written either (utils/tab-lock.ts) */
	public writesPaused: boolean = false;

	/** Seen-flags for UI tips and notices. Reset by hard reset, reset settings and "Show tips again". */
	public hints: HintsState = { ...DEFAULT_HINTS };

	constructor(theme: string = 'prussian-blue', displayMode: DisplayMode = 'system') {
		this.displayMode = displayMode;
		this.theme = isValidTheme(theme) ? theme : 'prussian-blue';
	}

	/**
	 * Back to a fresh install's settings, and forget the stored copies. Never
	 * touches the game save.
	 */
	resetToDefaults(): void {
		const fresh = new Config();
		this.theme = fresh.theme;
		this.displayMode = fresh.displayMode;
		this.tapToBuy = fresh.tapToBuy;
		this.autoRetry = fresh.autoRetry;
		this.autoResearch = fresh.autoResearch;
		this.farmArea = fresh.farmArea;
		this.storyPopups = fresh.storyPopups;
		this.showOwned = fresh.showOwned;
		this.numberNotation = fresh.numberNotation;
		this.statusLineSwitches = fresh.statusLineSwitches;
		this.tutorialBar = fresh.tutorialBar;
		this.bigProgressLine = fresh.bigProgressLine;
		this.hints = fresh.hints;
		if (this.writesPaused || typeof localStorage === 'undefined') return;
		try {
			localStorage.removeItem('tomeclicker_config');
			// The categories collapsed on the Upgrades page, which keeps them itself
			localStorage.removeItem('tomeclicker-upgrade-collapsed');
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
				autoResearch: this.autoResearch,
				farmArea: this.farmArea,
				storyPopups: this.storyPopups,
				showOwned: this.showOwned,
				numberNotation: this.numberNotation,
				statusLineSwitches: this.statusLineSwitches,
				tutorialBar: this.tutorialBar,
				bigProgressLine: this.bigProgressLine,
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
				if (typeof configData.autoResearch === 'boolean') {
					this.autoResearch = configData.autoResearch;
				}
				// An unknown key is kept: the area may open later (or in a newer build)
				if (typeof configData.farmArea === 'string' || configData.farmArea === null) {
					this.farmArea = configData.farmArea;
				}
				if (STORY_POPUPS.includes(configData.storyPopups)) {
					this.storyPopups = configData.storyPopups;
				}
				if (typeof configData.showOwned === 'boolean') {
					this.showOwned = configData.showOwned;
				}
				if (isNumberNotation(configData.numberNotation)) {
					this.numberNotation = configData.numberNotation;
				}
				// Missing, partial or mistyped switches fall back to defaults per field
				this.statusLineSwitches = parseStatusLineSwitches(configData.statusLineSwitches);
				if (typeof configData.tutorialBar === 'boolean') {
					this.tutorialBar = configData.tutorialBar;
				}
				if (typeof configData.bigProgressLine === 'boolean') {
					this.bigProgressLine = configData.bigProgressLine;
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
