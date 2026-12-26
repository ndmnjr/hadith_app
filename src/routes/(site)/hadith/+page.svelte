<script lang="ts">
	import ExportBar from '#lib/components/ExportBar.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { TYPE_LABELS } from '#lib/labels.ts';
	import { escapeHtml, toArabicDigits } from '#lib/text.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let copied = $state(false);

	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
		copied = true;
	}
</script>

<main class="page-wrap">
	<PageHeader title="عرض الحديث" subtitle="النص الكامل مع التخريج والسياق." />
	<ExportBar
		rows={data.rows ?? []}
		columns={[
			'hadith_number',
			'volume_name',
			'book_name',
			'chapter_name',
			'hadith_text',
			'narrators',
			'takhreej'
		]}
		error={data.error}
		status={copied ? 'تم النسخ.' : ''}
	/>
	<section>
		{#if data.id === null}
			<div class="panel text-danger">لم يتم تحديد الحديث.</div>
		{:else if data.rows && !data.rows.length}
			<div class="panel text-center text-muted">لا توجد أحاديث للعرض.</div>
		{:else}
			{#each data.rows ?? [] as row (row.hadith_id)}
				{const takhreej = $derived(row.takhreej_full || row.takhreej)}
				<article class="hadith-card type-{row.hadith_type ?? 'main'}">
					<div class="hadith-meta">
						<span class="badge badge-type"
							>{(row.hadith_type && TYPE_LABELS[row.hadith_type]) ?? row.hadith_type ?? ''}</span
						>
						<span>رقم: {toArabicDigits(row.hadith_number || '-')}</span>
						<span>{row.volume_name}</span>
						<span>{row.book_name}</span>
						<span>{row.chapter_name}</span>
						{#if row.page_number}<span>ص {row.page_number}</span>{/if}
					</div>
					<div class="hadith-text">{@html row.text_html || escapeHtml(row.hadith_text)}</div>
					{#if takhreej}<div class="takhreej">{takhreej}</div>{/if}
					<div class="mt-3 no-print">
						<a class="btn btn-sm btn-outline-primary" href="/hadith?id={row.hadith_id}">عرض الحديث</a>
						<button
							class="btn btn-sm btn-outline-secondary"
							type="button"
							onclick={() => copy(row.hadith_text ?? '')}>نسخ</button
						>
					</div>
				</article>
			{/each}
		{/if}
	</section>
</main>
