<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import type { Hit } from '#lib/types.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { KINDS } from './kinds.ts';
	import PlaceName from './PlaceName.svelte';

	interface Props {
		hit: Hit;
		/** Whether to say that a text is a narration or from the footnotes */
		kind?: boolean;
	}
	/** A line of the index: the number of a hadith, its opening words and its place */
	let { hit, kind = false }: Props = $props();
</script>

<button class="ln" onclick={() => (ui.full = { id: hit.id, benefits: false })}
	><b class="no">{ar(hit.no)}</b><span class="tx">{@html hit.html}…</span><span class="pl"
		><PlaceName {...hit} />{#if kind && KINDS[hit.type]}<i>{KINDS[hit.type]}</i>{/if}</span
	></button
>
