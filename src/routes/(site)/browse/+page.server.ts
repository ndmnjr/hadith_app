import { getFilterTree } from '#lib/server/db.ts';

export async function load() {
	const { volumes } = await getFilterTree();
	return { volumes };
}
