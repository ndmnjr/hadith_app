/** How the reader wants the site to look. Kept on the device; what was not chosen stays unset. */
export interface Choices {
	look?: 'main' | 'blue' | 'classic' | 'calm';
	mode?: 'light' | 'dark' | 'dim' | 'auto';
	/** Paper of the light mode */
	paper?: 'white' | 'ivory' | 'cream';
	/** Font size in pixels */
	size?: number;
	leading?: number;
	/** Width of the text in pixels */
	width?: number;
}

const KEY = 'display';

class Display {
	choices = $state.raw<Choices>({});

	/** Reads the saved choices. app.html has already applied them. */
	load() {
		try {
			this.choices = JSON.parse(localStorage.getItem(KEY) ?? '{}');
		} catch {
			this.choices = {};
		}
	}

	set(changes: Choices) {
		this.choices = { ...this.choices, ...changes };
		// Each look comes with its own paper, which can then be changed.
		if (changes.look) this.choices.paper = changes.look === 'classic' ? 'cream' : 'white';
		applyDisplay(this.choices);
		try {
			localStorage.setItem(KEY, JSON.stringify(this.choices));
		} catch {
			// Storage is closed in some private windows: the choice then lasts until the page is left.
		}
	}
}

export const display = new Display();
