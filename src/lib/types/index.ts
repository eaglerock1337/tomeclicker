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
	| 'training'
	| 'meditation'
	| 'adventure'
	| 'arsenal'
	| 'bestiary'
	| 'retreat'
	| 'story'
	| 'notes'
	| 'stats'
	| 'settings'
	| 'about';
