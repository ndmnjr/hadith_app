<script lang="ts">
	import { navigating } from '$app/state';
	import { exportExcel, exportPdf, exportWord } from '#lib/export.ts';
	import type { Column, ResultRow } from '#lib/types.ts';

	interface Props {
		rows: ResultRow[];
		columns: Column[];
		status?: string;
		error?: string | null;
	}

	let { rows, columns, status = '', error = null }: Props = $props();

	// A message of this bar stays until the page shows something else.
	let ownError = $derived.by<string | null>(() => {
		void rows;
		return null;
	});

	async function run(action: typeof exportWord | typeof exportExcel) {
		if (!rows.length) {
			ownError = 'لا توجد بيانات للتصدير.';
			return;
		}
		try {
			await action(rows, columns);
		} catch (cause) {
			console.error(cause);
			ownError = 'تعذّر التصدير. حاول مرة أخرى.';
		}
	}

	const shownError = $derived(ownError ?? error);
</script>

<div class="export-bar">
	<button class="btn btn-outline-primary" type="button" onclick={() => run(exportExcel)}
		>تصدير Excel</button
	>
	<button class="btn btn-outline-primary" type="button" onclick={() => run(exportWord)}
		>تصدير Word</button
	>
	<button class="btn btn-outline-primary" type="button" onclick={() => run(exportPdf)}
		>تصدير PDF</button
	>
</div>
<div class={['status', { error: shownError && !navigating.to }]} role="status">
	{navigating.to ? 'جاري التحميل...' : (shownError ?? status)}
</div>
