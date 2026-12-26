import { getJson } from '#lib/api.ts';
import { contents } from '#lib/tree.svelte.ts';
import type { Tree } from '#lib/types.ts';

// The pages depend on what is kept on the device: the view, the place and the audio.
export const ssr = false;

let loaded = false;

export async function load() {
	if (loaded) return;
	contents.tree = await getJson<Tree>('/api/tree');
	loaded = true;
}
