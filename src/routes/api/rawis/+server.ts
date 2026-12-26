import { searchRawis } from '#lib/server/db.ts';

export async function GET({ url }) {
	return Response.json(await searchRawis(url.searchParams.get('q') ?? ''));
}
