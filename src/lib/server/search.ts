import { bareText, escapeHtml, queryForms, searchable, type Searchable } from '../arabic.ts';
import type {
	ChapterHit,
	ExportRow,
	Filters,
	Hit,
	ListResults,
	MusnadResults,
	NarratorHit,
	NarratorName,
	NarratorResults,
	SearchResults,
	SearchTab
} from '../types.ts';
import { volumeName } from '../volumes.ts';
import { getLibrary, type Chapter, type Library, type Named, type Narrator, type Text } from './library.ts';

export const PAGE_SIZE = 20;
/** How many of each kind are shown together, before one kind is chosen */
const FEW: Record<Exclude<SearchTab, 'all'>, number> = {
	narrators: 3,
	chapters: 3,
	texts: 5,
	benefits: 3
};

const inScope = (filters: Filters) => (text: Pick<Text, 'volume' | 'book' | 'chapter'>) =>
	(!filters.volumes.length || filters.volumes.includes(text.volume)) &&
	(!filters.books.length || filters.books.includes(text.book)) &&
	(!filters.chapters.length || filters.chapters.includes(text.chapter));

const pageOf = <T>(rows: T[], page: number, size = PAGE_SIZE) =>
	rows.slice((page - 1) * size, page * size);

/* ---------- Pieces of text for the lists ---------- */

type Coloured = Pick<Text, 'plain' | 'colours'> & { search: Searchable };
const uncoloured = (text: string): Coloured => ({
	plain: text,
	colours: [],
	search: searchable(text)
});

/** Part of a text, with the words of al-Bukhari and Muslim in their colours */
function coloured({ plain, colours }: Coloured, start: number, end: number): string {
	let html = '';
	let at = start;
	for (const { from, to, name } of colours) {
		if (to <= at || from >= end) continue;
		const a = Math.max(from, at);
		const b = Math.min(to, end);
		html += `${escapeHtml(plain.slice(at, a))}<span class="${name}">${escapeHtml(plain.slice(a, b))}</span>`;
		at = b;
	}
	return html + escapeHtml(plain.slice(at, end));
}

/** The text around the words searched for, or its beginning when they are not in it */
function snippet(text: Coloured, query = '', length = 230): string {
	const { plain, search } = text;
	const i = query ? search.bare.indexOf(query) : -1;
	if (i < 0) {
		return plain.length > length
			? `${coloured(text, 0, plain.lastIndexOf(' ', length))}…`
			: coloured(text, 0, plain.length);
	}
	const from = search.at[i];
	let to = search.at[i + query.length - 1] + 1;
	while (to < plain.length && /[\u064B-\u065F\u0670]/.test(plain[to])) to += 1;
	const start = from > 90 ? plain.indexOf(' ', from - 80) + 1 : 0;
	const end = to + 140 < plain.length ? plain.lastIndexOf(' ', to + 140) : plain.length;
	return [
		start ? '…' : '',
		coloured(text, start, from),
		`<mark>${coloured(text, from, to)}</mark>`,
		coloured(text, to, end),
		end < plain.length ? '…' : ''
	].join('');
}

/** Whether a chapter holds the query, or each word of it is in its name or in the heading above it */
function chapterHas({ search, parent }: Chapter, query: string): boolean {
	if (search.bare.includes(query)) return true;
	if (!parent) return false;
	return query
		.split(' ')
		.every((word) => search.bare.includes(word) || parent.search.bare.includes(word));
}

/** A name with the query marked in it, or each of its words when they are apart */
function markedName({ name, search }: Named, query: string): string {
	const text: Coloured = { plain: name, colours: [], search };
	if (search.bare.includes(query)) return snippet(text, query);
	const marked = new Set<number>();
	for (const word of query.split(' ')) {
		for (let i = search.bare.indexOf(word); i >= 0; i = search.bare.indexOf(word, i + 1)) {
			const end = search.at[i + word.length] ?? name.length;
			for (let at = search.at[i]; at < end; at += 1) marked.add(at);
		}
	}
	let html = '';
	let open = false;
	for (let i = 0; i < name.length; i += 1) {
		if (marked.has(i) !== open) html += (open = !open) ? '<mark>' : '</mark>';
		html += escapeHtml(name[i]);
	}
	return html + (open ? '</mark>' : '');
}

