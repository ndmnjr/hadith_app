<script lang="ts">
	import { COLUMN_LABELS, TYPE_LABELS } from '#lib/labels.ts';
	import { toArabicDigits } from '#lib/text.ts';
	import type { Column, ResultRow } from '#lib/types.ts';
	import ExportBar from './ExportBar.svelte';
	import HadithModal from './HadithModal.svelte';

	interface Props {
		/** null until something is searched for */
		rows: ResultRow[] | null;
		columns: Column[];
		error?: string | null;
	}

	let { rows, columns, error = null }: Props = $props();

	const CONTEXT: Column[] = ['volume_name', 'book_name', 'chapter_name'];
	const MAX_TEXT = 240;

	const shown = $derived(
		(rows ?? []).map((row) =>
			row.hadith_type === 'h_main' || row.hadith_type === 'h_part'
				? { ...row, hadith_number: `${row.hadith_number ?? ''} (حاشية)` }
				: row
		)
	);
	let openId = $state<number | null>(null);

	function cellText(column: Column, value: string): string {
		if (column === 'hadith_number') return toArabicDigits(value);
		if (column === 'hadith_text' && value.length > MAX_TEXT) return `${value.slice(0, MAX_TEXT)}...`;
		return value;
	}
</script>

<ExportBar
	rows={shown}
	{columns}
	{error}
	status={rows ? `عدد النتائج المعروضة: ${rows.length}` : ''}
/>
<section>
	{#if rows && !rows.length}
		<div class="panel text-center text-muted">لا توجد نتائج.</div>
	{:else if rows}
		<div class="table-responsive">
			<table class="table results-table align-middle">
				<thead>
					<tr>
						{#each columns as column (column)}
							<th class={{ 'context-column': CONTEXT.includes(column) }}>{COLUMN_LABELS[column]}</th>
						{/each}
						<th class="mobile-only">المجلد / الكتاب / الباب</th>
						<th>الإجراء</th>
					</tr>
				</thead>
				<tbody>
					{#each shown as row, i (i)}
						<tr>
							{#each columns as column (column)}
								{const value = $derived(row[column])}
								<td
									class={{ 'context-column': CONTEXT.includes(column) }}
									data-label={COLUMN_LABELS[column]}
								>
									{#if value == null || value === ''}
										<span class="text-muted">-</span>
									{:else if column === 'hadith_type'}
										<span class="badge badge-type">{(row.hadith_type && TYPE_LABELS[row.hadith_type]) || value}</span>
									{:else if column === 'hadith_beginning'}
										<a
											href="/hadith?id={row.hadith_id}"
											onclick={(event) => {
												if (event.ctrlKey || event.metaKey || event.shiftKey) return;
												event.preventDefault();
												openId = row.hadith_id;
											}}>{value}</a
										>
									{:else}
										{cellText(column, String(value))}
									{/if}
								</td>
							{/each}
							<td class="mobile-only" data-label="المجلد / الكتاب / الباب"
								>{CONTEXT.map((column) => row[column] || '-').join(' / ')}</td
							>
							<td data-label="الإجراء">
								<button
									type="button"
									class="btn btn-sm btn-outline-primary"
									onclick={() => (openId = row.hadith_id)}>استعرض كاملا</button
								>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</section>

{#if openId !== null}
	<HadithModal id={openId} onclose={() => (openId = null)} />
{/if}
