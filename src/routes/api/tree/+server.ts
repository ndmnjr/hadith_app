import { cached } from '#lib/server/api.ts';
import { getLibrary } from '#lib/server/library.ts';

export const GET = async () => cached((await getLibrary()).tree);
