import { browser } from '$app/env';
import { bookIndexForPage, rowsOnPage } from '#lib/browse/pages.ts';
import { openVolume } from '#lib/browse/texts.ts';
import type { TextRow, VolumeIndex } from '#lib/types.ts';

/** What is open: a printed page, or a whole book of the volume. */
export interface Reading {
	index: VolumeIndex;
	mode: 'pages' | 'book';
	page: number | null;
	bookIndex: number;
	rows: TextRow[];
}

/** Address: ?volume=1&page=12 or ?volume=1&view=book&book=3 */
export async function load({ url, data, fetch }): Promise<typeof data & { reading: Reading | null }> {
	const volumeId = Number(url.searchParams.get('volume'));
	if (!Number.isSafeInteger(volumeId) || volumeId < 1) return { ...data, reading: null };

	const texts = await openVolume(fetch, volumeId);
	const { index } = texts;

	if (index.firstPage !== null && index.lastPage !== null && url.searchParams.get('view') !== 'book') {
		const wanted = Math.trunc(Number(url.searchParams.get('page'))) || index.firstPage;
		const page = Math.min(Math.max(wanted, index.firstPage), index.lastPage);
		await texts.ensurePages(fetch, page, page + 2);
		// The pages after these are fetched ahead, so that they open at once.
		if (browser) texts.ensurePages(fetch, page + 3, page + 5).catch(() => {});
		return {
			...data,
			reading: {
				index,
				mode: 'pages',
				page,
				bookIndex: bookIndexForPage(index, page),
				rows: rowsOnPage(texts.rows, page)
			}
		};
	}

	const bookId = Number(url.searchParams.get('book'));
	const bookIndex = Math.max(
		0,
		index.books.findIndex((book) => book.id === bookId)
	);
	const book = index.books.at(bookIndex);
	return {
		...data,
		reading: {
			index,
			mode: 'book',
			page: null,
			bookIndex,
			rows: book ? await texts.book(fetch, book.id) : []
		}
	};
}
