import { goto } from '$app/navigation';
import { page } from '$app/state';
import { openPlace } from '../actions.ts';
import { withoutMarks } from '../arabic.ts';
import { contents } from '../tree.svelte.ts';
import { ui } from '../ui.svelte.ts';
import { reader } from './reader.svelte.ts';

interface Turn {
	label: string;
	disabled: boolean;
	go(): void;
}

/** What the buttons for turning do, in the text, at the sides of the page and in the bar of the introduction */
class Turning {
	/** The volume whose introduction is open */
	volume = $derived(Number(page.params.volume ?? 1));
	sections = $derived(contents.introOf(this.volume));
	section = $derived(Number(page.params.section ?? 1));
	isLastSection = $derived(this.section >= this.sections.length);
	firstBook = $derived(withoutMarks(contents.booksOf(this.volume)[0]?.name ?? ''));

	previous = $derived.by((): Turn => {
		if (ui.route === 'intro') {
			return {
				label: 'القسم السابق',
				disabled: this.section <= 1,
				go: () => goto(`/intro/${this.volume}/${this.section - 1}`)
			};
		}
		return {
			label: reader.whole ? 'الكتاب السابق' : 'الصفحة السابقة',
			disabled: reader.turns.previous === null,
			go: () => reader.turn(-1)
		};
	});
	next = $derived.by((): Turn => {
		if (ui.route === 'intro') {
			return this.isLastSection
				? {
						label: `ابدأ من ${this.firstBook}`,
						disabled: false,
						go: () => startReading(this.volume)
					}
				: {
						label: 'القسم التالي',
						disabled: false,
						go: () => goto(`/intro/${this.volume}/${this.section + 1}`)
					};
		}
		return {
			label: reader.whole ? 'الكتاب التالي' : 'الصفحة التالية',
			disabled: reader.turns.next === null,
			go: () => reader.turn(1)
		};
	});

	openSection(volume: number, section: number) {
		if (!ui.wide.current) ui.closeAll();
		else ui.popup = ui.panel = null;
		return goto(`/intro/${volume}/${section}`);
	}
}

export const turning = new Turning();

/** The first chapter of a volume, after its introduction */
export function startReading(volume: number) {
	reader.usual();
	return openPlace({ chapter: contents.booksOf(volume)[0].chapters[0].id });
}
