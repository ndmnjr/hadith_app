<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import CloseButton from './CloseButton.svelte';

	const total = $derived(reader.shown.reduce((sum, text) => sum + text.benefits.length, 0));
	const numbers = $derived([
		...new Set(reader.shown.filter((text) => text.benefits.length).map((text) => text.no))
	]);
</script>

{#snippet quote(text: string, at?: [number, number])}
	{#if at}
		<button class="qt" onclick={() => reader.showWords(...at)}>{text}</button>
	{:else}
		<b class="qt">{text}</b>
	{/if}
{/snippet}

<aside id="study" aria-label="الفوائد والمعاني">
	<div class="ttl">
		<div class="seg" role="group" aria-label="المحتوى">
			<button aria-pressed={ui.tab === 'benefits'} onclick={() => (ui.tab = 'benefits')}
				>الفوائد ({ar(total)})</button
			>
			<button aria-pressed={ui.tab === 'meanings'} onclick={() => (ui.tab = 'meanings')}
				>المعاني{reader.paged ? ` (${ar(reader.meanings.length)})` : ''}</button
			>
		</div>
		<CloseButton onclick={() => ui.toggle('study', false)} />
	</div>
	<div id="cards">
		{#if ui.tab === 'benefits'}
			{#each numbers as no (no)}
				<h3>فوائد الحديث {ar(no)}</h3>
				{#each reader.shown.filter((text) => text.no === no) as text (text.id)}
					{#each text.benefits as benefit, i (i)}
						<div class="it" data-h={text.id}>
							{#if benefit.quote}{@render quote(benefit.quote, benefit.at)}{/if}
							<p>{benefit.text}</p>
						</div>
					{/each}
				{/each}
			{:else}
				<p class="no2">لا توجد فوائد هنا.</p>
			{/each}
		{:else}
			{#each reader.meanings as meaning (meaning)}
				<div class="it">
					{@render quote(reader.index!.phrase(meaning.from, meaning.to), [meaning.from, meaning.to])}
					<p>{meaning.text}</p>
				</div>
			{:else}
				<p class="no2">
					{reader.paged ? 'لا توجد كلمات مشروحة هنا.' : 'المعاني لهذا المجلد قيد الإعداد.'}
				</p>
			{/each}
		{/if}
	</div>
</aside>
