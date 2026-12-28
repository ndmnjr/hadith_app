<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import HadithButtons from '#lib/components/HadithButtons.svelte';
	import { contents } from '#lib/tree.svelte.ts';
	import type { Hit, TextType } from '#lib/types.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { volumeName } from '#lib/volumes.ts';

	let { hit }: { hit: Hit } = $props();

	const KINDS: Record<TextType, string> = {
		main: '',
		sub: 'رواية تابعة',
		part: 'جزء من رواية',
		h_main: 'من الحاشية',
		h_part: 'من الحاشية'
	};
</script>

<div class="hit">
	<p class="src">{volumeName(hit.volume)}</p>
	<p class="tx">
		{#if hit.type === 'main' || hit.type === 'h_main'}<b class="no">{ar(hit.no)} -</b>
		{/if}{@html hit.html}
	</p>
	<p class="wh">
		{volumeName(hit.volume)}<i>{contents.bookName(hit.book)}</i
		>{#if contents.headingName(hit.chapter)}<i>{contents.headingName(hit.chapter)}</i>{/if}<i
			>{contents.chapterName(hit.chapter)}</i
		>{#if hit.page}{' '}<i>ص {ar(hit.page)}</i>{/if}
	</p>
	<div class="ft">
		{#if KINDS[hit.type]}<span>{KINDS[hit.type]}</span>{/if}
		{#if hit.narrator}<a href="/narrators?id={hit.narrator.id}">{hit.narrator.name}</a>{/if}
		<div class="ac">
			<button onclick={() => (ui.full = { id: hit.id, benefits: false })}
				>استعرض الحديث كاملًا</button
			>
			<HadithButtons id={hit.id} />
		</div>
	</div>
</div>
