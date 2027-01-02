<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { openPlace } from '#lib/actions.ts';
	import { ar, bareText, count } from '#lib/arabic.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import HitCard from '#lib/tools/HitCard.svelte';
	import { pageSize } from '#lib/tools/page-size.svelte.ts';
	import Pager from '#lib/tools/Pager.svelte';
	import PlaceName from '#lib/tools/PlaceName.svelte';
	import { searchTool as tool } from '#lib/tools/state.svelte.ts';
	import ToolPage from '#lib/tools/ToolPage.svelte';
	import { contents } from '#lib/tree.svelte.ts';
	import type { ChapterHit, Hit, NarratorHit, SearchResults, SearchTab } from '#lib/types.ts';
	import { ui } from '#lib/ui.svelte.ts';

	const TABS: Record<SearchTab, string> = {
		all: 'الكل',
		texts: 'الأحاديث',
		chapters: 'الأبواب',
		narrators: 'الرواة',
		benefits: 'الفوائد'
	};
	const GROUPS = ['narrators', 'chapters', 'texts', 'benefits'] as const;
	const EXAMPLES = ['حلاوة الإيمان', 'عائشة', 'السواك', 'جبريل', 'صلاة الليل'];

	let input: HTMLInputElement;
	let typing: ReturnType<typeof setTimeout>;
	const enough = $derived(bareText(tool.query).length > 1);
	const query = $derived(tool.query.trim());
	const results = $derived(enough ? tool.results : null);
	const total = $derived(
		results ? Object.values(results.counts).reduce((sum, number) => sum + number, 0) : 0
	);

	afterNavigate(({ shallow }) => {
		if (shallow) return;
		const asked = new URL(location.href).searchParams.get('q');
		if (asked !== null && asked !== tool.query) tool.ask(asked);
		else if (asked === null && tool.query) remember();
		input.value = tool.query;
	});
	onMount(() => {
		if (ui.wide.current && !tool.query) input.focus({ preventScroll: true });
	});
	$effect(() => {
		if (enough) tool.load(tool.url('search', { q: query, tab: tool.tab, page: tool.page, size: pageSize.asked }));
	});

	/** The address opens the same search again */
	const remember = () =>
		goto(tool.query ? `/search?q=${encodeURIComponent(tool.query)}` : '/search', {
			shallow: true,
			replace: true
		});
	function search(text: string) {
		clearTimeout(typing);
		tool.ask(text);
		remember();
	}
	async function show(tab: SearchTab) {
		tool.show(tab);
		await tick();
		const { top } = document.querySelector('.bar2')!.getBoundingClientRect();
		if (top < 60) scrollTo(0, scrollY + top - 80);
	}
	function openChapter({ book, chapter }: ChapterHit) {
		reader.usual();
		void openPlace({ chapter: chapter ?? contents.books.get(book)!.chapters[0].id });
	}
	const pageOfPlace = ({ book, chapter }: ChapterHit) =>
		chapter ? contents.chapters.get(chapter)?.from : contents.books.get(book)?.from;
	const rowsOf = (found: SearchResults, tab: (typeof GROUPS)[number]) =>
		found[tab] as (Hit | ChapterHit | NarratorHit)[];
</script>

<ToolPage
	title="البحث"
	intro="في الأحاديث والأبواب والرواة والفوائد، بالتشكيل أو بدونه."
	{tool}
	exportTitle={`نتائج البحث عن «${query}»`}
	note={enough ? `نتائج «${query}»` : ''}
	exportUrl={results?.counts.texts && ['all', 'texts'].includes(tool.tab)
		? tool.url('export', { kind: 'search', q: query })
		: undefined}
>
	{#snippet ask()}
		<form
			class="ask"
			id="sf"
			onsubmit={(event) => {
				event.preventDefault();
				input.blur();
				if (input.value !== tool.query) search(input.value);
			}}
		>
			<label for="si">عبارة البحث</label>
			<div>
				<input
					id="si"
					type="search"
					placeholder="مثال: حلاوة الإيمان"
					autocomplete="off"
					bind:this={input}
					oninput={() => {
						clearTimeout(typing);
						typing = setTimeout(() => search(input.value), 200);
					}}
				/><button>ابحث</button>
			</div>
		</form>
	{/snippet}

	{#if !enough}
		<p class="no2">اكتب كلمة من حديث أو فائدة، أو اسم راوٍ أو باب.</p>
		<p class="tries">
			{#each EXAMPLES as example (example)}
				<button
					onclick={() => {
						input.value = example;
						search(example);
					}}>{example}</button
				>
			{/each}
		</p>
	{:else if results}
		<div class="stb" role="group" aria-label="نوع النتائج">
			{#each Object.entries(TABS) as [tab, name] (tab)}
				{const number = $derived(tab === 'all' ? total : results.counts[tab as (typeof GROUPS)[number]])}
				<button
					aria-pressed={tab === tool.tab}
					disabled={tab !== 'all' && !number}
					onclick={() => show(tab as SearchTab)}>{name} <span>{ar(number)}</span></button
				>
			{/each}
		</div>
		{#if tool.tab !== 'all' && results.counts[tool.tab]}
			{@render rows(results, tool.tab)}
			<Pager
				page={tool.page}
				total={results.counts[tool.tab]}
				onpage={(number) => (tool.page = number)}
			/>
		{:else if tool.tab === 'all' && total}
			{#each GROUPS.filter((group) => results.counts[group]) as group (group)}
				<section class="sg">
					<h2>{TABS[group]}</h2>
					{@render rows(results, group)}
					{#if results.counts[group] > rowsOf(results, group).length}
						<button class="lnk" onclick={() => show(group)}
							>اعرض كل {TABS[group]} ({ar(results.counts[group])})</button
						>
					{/if}
				</section>
			{/each}
		{:else}
			<p class="no2">لا توجد نتائج لهذه العبارة. جرّب كلمة واحدة منها، أو ألغِ التصفية.</p>
		{/if}
	{/if}
</ToolPage>

{#snippet rows(found: SearchResults, group: (typeof GROUPS)[number])}
	{#if group === 'texts'}
		{#each found.texts as hit (hit.id)}<HitCard {hit} />{/each}
	{:else if group === 'chapters'}
		{#each found.chapters as row (`${row.book}-${row.chapter}`)}
			<button class="ln sr" onclick={() => openChapter(row)}
				><span class="tx"
					>{#if row.heading}<b>{@html row.heading}</b> ← {/if}{@html row.html}</span
				><span class="pl"
					><PlaceName
						book={row.chapter && row.book}
						volume={contents.books.get(row.book)!.volume}
						page={pageOfPlace(row)}
					/></span
				></button
			>
		{/each}
	{:else if group === 'narrators'}
		{#each found.narrators as row (row.id)}
			<a class="ln sr" href="/narrators?id={row.id}"
				><span class="tx"
					><b>{@html row.html}</b>{#if row.aliases}{' '}<small>{@html row.aliases}</small>{/if}</span
				><span class="pl">{count(row.count)}</span></a
			>
		{/each}
	{:else}
		{#each found.benefits as row, i (i)}
			<button class="ln sr" onclick={() => (ui.full = { id: row.id, benefits: true })}
				><span class="tx">{@html row.html}</span><span class="pl"
					>الحديث {ar(row.no)}، <PlaceName {...row} /></span
				></button
			>
		{/each}
	{/if}
{/snippet}
