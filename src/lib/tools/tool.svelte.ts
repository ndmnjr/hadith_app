import { ar, bareText } from '../arabic.ts';
import { getJson } from '../api.ts';
import { toRanges } from '../ranges.ts';
import { contents } from '../tree.svelte.ts';
import type { Filters } from '../types.ts';
import { ui } from '../ui.svelte.ts';
import { shortVolumeName, volumeName } from '../volumes.ts';

export type Level = keyof Filters;

export interface Option {
	id: number;
	name: string;
	/** Chapters under a collective heading. Choosing the heading chooses them. */
	under?: number[];
	parent?: number;
}

export interface LevelOptions {
	level: Level;
	title: string;
	options: Option[];
}

/** How many names of a filter are written in an exported file */
const NAMED = 10;

const NOTHING: Filters = { volumes: [], books: [], chapters: [] };

/** What each filter offers, inside what was chosen in the ones before it */
export function levelsOf({ volumes, books }: Filters): LevelOptions[] {
	const open = contents.tree.volumes;
	const shownBooks = [...contents.books.values()].filter(
		(book) => !volumes.length || volumes.includes(book.volume)
	);
	const withVolume = open.length > 1 && volumes.length !== 1;
	return [
		{
			level: 'volumes',
			title: 'المجلد',
			options: open.map(({ id }) => ({ id, name: volumeName(id) }))
		},
		{
			level: 'books',
			title: 'الكتاب',
			options: shownBooks.map(({ id, name, volume }) => ({
				id,
				name: withVolume ? `${name} (${shortVolumeName(volume)})` : name
			}))
		},
		{
			level: 'chapters',
			title: 'الباب',
			options: shownBooks
				.filter((book) => !books.length || books.includes(book.id))
				.flatMap((book) => book.chapters)
				.map(({ id, name, parent }) => ({
					id,
					name,
					parent,
					under: contents.headings.get(id)?.map((chapter) => chapter.id)
				}))
		}
	];
}

/** What is really chosen: a collective heading has no texts of its own */
export const idsOf = (options: Option[]) =>
	options.filter((option) => !option.under).map((option) => option.id);

/** The chosen filters in words, such as «المجلد: الجمع بين الصحيحين ١» */
export const scopeOf = (filters: Filters) =>
	levelsOf(filters)
		.filter(({ level }) => filters[level].length)
		.map(({ level, title, options }) => {
			const chosen = options.filter(({ id }) => filters[level].includes(id));
			if (chosen.length === idsOf(options).length) return `${title}: الكل`;
			const names = chosen.slice(0, NAMED).map(({ name }) => name);
			const others = chosen.length - names.length;
			return `${title}: ${names.join('، ')}${others ? `، و${ar(others)} غيرها` : ''}`;
		});

/** Drops what no longer has a place in the lists, after a filter before it changed */
function tidy(filters: Filters): Filters {
	const result = { ...filters };
	for (const level of ['books', 'chapters'] as const) {
		const { options } = levelsOf(result).find((group) => group.level === level)!;
		const ids = new Set(idsOf(options));
		result[level] = result[level].filter((id) => ids.has(id));
	}
	return result;
}

const sizeOf = ({ volumes, books, chapters }: Filters) =>
	volumes.length + books.length + chapters.length;

/** The state of a search page. It is kept while the site is open, so that going back finds it as it was. */
export class Tool<T> {
	/** Filters of the results */
	applied = $state.raw(NOTHING);
	/** On a small screen the choices wait for «تطبيق» */
	draft = $state.raw<Filters | null>(null);
	shown = $derived(this.draft ?? this.applied);
	count = $derived(sizeOf(this.applied));
	results = $state.raw<T | null>(null);
	failed = $state(false);
	#url = '';
	#request: AbortController | undefined;

	/** Called when the filters of the results change */
	constructor(private readonly onfilter: () => void) {}

	choose(level: Level, ids: number[]) {
		const filters = tidy({ ...this.shown, [level]: ids });
		if (this.draft) this.draft = filters;
		else this.#apply(filters);
	}
	/** Chooses or leaves some of the options of a filter */
	mark(level: Level, ids: number[], on: boolean) {
		const others = this.shown[level].filter((id) => !ids.includes(id));
		this.choose(level, on ? [...others, ...ids] : others);
	}
	clear() {
		if (this.draft) this.draft = NOTHING;
		else this.#apply(NOTHING);
	}
	/** Opens and closes the filters that cover a small screen */
	open() {
		this.draft = this.applied;
		ui.filters = true;
	}
	close() {
		this.draft = null;
		ui.filters = false;
	}
	applyDraft() {
		const filters = this.draft;
		this.close();
		if (filters) this.#apply(filters);
	}
	#apply(filters: Filters) {
		this.applied = filters;
		this.onfilter();
	}

	/** The address of the results, with the filters in it */
	url(path: string, parameters: Record<string, string | number | number[]> = {}) {
		const query = new URLSearchParams();
		const all = {
			...parameters,
			volume: toRanges(this.applied.volumes),
			book: toRanges(this.applied.books),
			chapter: toRanges(this.applied.chapters)
		};
		for (const [name, value] of Object.entries(all)) {
			if (value === '') continue;
			for (const one of Array.isArray(value) ? value : [value]) query.append(name, String(one));
		}
		return query.size ? `/api/${path}?${query}` : `/api/${path}`;
	}
	/** Loads the results of an address. The ones before them stay on the screen until they arrive. */
	load(url: string) {
		if (url === this.#url && !this.failed) return;
		this.#request?.abort();
		const { signal } = (this.#request = new AbortController());
		this.#url = url;
		this.failed = false;
		getJson<T>(url, signal).then(
			(results) => {
				if (!signal.aborted) this.results = results;
			},
			(cause) => {
				if (signal.aborted) return;
				console.error(cause);
				this.failed = true;
			}
		);
	}
}

export const matches = (name: string, query: string) => bareText(name).includes(bareText(query));
