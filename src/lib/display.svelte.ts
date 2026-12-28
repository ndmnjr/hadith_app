import { read, save } from './storage.ts';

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
	/** Benefits in the side panel, or in a card under each text */
	benefits?: 'side' | 'under';
	/** Footnotes at the bottom of the digital page, or inside the text */
	notes?: 'apart' | 'inline';
	/** Sources of the texts from the footnotes, when these are inside the text: the first one, or all */
	takhreej?: 'short' | 'long';
	/** Whether explained words are underlined */
	underline?: boolean;
}

const KEY = 'display';

class Display {
	choices = $state.raw<Choices>({});
	/** The choices with the default of what was not chosen. app.html has the defaults of the first three. */
	all = $derived.by((): Required<Choices> => ({
		look: 'main',
		mode: 'auto',
		paper: 'white',
		size: matchMedia('(max-width: 760px)').matches ? 23 : 27,
		leading: 2.2,
		width: 720,
		benefits: matchMedia('(min-width: 1100px)').matches ? 'side' : 'under',
		notes: 'apart',
		takhreej: 'short',
		underline: true,
		...this.choices
	}));

	/** Reads the saved choices. app.html has already applied them. */
	load() {
		this.choices = read<Choices>(KEY) ?? {};
	}

	set(changes: Choices) {
		this.choices = { ...this.choices, ...changes };
		// Each look comes with its own paper, which can then be changed.
		if (changes.look) this.choices.paper = changes.look === 'classic' ? 'cream' : 'white';
		applyDisplay(this.choices);
		save(KEY, this.choices);
	}
}

export const display = new Display();
