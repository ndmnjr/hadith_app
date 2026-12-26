import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '$app/env/private';
import type { FilterTree, Filters, Rawi } from '#lib/types.ts';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
	auth: { persistSession: false, autoRefreshToken: false }
});

export async function rpc<T>(name: string, params: Record<string, unknown> = {}): Promise<T> {
	const { data, error } = await supabase.rpc(name, params);
	if (error) throw new Error(`${name}: ${error.message}`);
	return data as T;
}

export const getFilterTree = () => rpc<FilterTree>('app_get_filter_tree');

export const searchRawis = (query: string) =>
	rpc<Rawi[]>('app_search_rawis', { p_query: query, p_limit: 500 });

/** Numbers of a repeated query parameter: ?volume=1&volume=2 */
export function idsParam(url: URL, name: string): number[] {
	return url.searchParams
		.getAll(name)
		.map(Number)
		.filter((id) => Number.isSafeInteger(id) && id > 0);
}

export function readFilters(url: URL): Filters {
	return {
		volumes: idsParam(url, 'volume'),
		books: idsParam(url, 'book'),
		chapters: idsParam(url, 'chapter')
	};
}

export function filterParams(filters: Filters) {
	return {
		p_volume_ids: filters.volumes,
		p_book_ids: filters.books,
		p_chapter_ids: filters.chapters
	};
}

export interface Results<T> {
	rows: T[] | null;
	error: string | null;
}

/** Runs a search. A failure is shown in the page, which keeps the form as it was filled. */
export async function runSearch<T>(search: () => Promise<T[]>): Promise<Results<T>> {
	try {
		return { rows: await search(), error: null };
	} catch (cause) {
		console.error(cause);
		return { rows: null, error: 'تعذّر تحميل النتائج. حاول مرة أخرى.' };
	}
}
