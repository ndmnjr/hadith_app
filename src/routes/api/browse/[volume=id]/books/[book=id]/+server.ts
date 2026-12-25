import { getBookTexts } from '#lib/server/browse.ts';

export async function GET({ params }) {
	return Response.json(await getBookTexts(params.volume, params.book));
}