const openings = new WeakMap<Text, string>();

/** The opening words of a text, in colour. They skip some of its words, so each takes the colour of its own place. */
function openingHtml(text: Text): string {
	const known = openings.get(text);
	if (known) return known;
	const html = styledOpening(text, false);
	openings.set(text, html);
	return html;
}

/** With `bold`, the words of the Prophet have the class «said» too */
function styledOpening(text: Text, bold: boolean): string {
	const inside = (i: number) => (part: { from: number; to: number }) => i >= part.from && i < part.to;
	const colourAt = (i: number) =>
		[text.colours.find(inside(i))?.name, bold && text.bold.some(inside(i)) && 'said']
			.filter(Boolean)
			.join(' ');
	const places: { bare: string; colour: string }[] = [];
	for (const match of text.plain.matchAll(/\S+/g)) {
		const bare = bareText(match[0]);
		const letter = Math.max(0, match[0].search(/[\u0621-\u064A\uFD40-\uFDFF]/));
		if (bare) places.push({ bare, colour: colourAt(match.index + letter) });
	}
	const words = text.opening.replace(/\.$/, '').split(/\s+/);
	const bares = words.map(bareText);
	let next = 0;
	let colour = '';
	let open = '';
	let html = '';
	words.forEach((word, i) => {
		if (bares[i]) {
			let found = -1;
			for (let j = next; j < places.length; j += 1) {
				if (places[j].bare !== bares[i]) continue;
				if (found < 0) found = j;
				if (!bares[i + 1] || places[j + 1]?.bare === bares[i + 1]) {
					found = j;
					break;
				}
			}
			if (found >= 0) {
				colour = places[found].colour;
				next = found + 1;
			}
		}
		if (colour !== open) {
			html += `${open && '</span>'}${i ? ' ' : ''}${colour && `<span class="${colour}">`}`;
			open = colour;
		} else if (i) html += ' ';
		html += escapeHtml(word);
	});
	return html + (open && '</span>');
}

const place = (text: Text) => ({
	id: text.id,
	no: text.no,
	type: text.type,
	volume: text.volume,
	book: text.book,
	chapter: text.chapter,
	page: text.from
});
/** The first form of the query that a text holds */
const formIn = (text: Text, forms: string[]) =>
	forms.find((form) => text.search.bare.includes(form));

const hit = (text: Text, query?: string): Hit => ({
	...place(text),
	html: snippet(text, query),
	narrator: text.narrator && { id: text.narrator.id, name: text.narrator.name }
});
const opening = (text: Text): Hit => ({ ...place(text), html: openingHtml(text) });

/* ---------- Search ---------- */

function find(library: Library, asked: string, filters: Filters) {
	const query = bareText(asked);
	const forms = queryForms(asked);
	const scope = inScope(filters);
	const has = (named: { search: Searchable }) => named.search.bare.includes(query);
	const books = [...library.books.values()].filter(
		(book) =>
			(!filters.volumes.length || filters.volumes.includes(book.volume)) &&
			(!filters.books.length || filters.books.includes(book.id))
	);
	const texts = [...library.texts.values()].filter(scope);
	return {
		texts: texts.filter((text) => formIn(text, forms)),
		chapters: [
			...(filters.chapters.length ? [] : books.filter(has)),
			...books
				.flatMap((book) => book.chapters)
				.filter(
					(chapter) =>
						(!filters.chapters.length || filters.chapters.includes(chapter.id)) &&
						chapterHas(chapter, query)
				)
		],
		narrators: [...library.narrators.values()]
			.filter((narrator) => narrator.bareNames.some((name) => name.includes(query)))
			.map((narrator) => ({ narrator, count: narrator.texts.filter(scope).length }))
			.filter(({ count }) => count)
			.sort((a, b) => b.count - a.count),
		benefits: texts.flatMap((text) =>
			text.benefits
				.map(({ quote, text: words }) => uncoloured(quote ? `${quote}: ${words}` : words))
				.filter(has)
				.map((benefit) => ({ text, benefit }))
		)
	};
}

