import { filterParams, getFilterTree, readFilters, rpc, runSearch } from '#lib/server/db.ts';
import type { ResultRow } from '#lib/types.ts';

export async function load({ url }) {
	const query = url.searchParams.get('q') ?? '';
	const types = url.searchParams.getAll('type');
	const filters = readFilters(url);
	const search = () =>
		rpc<ResultRow[]>('app_search_hadith', {
			p_query: query,
			...filterParams(filters),
			p_types: types,
			p_limit: 500,
			p_offset: 0
		});
	const [tree, results] = await Promise.all([
		getFilterTree(),
		url.searchParams.has('show') ? runSearch(search) : { rows: null, error: null }
	]);
	return { tree, query, types, filters, ...results };
}
