<script lang="ts">
	import FilterForm from '#lib/components/FilterForm.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Results from '#lib/components/Results.svelte';
	import type { Rawi } from '#lib/types.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const TYPING_PAUSE = 250;

	let rawis = $derived(data.rawis);
	let query = $state('');
	let suggestions = $state.raw<Rawi[]>([]);
	let message = $state<string | null>(null);
	let timer: ReturnType<typeof setTimeout>;

	async function search(text: string): Promise<Rawi[]> {
		const response = await fetch(`/api/rawis?q=${encodeURIComponent(text)}`);
		if (!response.ok) throw new Error(`rawis: ${response.status}`);
		return response.json();
	}

	function suggest() {
		clearTimeout(timer);
		timer = setTimeout(async () => {
			const text = query;
			const found = await search(text).catch(() => []);
			if (text === query) suggestions = found;
		}, TYPING_PAUSE);
	}

	async function add() {
		try {
			const [found] = await search(query);
			message = found ? null : 'لم نجد راويًا بهذا الاسم.';
			if (!found) return;
			if (!rawis.some((rawi) => rawi.rawi_id === found.rawi_id)) rawis = [...rawis, found];
			query = '';
		} catch {
			message = 'تعذّر البحث عن الراوي. حاول مرة أخرى.';
		}
	}
</script>

<main class="page-wrap">
	<PageHeader
		badge="السند والمعرفة"
		title="البحث في الرواة"
		subtitle="ابحث باسم الراوي أو أحد أسمائه الأخرى، ثم اعرض مروياته."
	/>
	<FilterForm
		tree={data.tree}
		filters={data.filters}
		columns={['col-lg-2', 'col-lg-3', 'col-lg-3']}
		submitLabel="عرض المرويات"
		onclear={() => {
			rawis = [];
			query = '';
			message = null;
		}}
	>
		{#snippet before()}
			<div class="col-lg-4">
				<label class="form-label" for="rawi-query">اسم الراوي</label>
				<div class="input-group">
					<input
						class="form-control"
						id="rawi-query"
						list="rawi-suggestions"
						placeholder="مثال: ابن عمر"
						bind:value={query}
						oninput={suggest}
					/>
					<button class="btn btn-outline-primary" type="button" onclick={add}>إضافة</button>
				</div>
				<datalist id="rawi-suggestions">
					{#each suggestions as rawi, i (i)}
						<option value={rawi.rawi_name}>{rawi.matched_alias || rawi.rawi_name}</option>
					{/each}
				</datalist>
				<div class="mt-2">
					{#each rawis as rawi (rawi.rawi_id)}
						<input type="hidden" name="rawi" value={rawi.rawi_id} />
						<span class="rawi-chip"
							>{rawi.rawi_name}
							<button
								type="button"
								aria-label="حذف {rawi.rawi_name}"
								onclick={() => (rawis = rawis.filter((other) => other !== rawi))}>×</button
							>
						</span>
					{/each}
					{#if message}<div class="text-danger" role="status">{message}</div>{/if}
				</div>
			</div>
		{/snippet}
	</FilterForm>
	<Results
		rows={data.rows}
		error={data.error}
		columns={[
			'rawi_name',
			'hadith_number',
			'hadith_text',
			'volume_name',
			'book_name',
			'chapter_name'
		]}
	/>
</main>