/** Texts, books and chapters, narrators and benefits that hold the query, with or without tashkeel */
export async function search(
	query: string,
	filters: Filters,
	tab: SearchTab,
	page: number
): Promise<SearchResults> {
	const bare = bareText(query);
	const forms = queryForms(query);
	const library = await getLibrary();
	const found = find(library, query, filters);
	const part = <T>(name: Exclude<SearchTab, 'all'>, rows: T[]): T[] =>
		tab === 'all' ? rows.slice(0, FEW[name]) : tab === name ? pageOf(rows, page) : [];
	return {
		counts: {
			texts: found.texts.length,
			chapters: found.chapters.length,
			narrators: found.narrators.length,
			benefits: found.benefits.length
		},
		texts: part('texts', found.texts).map((text) => hit(text, formIn(text, forms))),
		chapters: part('chapters', found.chapters).map((row): ChapterHit => {
			if ('volume' in row) return { book: row.id, html: markedName(row, bare) };
			return {
				book: row.book,
				chapter: row.id,
				heading: row.parent && markedName(row.parent, bare),
				html: markedName(row, bare)
			};
		}),
		narrators: part('narrators', found.narrators).map(({ narrator, count }): NarratorHit => {
			const mark = (name: string) => snippet(uncoloured(name), bare);
			return {
				id: narrator.id,
				html: mark(narrator.name),
				aliases: bareText(narrator.name).includes(bare)
					? ''
					: narrator.aliases
							.filter((alias) => bareText(alias).includes(bare))
							.slice(0, 2)
							.map(mark)
							.join('، '),
				count
			};
		}),
		benefits: part('benefits', found.benefits).map(({ text, benefit }) => ({
			...place(text),
			html: snippet(benefit, bare, 190)
		}))
	};
}

/* ---------- Indexes ---------- */

const isMain = (text: Text) => text.type === 'main' || text.type === 'h_main';
const isPart = (text: Text) => text.type === 'part' || text.type === 'h_part';

const indexTexts = (library: Library, filters: Filters, parts: boolean) =>
	[...library.texts.values()].filter(inScope(filters)).filter((text) => parts || !isPart(text));

export async function hadithIndex(
	filters: Filters,
	parts: boolean,
	page: number
): Promise<ListResults> {
	const rows = indexTexts(await getLibrary(), filters, parts);
	return { total: rows.length, main: rows.filter(isMain).length, rows: pageOf(rows, page).map(opening) };
}

export async function narratorNames(filters: Filters): Promise<NarratorName[]> {
	const library = await getLibrary();
	const scope = inScope(filters);
	return [...library.narrators.values()]
		.map(({ id, name, texts }) => ({ id, name, count: texts.filter(scope).length }))
		.filter(({ count }) => count)
		.sort((a, b) => b.count - a.count);
}

/** Narrators whose name or another name of theirs holds the query, those that begin with it first */
export async function suggestNarrators(query: string) {
	const bare = bareText(query);
	if (!bare) return [];
	const library = await getLibrary();
	const begins = (narrator: Narrator) =>
		Number(narrator.bareNames.some((name) => name.startsWith(bare)));
	return [...library.narrators.values()]
		.filter((narrator) => narrator.texts.length)
		.filter((narrator) => narrator.bareNames.some((name) => name.includes(bare)))
		.sort((a, b) => begins(b) - begins(a) || b.texts.length - a.texts.length)
		.slice(0, 8)
		.map(({ id, name, aliases }) => ({ id, name, aliases: aliases.slice(0, 2) }));
}

