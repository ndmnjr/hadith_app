import { flushSync } from 'svelte';
import { MediaQuery } from 'svelte/reactivity';
import { read, save } from './storage.ts';

/** Names of the pages, which the style sheet reads from body[data-route] */
export type RouteName =
	| 'home'
	| 'read'
	/** A volume without page numbers or audio, shown book by book */
	| 'ch'
	| 'intro'
	| 'search'
	| 'atraf'
	| 'rawis'
	| 'musnad'
	| 'about';

export type Side = 'index' | 'study';
export type Popup = 'display' | 'help' | 'menu' | 'marks' | 'notes';
export type DockPanel = 'speed' | 'repeat' | 'reciter';

/** Which panels are open. The index and the benefits are columns on a wide screen and drawers on a small one. */
class Ui {
	wide = new MediaQuery('min-width: 1100px');
	phone = new MediaQuery('max-width: 760px');

	route = $state<RouteName>('home');
	index = $state(false);
	study = $state(false);
	/** What the study panel shows */
	tab = $state<'benefits' | 'meanings'>('benefits');
	popup = $state<Popup | null>(null);
	panel = $state<DockPanel | null>(null);
	/** All the audio buttons, on a phone */
	moreAudio = $state(false);
	/** Only the text and the audio */
	focus = $state(false);
	/** The bar and the row of buttons under it are out of sight, while the reader goes down the text */
	away = $state(false);
	#scrolled = 0;
	/** The filters cover the page on a phone */
	filters = $state(false);
	/** Text shown in the window of the whole hadith, and whether its benefits are open */
	full = $state<{ id: number; benefits: boolean } | null>(null);
	/** Hadith that is shared as an image */
	share = $state<number | null>(null);

	reading = $derived(this.route === 'read' || this.route === 'ch');
	shade = $derived(
		!this.wide.current &&
			(this.index ||
				this.study ||
				this.popup === 'help' ||
				this.popup === 'menu' ||
				(this.phone.current && !!this.panel))
	);

	/** The columns as the reader left them */
	columns() {
		const [index, study] = read<[boolean, boolean]>('columns') ?? [true, true];
		this.index = this.wide.current && index;
		this.study = this.wide.current && study;
	}

	isOpen(name: Side | Popup) {
		return name === 'index' || name === 'study' ? this[name] : this.popup === name;
	}
	toggle(name: Side | Popup, open = !this.isOpen(name)) {
		if (name !== 'index' && name !== 'study') {
			this.closeAll();
			this.popup = open ? name : null;
			return;
		}
		const change = () => {
			if (open) {
				this.panel = this.popup = null;
				if (!this.wide.current) this.index = this.study = false;
			}
			this[name] = open;
			if (this.wide.current && !this.focus) save('columns', [this.index, this.study]);
		};
		if (this.wide.current && this.reading) keepPlace(change);
		else change();
	}
	togglePanel(panel: DockPanel) {
		const open = this.panel !== panel;
		this.closeAll();
		this.panel = open ? panel : null;
	}
	closeAll() {
		this.popup = this.panel = null;
		if (!this.wide.current) this.index = this.study = false;
	}
	/** Going down hides the bars, and going up a little brings them back. After a jump of the site they are shown. */
	onscroll(jumped: boolean) {
		const end = document.documentElement.scrollHeight - innerHeight;
		const y = Math.max(0, Math.min(scrollY, end));
		const moved = y - this.#scrolled;
		if (Math.abs(moved) < 6 && !jumped) return;
		this.#scrolled = y;
		this.away = !jumped && !this.popup && moved > 0 && y > 90;
	}
	setFocus(on: boolean) {
		if (on === this.focus) return;
		keepPlace(() => {
			this.focus = on;
			if (on) {
				this.closeAll();
				this.index = this.study = false;
			} else this.columns();
		});
	}
}

export const ui = new Ui();

/** Changes that make the lines break elsewhere leave the text that is being read where it was. */
export function keepPlace(change: () => void) {
	const top = 100;
	const text =
		scrollY > 4 &&
		[...document.querySelectorAll<HTMLElement>('#chv article, #main article, #main .text')].find(
			(element) => element.offsetParent && element.getBoundingClientRect().bottom > top
		);
	if (!text) return change();
	const before = text.getBoundingClientRect();
	const read = (top - before.top) / before.height;
	flushSync(change);
	if (!text.offsetParent) return;
	const after = text.getBoundingClientRect();
	scrollBy(0, after.top + (read > 0 ? read * after.height : top - before.top) - top);
}

export const scrollBehavior = (): ScrollBehavior =>
	matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

/** Height of the audio bar at the bottom of the page */
export const dockHeight = () => document.getElementById('dock')?.offsetHeight ?? 0;
/** Height of the bar at the top, with the row of buttons that stays under it in the reader */
export const barHeight = () =>
	(document.getElementById('bar')?.offsetHeight ?? 60) +
	(document.querySelector<HTMLElement>('.view')?.offsetHeight ?? 0);
