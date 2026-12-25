<script lang="ts">
	import FilterForm from '#lib/components/FilterForm.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Results from '#lib/components/Results.svelte';
	import { TYPE_LABELS } from '#lib/labels.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let query = $derived(data.query);
	let types = $derived(data.types);
</script>

<main class="page-wrap">
	<PageHeader
		badge="البحث العلمي"
		title="البحث في الأحاديث"
		subtitle="بحث نصي مع فلاتر المجلد والكتاب والباب ونوع النص."
	/>
	<FilterForm
		tree={data.tree}
		filters={data.filters}
		columns={['col-lg-2', 'col-lg-2', 'col-lg-2']}
		submitLabel="بحث"
		onclear={() => {
			query = '';
			types = [];
		}}
	>
		{#snippet before()}
			<div class="col-lg-4">
				<label class="form-label" for="search-query">عبارة البحث</label>
				<input
					class="form-control"
					id="search-query"
					name="q"
					placeholder="اكتب كلمة أو جملة"
					bind:value={query}
				/>
			</div>
		{/snippet}
		{#snippet after()}
			<div class="col-lg-2">
				<label class="form-label" for="search-type">النوع</label>
				<select class="form-select" id="search-type" name="type" multiple size="4" bind:value={types}>
					{#each Object.entries(TYPE_LABELS) as [type, label] (type)}
						<option value={type}>{label}</option>
					{/each}
				</select>
			</div>
		{/snippet}
	</FilterForm>
	<Results
		rows={data.rows}
		error={data.error}
		columns={[
			'hadith_number',
			'hadith_type',
			'hadith_text',
			'narrators',
			'volume_name',
			'book_name',
			'chapter_name'
		]}
	/>
</main>
