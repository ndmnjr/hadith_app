import {
	filterParams,
	getFilterTree,
	idsParam,
	readFilters,
	rpc,
	runSearch,
	supabase
} from '#lib/server/db.ts';
import type { Rawi, ResultRow } from '#lib/types.ts';

export async function load({ url }) {
	const filters = readFilters(url);
	const ids = idsParam(url, 'rawi');
	const search = () =>
		rpc<ResultRow[]>('app_get_rawi_hadiths', {
			p_rawi_ids: ids,
			...filterParams(filters),
			p_limit: 500,
			p_offset: 0
		});
	const [tree, rawis, results] = await Promise.all([
		getFilterTree(),
		getRawis(ids),
		url.searchParams.has('show') ? runSearch(search) : { rows: null, error: null }
	]);
	return { tree, filters, rawis, ...results };
}

async function getRawis(ids: number[]): Promise<Rawi[]> {
	if (!ids.length) return [];
	const { data, error } = await supabase.from('rawis').select('id, name').in('id', ids);
	if (error) throw new Error(`rawis: ${error.message}`);
	const names = new Map(data.map((row) => [row.id, row.name]));
	return ids
		.filter((id) => names.has(id))
		.map((id) => ({ rawi_id: id, rawi_name: names.get(id) }));
}
