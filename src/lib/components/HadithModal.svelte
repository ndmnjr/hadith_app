<script lang="ts">
	import { numberClass } from '#lib/browse/pages.ts';
	import { groupDetails } from '#lib/details.ts';
	import { toArabicDigits } from '#lib/text.ts';
	import type { HadithDetails } from '#lib/types.ts';

	let { id, onclose }: { id: number; onclose: () => void } = $props();

	// Notes are printed under the text from this volume on; before it they are part of the text.
	const FIRST_VOLUME_WITH_NOTES = 7;

	let fullTakhreej = $state(false);
	let copied = $state(false);
	let content: HTMLElement;

	const request = $derived(load(id));

	async function load(id: number): Promise<HadithDetails[]> {
		const response = await fetch(`/api/hadith/${id}`);
		if (!response.ok) throw new Error(`hadith ${id}: ${response.status}`);
		return response.json();
	}

	async function copy() {
		await navigator.clipboard.writeText(content.innerText);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && onclose()} />

<div class="hadith-detail-modal">
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
	<div class="hadith-detail-backdrop" onclick={onclose}></div>
	<div class="hadith-detail-panel-wrap">
		<div
			class="hadith-detail-panel"
			role="dialog"
			aria-modal="true"
			aria-labelledby="hadith-modal-title"
		>
			<div class="hadith-detail-panel-header">
				<div id="hadith-modal-title" class="hadith-detail-panel-title">
					{#await request then rows}{rows[0]?.volume_name ?? ''}{:catch}{/await}
				</div>
				<button type="button" class="hadith-detail-close-btn" aria-label="إغلاق" onclick={onclose}
					>&times;</button
				>
			</div>
			<div class="hadith-detail-content" bind:this={content}>
				{#await request}
					<div class="hadith-detail-empty">جاري التحميل...</div>
				{:then rows}
					{#if rows.length}
						{const { matn, notes } = $derived(groupDetails(rows, fullTakhreej))}
						{const showNotes = $derived(notes.length > 0 && rows[0].volume_id >= FIRST_VOLUME_WITH_NOTES)}
						<div class="hadith-detail-header">
							<div class="hadith-detail-volume">{rows[0].volume_name}</div>
							<div class="hadith-detail-book">{rows[0].book_name}</div>
							<div class="hadith-detail-chapter">{rows[0].chapter_name}</div>
						</div>
						<div class="hadith-detail-matn">
							{#each matn as block, i (i)}
								<div class="hadith-detail-text-block">
									{#if block.type === 'main'}
										<span class={numberClass(rows[0].volume_id)}
											>{toArabicDigits(block.number)} -</span
										>
									{:else if block.type === 'sub'}
										<span class="hadith-detail-bullet">●</span>
									{/if}
									<span class="hadith-detail-inline-p">{@html block.html}</span>
									{#if block.note}
										<sup class="hadith-detail-sup">({toArabicDigits(block.note)})</sup>
									{/if}
								</div>
							{/each}
						</div>
						<div
							class="hadith-detail-hashiah"
							style:border-top="1px solid {showNotes ? '#ccc' : 'transparent'}"
						>
							{#if showNotes}
								{#each notes as note (note.number)}
									<div class="hadith-detail-hashiah-row">
										<span class="hadith-detail-footnote-index">({toArabicDigits(note.number)})</span>
										<div class="hadith-detail-hashiah-body">
											{#each note.items as item, i (i)}
												<div class="hadith-detail-hashiah-item">
													{#if item.html}<span class="hadith-detail-inline-p">{@html item.html}</span
														>{/if}{#if item.takhreej}<span class="hadith-detail-takhreej"
															>{item.takhreej}</span
														>{/if}
												</div>
											{/each}
										</div>
									</div>
								{/each}
							{/if}
						</div>
					{:else}
						<div class="hadith-detail-empty">لا يوجد نص للحديث.</div>
					{/if}
				{:catch}
					<div class="hadith-detail-empty">تعذّر تحميل الحديث.</div>
				{/await}
			</div>
			<div class="hadith-detail-toolbar">
				<div class="hadith-detail-toolbar-left">
					<label class="hadith-detail-toggle">
						<input type="checkbox" class="hadith-detail-toggle-input" bind:checked={fullTakhreej} />
						<span>تخريج مطول</span>
					</label>
					<button
						type="button"
						class={['hadith-detail-copy-btn', { 'hadith-detail-copy-btn-success': copied }]}
						onclick={copy}>{copied ? 'تم النسخ ✔️' : 'نسخ النص'}</button
					>
				</div>
			</div>
		</div>
	</div>
</div>
