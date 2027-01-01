import { cached, filtersOf, pageParam, sizeParam } from '#lib/server/api.ts';
import { search } from '#lib/server/search.ts';
import type { SearchTab } from '#lib/types.ts';

const TABS: SearchTab[] = ['all', 'texts', 'chapters', 'narrators', 'benefits'];

export async function GET({ url }) {
	const tab = TABS.find((name) => name === url.searchParams.get('tab')) ?? 'all';
	const query = (url.searchParams.get('q') ?? '').slice(0, 300);
	return cached(await search(query, filtersOf(url), tab, pageParam(url), sizeParam(url)));
}
