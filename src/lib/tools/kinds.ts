import type { TextType } from '../types.ts';

/** What a text is when it is not a main hadith */
export const KINDS: Record<TextType, string> = {
	main: '',
	sub: 'رواية تابعة',
	part: 'جزء من رواية',
	h_main: 'من الحاشية',
	h_part: 'من الحاشية'
};
