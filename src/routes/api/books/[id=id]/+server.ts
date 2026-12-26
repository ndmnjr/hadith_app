import { cached, found } from '#lib/server/api.ts';
import { getReaderBook } from '#lib/server/reading.ts';

export const GET = async ({ params }) => cached(found(await getReaderBook(params.id)));
