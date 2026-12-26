<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import type { Hit } from '#lib/types.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import PlaceName from './PlaceName.svelte';

	/** A line of the index: the number of a hadith, its opening words and its place */
	let { hit }: { hit: Hit } = $props();
</script>

<button class="ln" onclick={() => (ui.full = { id: hit.id, benefits: false })}
	><b class="no">{ar(hit.no)}</b><span class="tx">{@html hit.html}…</span><span class="pl"
		><PlaceName {...hit} /></span
	></button
>
