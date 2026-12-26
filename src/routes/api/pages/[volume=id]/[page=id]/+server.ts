import { cached, found } from '#lib/server/api.ts';
import { getPrintedPage } from '#lib/server/reading.ts';

export const GET = async ({ params }) =>
	cached(found(await getPrintedPage(params.volume, params.page)));
