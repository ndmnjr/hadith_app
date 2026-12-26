import { filterParams, getFilterTree, readFilters, rpc, runSearch } from '#lib/server/db.ts';
import type { ResultRow } from '#lib/types.ts';

export async function load({ url }) {
	const filters = readFilters(url);
	const [tree, results] = await Promise.all([
		getFilterTree(),
		runSearch(() =>
			rpc<ResultRow[]>('app_get_hadith_index', {
				...filterParams(filters),
				p_limit: 300,
				p_offset: 0
			})
		)
	]);
	return { tree, filters, ...results };
}
