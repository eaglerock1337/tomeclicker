/**
 * Central type definitions for TomeClicker
 * Re-exports all type definitions from the game modules
 */

export type { ThemeColors, Theme, ThemeName } from '../constants/themes';

/**
 * Menu/View identifiers
 */
export type MenuView =
	| 'practice'
	| 'upgrades'
	| 'ap-upgrades'
	| 'knowledge'
	| 'library'
	| 'meditation'
	| 'adventure'
	| 'arsenal'
	| 'bestiary'
	| 'retreat'
	| 'milestones'
	| 'story'
	| 'notes'
	| 'stats'
	| 'settings'
	| 'about';
