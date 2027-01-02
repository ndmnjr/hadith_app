<script lang="ts">
	import { count, NARRATIONS } from '#lib/arabic.ts';
	import OpeningLine from '#lib/tools/OpeningLine.svelte';
	import { pageSize } from '#lib/tools/page-size.svelte.ts';
	import Pager from '#lib/tools/Pager.svelte';
	import { indexTool as tool } from '#lib/tools/state.svelte.ts';
	import ToolPage from '#lib/tools/ToolPage.svelte';

	const note = $derived.by(() => {
		if (!tool.results) return '';
		const { total, parts } = tool.results;
		return [
			total > parts && count(total - parts),
			parts && count(parts, NARRATIONS)
		]
			.filter(Boolean)
			.join(' و');
	});

	const withParts = $derived(tool.parts ? '' : 'no');
	$effect(() => tool.load(tool.url('index', { page: tool.page, size: pageSize.asked, parts: withParts })));
</script>

<ToolPage
	title="فهرس الأطراف"
	intro="أول كل حديث وموضعه، وبعده رواياته، ومعها أحاديث الحواشي."
	{tool}
	{note}
	exportUrl={tool.results?.total ? tool.url('export', { kind: 'index', parts: withParts }) : undefined}
>
	{#snippet ask()}
		<label class="sw"
			>إظهار أجزاء الروايات<input
				type="checkbox"
				role="switch"
				checked={tool.parts}
				onchange={({ currentTarget }) => tool.showParts(currentTarget.checked)}
			/></label
		>
	{/snippet}

	{#if tool.results}
		{#each tool.results.rows as hit (hit.id)}
			<OpeningLine {hit} />
		{:else}
			<p class="no2">لا توجد أحاديث في هذا النطاق.</p>
		{/each}
		<Pager
			page={tool.page}
			total={tool.results.total}
			onpage={(number) => (tool.page = number)}
		/>
	{/if}
</ToolPage>
