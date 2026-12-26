import { cached, filtersOf, pageParam } from '#lib/server/api.ts';
import { hadithIndex } from '#lib/server/search.ts';

export const GET = async ({ url }) => cached(await hadithIndex(filtersOf(url), pageParam(url)));