export async function narratorResults(
	narrators: { id: number; page: number }[],
	filters: Filters
): Promise<NarratorResults[]> {
	const library = await getLibrary();
	return narrators.flatMap(({ id, page }) => {
		const narrator = library.narrators.get(id);
		if (!narrator) return [];
		const { name, aliases, bio, death, musnad, source } = narrator;
		const rows = narrator.texts.filter(inScope(filters));
		return {
			...{ id, name, aliases, bio, death, musnad, source },
			total: rows.length,
			rows: pageOf(rows, page).map((text) => hit(text))
		};
	});
}

const musnadGroups = (library: Library, filters: Filters) => {
	const groups = new Map<number, { narrator: Narrator; texts: Text[] }[]>();
	for (const narrator of library.narrators.values()) {
		const texts = narrator.texts.filter(inScope(filters));
		if (!texts.length) continue;
		const group = groups.get(texts.length) ?? [];
		groups.set(texts.length, group);
		group.push({ narrator, texts });
	}
	return groups;
};

/** About twenty hadiths in a page, without splitting the hadiths of a narrator over two pages */
export const musnadPageSize = (hadiths: number) => Math.max(1, Math.floor(PAGE_SIZE / hadiths));

export async function musnad(
	filters: Filters,
	hadiths: number,
	page: number
): Promise<MusnadResults> {
	const groups = musnadGroups(await getLibrary(), filters);
	const counts = [...groups.keys()].sort((a, b) => a - b);
	const chosen = groups.has(hadiths) ? hadiths : (counts[0] ?? hadiths);
	const group = groups.get(chosen) ?? [];
	return {
		bars: counts.map((count) => ({ hadiths: count, narrators: groups.get(count)!.length })),
		hadiths: chosen,
		total: group.length,
		narrators: pageOf(group, page, musnadPageSize(chosen)).map(({ narrator, texts }) => ({
			id: narrator.id,
			name: narrator.name,
			count: texts.length,
			rows: texts.slice(0, PAGE_SIZE).map(opening)
		}))
	};
}

/* ---------- Export: every result, with its whole text, or its opening words in the index ---------- */

export type ExportRequest =
	| { kind: 'search'; query: string }
	| { kind: 'index'; parts: boolean }
	| { kind: 'narrators'; ids: number[] }
	| { kind: 'musnad'; hadiths: number };

export async function exportRows(request: ExportRequest, filters: Filters): Promise<ExportRow[]> {
	const library = await getLibrary();
	const chapterOf = (text: Text) => {
		const { name, parent } = library.chapters.get(text.chapter)!;
		return parent ? `${parent.name}، ${name}` : name;
	};
	const row = (text: Text, narrator?: string): ExportRow => ({
		narrator,
		no: text.no,
		text: text.plain,
		volume: volumeName(text.volume),
		book: library.books.get(text.book)!.name,
		chapter: chapterOf(text),
		page: text.from
	});
	switch (request.kind) {
		case 'search':
			return find(library, request.query, filters).texts.map((text) =>
				row(text, text.narrator?.name)
			);
		case 'index': {
			const names = new Map<Text, string[]>();
			for (const { name, texts } of library.narrators.values()) {
				for (const text of texts) names.set(text, [...(names.get(text) ?? []), name]);
			}
			return indexTexts(library, filters, request.parts).map((text) => ({
				// A part of a narration has the narrator of the text it is from.
				...row(text, (!isPart(text) && names.get(text)?.join('، ')) || '-'),
				type: text.type,
				text: `${text.opening.replace(/\.$/, '')}…`,
				html: `${styledOpening(text, true)}…`
			}));
		}
		case 'narrators':
			return request.ids.flatMap((id) => {
				const narrator = library.narrators.get(id);
				const texts = narrator?.texts.filter(inScope(filters)) ?? [];
				return texts.map((text) => row(text, narrator!.name));
			});
		case 'musnad':
			return (musnadGroups(library, filters).get(request.hadiths) ?? []).flatMap(
				({ narrator, texts }) => texts.map((text) => row(text, narrator.name))
			);
	}
}
