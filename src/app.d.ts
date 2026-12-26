import type { Choices } from '#lib/display.svelte.ts';

declare global {
	namespace App {}

	/** Puts the display choices on <html>. Defined in app.html. */
	function applyDisplay(choices: Choices): void;
}

export {};
