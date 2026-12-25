<script lang="ts">
	import FilterForm from '#lib/components/FilterForm.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Results from '#lib/components/Results.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main class="page-wrap">
	<PageHeader
		badge="فهرس علمي"
		title="فهرس أطراف الحديث"
		subtitle="أول خمس عشرة كلمة من كل نص مع موضعه."
	/>
	<FilterForm
		tree={data.tree}
		filters={data.filters}
		columns={['col-md-4', 'col-md-4', 'col-md-4']}
		submitLabel="عرض الفهرس"
	/>
	<Results
		rows={data.rows}
		error={data.error}
		columns={['hadith_number', 'hadith_beginning', 'volume_name', 'book_name', 'chapter_name']}
	/>
</main>
