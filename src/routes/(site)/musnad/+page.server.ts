import { filterParams, getFilterTree, readFilters, rpc, runSearch } from '#lib/server/db.ts';
import type { ResultRow } from '#lib/types.ts';

export async function load({ url }) {
	const filters = readFilters(url);
	const count = Math.max(1, Math.trunc(Number(url.searchParams.get('count'))) || 1);
	const search = () =>
		rpc<ResultRow[]>('app_get_narrator_musnad', {
			p_narration_count: count,
			...filterParams(filters),
			p_limit: 500,
			p_offset: 0
		});
	const [tree, results] = await Promise.all([
		getFilterTree(),
		url.searchParams.has('show') ? runSearch(search) : { rows: null, error: null }
	]);
	return { tree, filters, count, ...results };
}
