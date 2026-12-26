import { error } from '@sveltejs/kit';
import type { TextRow, VolumeIndex } from '#lib/types.ts';
import { getFilterTree, rpc, supabase } from './db.ts';

interface ChapterPages {
	chapter_id: number;
	first_page: number | null;
	last_page: number | null;
}

/** Books, chapters and first pages of a volume, with vocalized names where there are any. */
export async function getVolumeIndex(volumeId: number): Promise<VolumeIndex> {
	const [tree, chapterPages, bookNames, chapterNames] = await Promise.all([
		getFilterTree(),
		rpc<ChapterPages[]>('app_browse_index', { p_volume_id: volumeId }),
		getVocalizedNames('books'),
		getVocalizedNames('chapters')
	]);
	if (!tree.volumes.some((volume) => volume.id === volumeId)) error(404, 'المجلد غير موجود');

	const firstPages = new Map(chapterPages.map((row) => [row.chapter_id, row.first_page]));
	const books = tree.books
		.filter((book) => book.volume_id === volumeId)
		.map((book) => {
			const chapters = tree.chapters
				.filter((chapter) => chapter.book_id === book.id)
				.map((chapter) => ({
					id: chapter.id,
					name: chapterNames.get(chapter.id) ?? chapter.name,
					page: firstPages.get(chapter.id) ?? null
				}));
			return {
				id: book.id,
				name: bookNames.get(book.id) ?? book.name,
				page: smallest(chapters.map((chapter) => chapter.page)),
				chapters
			};
		});
	const lastPages = chapterPages.flatMap((row) => row.last_page ?? []);
	return {
		id: volumeId,
		firstPage: smallest(chapterPages.map((row) => row.first_page)),
		lastPage: lastPages.length ? Math.max(...lastPages) : null,
		books
	};
}

function smallest(pages: (number | null)[]): number | null {
	const known = pages.filter((page) => page !== null);
	return known.length ? Math.min(...known) : null;
}

async function getVocalizedNames(table: 'books' | 'chapters'): Promise<Map<number, string>> {
	const { data, error } = await supabase
		.from(table)
		.select('id, name_tashkeel')
		.not('name_tashkeel', 'is', null);
	if (error) throw new Error(`${table}: ${error.message}`);
	return new Map(data.map((row) => [row.id, row.name_tashkeel]));
}

export const getPageTexts = (volumeId: number, from: number, to: number) =>
	rpc<TextRow[]>('app_browse_pages', {
		p_volume_id: volumeId,
		p_from_page: from,
		p_to_page: to
	});

const BATCH = 500;

export async function getBookTexts(volumeId: number, bookId: number): Promise<TextRow[]> {
	const rows: TextRow[] = [];
	for (;;) {
		const batch = await rpc<TextRow[]>('app_browse_content', {
			p_volume_id: volumeId,
			p_book_id: bookId,
			p_chapter_id: null,
			p_limit: BATCH,
			p_offset: rows.length
		});
		rows.push(...batch);
		if (batch.length < BATCH) return rows;
	}
}
