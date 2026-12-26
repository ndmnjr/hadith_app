<script lang="ts">
	import { count } from '#lib/arabic.ts';
	import OpeningLine from '#lib/tools/OpeningLine.svelte';
	import Pager from '#lib/tools/Pager.svelte';
	import { indexTool as tool } from '#lib/tools/state.svelte.ts';
	import ToolPage from '#lib/tools/ToolPage.svelte';

	$effect(() => tool.load(tool.url('index', { page: tool.page })));
</script>

<ToolPage
	title="فهرس الأطراف"
	intro="أول كل حديث وموضعه، ومعها أحاديث الحواشي."
	{tool}
	note={tool.results ? count(tool.results.total) : ''}
	exportUrl={tool.results?.total ? tool.url('export', { kind: 'index' }) : undefined}
>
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
