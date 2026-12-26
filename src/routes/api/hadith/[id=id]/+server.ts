import { cached, found } from '#lib/server/api.ts';
import { getWholeHadith } from '#lib/server/reading.ts';

export const GET = async ({ params }) => cached(found(await getWholeHadith(params.id)));
