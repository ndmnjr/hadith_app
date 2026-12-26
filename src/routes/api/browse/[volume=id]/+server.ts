import { getVolumeIndex } from '#lib/server/browse.ts';

export async function GET({ params }) {
	return Response.json(await getVolumeIndex(params.volume));
}
