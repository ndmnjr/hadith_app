<script lang="ts">
	import FilterForm from '#lib/components/FilterForm.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Results from '#lib/components/Results.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let count = $derived(data.count);
</script>

<main class="page-wrap">
	<PageHeader
		badge="المرويات"
		title="مسند الرواة"
		subtitle="إظهار الرواة الذين لهم عدد محدد من المرويات ضمن نطاق معين."
	/>
	<FilterForm
		tree={data.tree}
		filters={data.filters}
		columns={['col-md-3', 'col-md-3', 'col-md-3']}
		submitLabel="بحث"
		onclear={() => (count = 1)}
	>
		{#snippet before()}
			<div class="col-md-3">
				<label class="form-label" for="musnad-count">عدد المرويات</label>
				<input
					class="form-control"
					id="musnad-count"
					name="count"
					type="number"
					min="1"
					bind:value={count}
				/>
			</div>
		{/snippet}
	</FilterForm>
	<Results
		rows={data.rows}
		error={data.error}
		columns={[
			'rawi_name',
			'narration_count',
			'hadith_number',
			'hadith_text',
			'volume_name',
			'book_name',
			'chapter_name'
		]}
	/>
</main>
