import { rpc } from '#lib/server/db.ts';
import type { HadithDetails } from '#lib/types.ts';

export async function GET({ params }) {
	return Response.json(
		await rpc<HadithDetails[]>('app_get_single_hadith_details', { p_hadith_id: params.id })
	);
}
