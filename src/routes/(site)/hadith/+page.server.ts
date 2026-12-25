import { rpc, runSearch } from '#lib/server/db.ts';
import type { TextRow } from '#lib/types.ts';

export async function load({ url }) {
	const id = Number(url.searchParams.get('id'));
	if (!Number.isSafeInteger(id) || id < 1) return { id: null, rows: null, error: null };
	const results = await runSearch(() =>
		rpc<TextRow[]>('app_get_hadith_context', { p_hadith_id: id })
	);
	return { id, ...results };
}
