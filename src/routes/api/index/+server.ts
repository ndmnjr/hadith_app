import { cached, filtersOf, pageParam, sizeParam, withParts } from '#lib/server/api.ts';
import { hadithIndex } from '#lib/server/search.ts';

export const GET = async ({ url }) =>
	cached(await hadithIndex(filtersOf(url), withParts(url), pageParam(url), sizeParam(url)));
