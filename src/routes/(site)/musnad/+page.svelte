<script lang="ts">
	import { ar, count, NARRATORS } from '#lib/arabic.ts';
	import { musnadPageSize } from '#lib/page-sizes.ts';
	import OpeningLine from '#lib/tools/OpeningLine.svelte';
	import { pageSize } from '#lib/tools/page-size.svelte.ts';
	import Pager from '#lib/tools/Pager.svelte';
	import { musnadTool as tool } from '#lib/tools/state.svelte.ts';
	import ToolPage from '#lib/tools/ToolPage.svelte';

	$effect(() =>
		tool.load(
			tool.url('musnad', { hadiths: tool.hadiths, page: tool.page, size: pageSize.asked })
		)
	);
	const results = $derived(tool.results);
	const most = $derived(Math.max(...(results?.bars.map((bar) => bar.narrators) ?? [])));
</script>

<ToolPage
	title="مسند الرواة"
	intro="اختر عدد الأحاديث لترى من روى هذا العدد في النطاق الذي حددته."
	{tool}
	note={results?.total
		? `${count(results.total, NARRATORS)}، لكل منهم ${count(results.hadiths)}`
		: ''}
	exportUrl={results?.total
		? tool.url('export', { kind: 'musnad', hadiths: results.hadiths })
		: undefined}
>
	{#if results?.total}
		<div class="bars" role="group" aria-label="عدد الأحاديث">
			{#each results.bars as { hadiths, narrators } (hadiths)}
				<button
					aria-pressed={hadiths === results.hadiths}
					aria-label="{count(hadiths)}: {ar(narrators)} من الرواة"
					onclick={() => {
						tool.hadiths = hadiths;
						tool.page = 1;
					}}
					><i style="height: {Math.max(4, (narrators / most) * 100)}%"></i><span>{ar(hadiths)}</span
					></button
				>
			{/each}
		</div>
		<p class="cap">تحت كل عمود عدد الأحاديث، وارتفاعه عدد الرواة. اضغط عمودًا.</p>
		{#each results.narrators as { id, name, count: number, rows } (id)}
			<section class="rw s">
				<h2><a href="/narrators?id={id}">{name}</a></h2>
				{#each rows as hit (hit.id)}<OpeningLine {hit} />{/each}
				{#if number > rows.length}
					<a class="lnk" href="/narrators?id={id}">بقية أحاديثه ({ar(number - rows.length)})</a>
				{/if}
			</section>
		{/each}
		<Pager
			page={tool.page}
			total={results.total}
			sizeOf={(size) => musnadPageSize(size, results.hadiths)}
			sizeLabel="الأحاديث في الصفحة"
			unit="الرواة "
			onpage={(number) => (tool.page = number)}
		/>
	{:else if results}
		<p class="no2">لا يوجد رواة في هذا النطاق.</p>
	{/if}
</ToolPage>
