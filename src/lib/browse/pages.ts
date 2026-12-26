import { escapeHtml, toArabicDigits } from '../text.ts';
import type { TextRow, VolumeIndex } from '../types.ts';

export interface PrintedPage {
	n: number | null;
	html: string;
}

/** First and last printed page a row covers: a long hadith can run over several pages. */
export function rowSpan(row: TextRow): [number, number] {
	const start = Number(row.page_number);
	if (row.end_page != null) return [start, Math.max(start, Number(row.end_page))];
	return [start, Math.max(start, ...innerPages(row.text_html))];
}

function innerPages(html: string | null): number[] {
	return [...(html ?? '').matchAll(/data-p="(\d+)"/g)].map((match) => Number(match[1]));
}

export function compareRows(a: TextRow, b: TextRow): number {
	return (
		a.volume_order - b.volume_order ||
		a.book_order - b.book_order ||
		a.chapter_order - b.chapter_order ||
		a.hadith_order - b.hadith_order ||
		a.hadith_id - b.hadith_id
	);
}

export function rowsOnPage(rows: TextRow[], page: number): TextRow[] {
	return rows
		.filter((row) => {
			if (row.page_number == null) return false;
			const [first, last] = rowSpan(row);
			return first <= page && page <= last;
		})
		.sort(compareRows);
}

/** Position of the book that is being read on a page. */
export function bookIndexForPage(index: VolumeIndex, page: number): number {
	return Math.max(
		0,
		index.books.findLastIndex((book) => book.page != null && book.page <= page)
	);
}

/** Hadith numbers in volumes 1-6 are black; later volumes keep the default red. */
export function numberClass(volumeId: number): string {
	return volumeId >= 1 && volumeId <= 6 ? 'hadith-detail-number is-black' : 'hadith-detail-number';
}

/**
 * Reading-view HTML of the rows: book and chapter headings (with anchor ids) and hadith texts.
 * With markPages, a <span data-p="N"></span> is placed where each row's printed page starts.
 */
export function renderTexts(
	rows: TextRow[],
	index: VolumeIndex,
	options: { fullTakhreej: boolean; markPages: boolean }
): string {
	const bookNames = new Map(index.books.map((book) => [book.id, book.name]));
	const chapterNames = new Map(
		index.books.flatMap((book) => book.chapters.map((chapter) => [chapter.id, chapter.name]))
	);
	const blocks: string[] = [];
	let bookId: number | null = null;
	let chapterId: number | null = null;
	let page: number | null = null;
	let hasText = false;

	for (const row of rows) {
		if (options.markPages && row.page_number != null && Number(row.page_number) !== page) {
			page = Number(row.page_number);
			blocks.push(`<span data-p="${page}"></span>`);
		}
		if (row.book_id !== bookId) {
			bookId = row.book_id;
			chapterId = null;
			const name = bookNames.get(bookId) ?? row.book_name;
			blocks.push(`<h2 class="browse-reading-book" id="browse-b-${bookId}">${escapeHtml(name)}</h2>`);
		}
		if (row.chapter_id !== chapterId) {
			chapterId = row.chapter_id;
			const name = chapterNames.get(chapterId) ?? row.chapter_name;
			blocks.push(
				`<h3 class="browse-reading-chapter" id="browse-c-${chapterId}">${escapeHtml(name)}</h3>`
			);
		}

		const html = row.text_html || escapeHtml(row.hadith_text);
		page = innerPages(html).at(-1) ?? page;
		const source = options.fullTakhreej ? row.takhreej_full : row.takhreej;
		const takhreej = source
			? `<span class="browse-reading-takhreej">${escapeHtml(source)}</span>`
			: '';
		const text = `<span class="hadith-detail-inline-p">${html}</span>${takhreej}`;
		if (row.hadith_type === 'main' || row.hadith_type === 'sub' || row.hadith_type === 'part') {
			hasText = true;
			const prefix = {
				main: `<span class="${numberClass(row.volume_id)}">${escapeHtml(toArabicDigits(row.hadith_number ?? ''))} -</span>`,
				sub: '<span class="hadith-detail-bullet">●</span>',
				part: ''
			}[row.hadith_type];
			blocks.push(
				`<div class="hadith-detail-text-block browse-reading-text-block">${prefix}${text}</div>`
			);
		} else if (hasText) {
			blocks.push(`<div class="browse-reading-footnote">${text}</div>`);
		}
	}
	return blocks.join('');
}

const VOID_TAGS = new Set(['hr', 'br', 'img', 'wbr']);

/**
 * Splits HTML holding <span data-p="N"></span> markers into printed pages.
 * Tags open across a page break are closed and reopened on the next page.
 */
export function splitPages(html: string): PrintedPage[] {
	const tag = /<(\/?)([a-zA-Z0-9]+)([^>]*)>/g;
	const open: { name: string; raw: string }[] = [];
	let current: PrintedPage = { n: null, html: '' };
	const pages = [current];
	let last = 0;
	let match: RegExpExecArray | null;
	while ((match = tag.exec(html))) {
		const [raw, closing, rawName, attrs] = match;
		const name = rawName.toLowerCase();
		current.html += html.slice(last, match.index);
		last = tag.lastIndex;

		const marker = !closing && name === 'span' ? /data-p="(\d+)"/.exec(attrs) : null;
		if (marker) {
			if (html.startsWith('</span>', last)) last = tag.lastIndex = last + '</span>'.length;
			const n = Number(marker[1]);
			if (n === current.n) continue;
			current.html += open.map((item) => `</${item.name}>`).reverse().join('');
			current = { n, html: open.map((item) => item.raw.replace(/\sid="[^"]*"/, '')).join('') };
			pages.push(current);
			continue;
		}

		current.html += raw;
		if (VOID_TAGS.has(name) || attrs.trim().endsWith('/')) continue;
		if (closing) {
			const at = open.findLastIndex((item) => item.name === name);
			if (at >= 0) open.splice(at);
		} else {
			open.push({ name, raw });
		}
	}
	current.html += html.slice(last);
	return pages.filter((page) => page.html.replace(/<[^>]+>/g, '').trim());
}

/**
 * HTML of one printed page. A page can come back in several pieces: a footnote may end on
 * the next page while the text after it is still on this one.
 */
export function renderPage(
	rows: TextRow[],
	index: VolumeIndex,
	page: number,
	fullTakhreej: boolean
): string {
	return splitPages(renderTexts(rows, index, { fullTakhreej, markPages: true }))
		.filter((item) => item.n === page)
		.map((item) => item.html)
		.join('');
}
