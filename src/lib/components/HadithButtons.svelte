<script lang="ts">
	import { copyHadith, copyLink, toggleMark } from '#lib/actions.ts';
	import { marks } from '#lib/reader/marks.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import Icon from './Icon.svelte';

	/** Buttons of a hadith outside the text of the reader */
	let { id, share = false }: { id: number; share?: boolean } = $props();
</script>

<button onclick={() => copyHadith(id)}>نسخ</button>
{#if share}
	<button
		class="ib"
		aria-label="شارك الحديث كصورة"
		title="شارك الحديث كصورة"
		onclick={() => (ui.share = id)}><Icon name="image" size={20} /></button
	>
{/if}
<button
	class="ib"
	aria-label="انسخ رابط الحديث"
	title="انسخ رابط الحديث"
	onclick={() => copyLink(id)}><Icon name="link" size={20} /></button
>
<button
	class="ib"
	data-mark={id}
	aria-pressed={marks.hadiths.has(id)}
	aria-label="احفظ في علاماتي"
	title="احفظ في علاماتي"
	onclick={() => toggleMark(id)}><Icon name="mark" size={20} /></button
>
