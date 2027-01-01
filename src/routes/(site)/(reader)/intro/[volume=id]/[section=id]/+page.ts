import { error } from '@sveltejs/kit';
import { contents } from '#lib/tree.svelte.ts';

export async function load({ params, parent }) {
	await parent();
	if (params.section > contents.introOf(params.volume).length) error(404);
}
