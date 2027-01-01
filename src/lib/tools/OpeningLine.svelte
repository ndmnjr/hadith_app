<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import type { Hit } from '#lib/types.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import PlaceName from './PlaceName.svelte';

	/** A line of the index: the number of a hadith, its narrator, its opening words and its place */
	let { hit }: { hit: Hit } = $props();

	// In the print, the narrations of Muslim that follow a hadith are in the footnotes too.
	const isNote = $derived(
		hit.type.startsWith('h_') ||
			(hit.type !== 'main' && hit.html.startsWith('<span class="muslim">'))
	);
</script>

<button
	class={['ln', { by: hit.narrators }]}
	onclick={() => (ui.full = { id: hit.id, benefits: false })}
	><b class="no">{ar(hit.no)}</b>{#if hit.narrators}<span class={['nr', { none: hit.narrators === '-' }]}
			>{hit.narrators}</span
		>{/if}<span class="tx">{@html hit.html}…</span><span class="pl"
		><PlaceName {...hit} />{#if hit.narrators && isNote}<i>حاشية</i>{/if}</span
	></button
>
