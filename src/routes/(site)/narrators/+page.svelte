<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { bareText, count, NARRATORS } from '#lib/arabic.ts';
	import HitCard from '#lib/tools/HitCard.svelte';
	import NarratorSearch from '#lib/tools/NarratorSearch.svelte';
	import { pageSize } from '#lib/tools/page-size.svelte.ts';
	import Pager from '#lib/tools/Pager.svelte';
	import { narratorsTool as tool } from '#lib/tools/state.svelte.ts';
	import ToolPage from '#lib/tools/ToolPage.svelte';
	import type { NarratorName, NarratorResults } from '#lib/types.ts';

	const ORDERS = [
		['count', 'الأكثر حديثًا'],
		['name', 'ترتيب أبجدي']
	] as const;
	const LONG_BIO = 420;

	/** The chosen narrators are in the address: ?id=3&id=7 */
	const ids = $derived(page.url.searchParams.getAll('id').map(Number).filter(Boolean));
	const address = (chosen: number[]) =>
		chosen.length ? `/narrators?${chosen.map((id) => `id=${id}`).join('&')}` : '/narrators';

	$effect(() =>
		tool.load(
			tool.url('narrators', {
				id: ids,
				at: ids.map((id) => tool.pages[id] ?? 1),
				size: ids.length ? pageSize.asked : ''
			})
		)
	);

	// The results of the page before stay until the new ones arrive, and the two kinds differ.
	const isChosen = (row?: NarratorName | NarratorResults) => !!row && 'rows' in row;
	const chosen = $derived(
		ids.length && isChosen(tool.results?.[0]) ? (tool.results as NarratorResults[]) : null
	);
	const names = $derived(
		!ids.length && tool.results && !isChosen(tool.results[0])
			? (tool.results as NarratorName[])
			: null
	);
	const sorted = $derived(
		names && tool.order === 'name'
			? names
					.map((row) => ({ ...row, bare: bareText(row.name) }))
					.sort((a, b) => a.bare.localeCompare(b.bare, 'ar'))
			: names
	);
	const total = $derived(chosen?.reduce((sum, narrator) => sum + narrator.total, 0) ?? 0);
	const exportTitle = $derived.by(() => {
		if (!chosen) return undefined;
		const named = chosen.map(({ name }) => name).join('، ');
		return `${chosen.length > 1 ? 'أحاديث الرواة' : 'أحاديث الراوي'} «${named}»`;
	});
	const shorten = (bio: string) => `${bio.slice(0, bio.lastIndexOf(' ', 380))}…`;
</script>

<ToolPage
	title="البحث في الرواة"
	intro="اختر راويًا أو أكثر لترى الترجمة والأحاديث."
	{tool}
	{exportTitle}
	note={chosen ? count(total) : names ? `${count(names.length, NARRATORS)} في هذا النطاق` : ''}
	exportUrl={total ? tool.url('export', { kind: 'narrators', id: ids }) : undefined}
>
	{#snippet ask()}
		<NarratorSearch onchoose={(id) => goto(address([...new Set([...ids, id])]))} />
	{/snippet}

	{#if chosen}
		<p class="tries on">
			{#each chosen as { id, name } (id)}
				<button onclick={() => goto(address(ids.filter((other) => other !== id)))}
					>{name}<span aria-hidden="true">×</span></button
				>
			{/each}
			<a href="/narrators">كل الرواة</a>
		</p>
		{#each chosen as { id, name, aliases, bio, death, musnad, source, total: number, rows } (id)}
			<section class="rw">
				<h2>{name}</h2>
				{#if aliases.length}<p class="cap">يرد أيضًا باسم: {aliases.join('، ')}</p>{/if}
				{#if bio}
					{const long = $derived(bio.length > LONG_BIO)}
					<p class="bio">{long && !tool.wholeBio ? shorten(bio) : bio}</p>
					{#if long}
						<button class="lnk" onclick={() => (tool.wholeBio = !tool.wholeBio)}
							>{tool.wholeBio ? 'اختصر الترجمة' : 'اقرأ الترجمة كاملة'}</button
						>
					{/if}
					{#if death}<dl><dt>الوفاة</dt><dd>{death}</dd></dl>{/if}
					{#if musnad}<dl><dt>المسند</dt><dd>{musnad}</dd></dl>{/if}
					{#if source}<p class="cap">المصدر: {source}</p>{/if}
				{:else}
					<p class="cap">ترجمة هذا الراوي قيد الإعداد.</p>
				{/if}
				<h3 id="hadiths-{id}" tabindex="-1" data-rw>{count(number)} في هذا النطاق</h3>
				{#each rows as hit (hit.id)}<HitCard {hit} />{/each}
				<Pager
					page={tool.pages[id] ?? 1}
					total={number}
					top="#hadiths-{id}"
					onpage={(to) => (tool.pages[id] = to)}
				/>
			</section>
		{/each}
	{:else if sorted}
		<div class="seg rs2" role="group" aria-label="الترتيب">
			{#each ORDERS as [order, name] (order)}
				<button aria-pressed={order === tool.order} onclick={() => (tool.order = order)}
					>{name}</button
				>
			{/each}
		</div>
		<div class="names">
			{#each sorted as { id, name, count: number } (id)}
				<a href="/narrators?id={id}"><b>{name}</b><span>{count(number)}</span></a>
			{/each}
		</div>
	{/if}
</ToolPage>
