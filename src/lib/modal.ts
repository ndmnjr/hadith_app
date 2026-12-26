import { tick } from 'svelte';

/** Moves the focus into a window when it opens, and back to where it was when it closes */
export function modal(element: HTMLElement) {
	const before = document.activeElement;
	element.querySelector<HTMLElement>('header button')?.focus({ preventScroll: true });
	return () => {
		// The page under the window can take the focus only after it is no longer inert.
		void tick().then(() => {
			if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
		});
	};
}
