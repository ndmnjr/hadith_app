import { cached, filtersOf, numbers, pageParam, sizeParam } from '#lib/server/api.ts';
import { musnad } from '#lib/server/search.ts';

export const GET = async ({ url }) =>
	cached(await musnad(filtersOf(url), numbers(url, 'hadiths')[0] ?? 1, pageParam(url), sizeParam(url)));
