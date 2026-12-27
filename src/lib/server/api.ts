import { dev } from '$app/env';
import { error } from '@sveltejs/kit';
import type { Filters } from '../types.ts';

/**
 * The answers change only when the data does, so the CDN keeps them: ten minutes, then renews them quietly.
 * While the site is developed nothing is kept, so that a change is seen at once.
 */
const KEEP = dev ? 'no-store' : 'public, max-age=60, s-maxage=600, stale-while-revalidate=86400';

export const cached = (data: unknown) =>
	Response.json(data, {
		headers: { 'cache-control': KEEP }
	});

export function found<T>(data: T | null): T {
	if (data === null) error(404, 'غير موجود');
	return data;
}

/** Numbers of a repeated query parameter: ?volume=1&volume=2 */
export const numbers = (url: URL, name: string): number[] =>
	url.searchParams
		.getAll(name)
		.map(Number)
		.filter((id) => Number.isSafeInteger(id) && id > 0);

export const pageParam = (url: URL) => numbers(url, 'page')[0] ?? 1;

export const filtersOf = (url: URL): Filters => ({
	volumes: numbers(url, 'volume'),
	books: numbers(url, 'book'),
	chapters: numbers(url, 'chapter')
});
