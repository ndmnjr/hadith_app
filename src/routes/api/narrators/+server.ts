import { cached, filtersOf, numbers, sizeParam } from '#lib/server/api.ts';
import { narratorNames, narratorResults, suggestNarrators } from '#lib/server/search.ts';

/** ?q= suggests names, ?id=3&at=2 gives the second page of a narrator's hadiths, and neither gives every name. */
export async function GET({ url }) {
	const query = url.searchParams.get('q');
	if (query !== null) return cached(await suggestNarrators(query.slice(0, 100)));
	const ids = numbers(url, 'id');
	if (!ids.length) return cached(await narratorNames(filtersOf(url)));
	const pages = numbers(url, 'at');
	const chosen = ids.map((id, i) => ({ id, page: pages[i] ?? 1 }));
	return cached(await narratorResults(chosen, filtersOf(url), sizeParam(url)));
}
