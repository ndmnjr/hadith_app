<script lang="ts">
	import { tick } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { renderPage, renderTexts } from '#lib/browse/pages.ts';
	import ExportBar from '#lib/components/ExportBar.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { toArabicDigits } from '#lib/text.ts';
	import type { VolumeBook, VolumeChapter } from '#lib/types.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const FLASH_MS = 1200;

	/** Font size in pixels. Until it is chosen, the size in app.css is used. */
	let readingSize = $state<number>();
	let fullTakhreej = $state(false);
	let treeOpen = $state(false);
	let openBooks = $state<Record<number, boolean>>({});
	let activeChapter = $state<number | null>(null);
	let viewbar = $state<HTMLElement>();
	/** Kept when a volume without page numbers is opened in between. */
	let preferredMode = $state<'pages' | 'book' | null>(null);

	const reading = $derived(data.reading);
	const index = $derived(reading?.index);
	const hasPages = $derived(index?.firstPage != null);
	const book = $derived(reading ? index?.books[reading.bookIndex] : undefined);

	// Moves as soon as next or previous is pressed, so that pressing quickly skips ahead.
	let position = $derived(reading ? (reading.page ?? reading.bookIndex) : 0);
	const first = $derived(reading?.mode === 'pages' ? (index?.firstPage ?? 0) : 0);
	const last = $derived(
		reading?.mode === 'pages' ? (index?.lastPage ?? 0) : (index?.books.length ?? 1) - 1
	);

	const html = $derived.by(() => {
		if (!reading) return '';
		return reading.page !== null
			? renderPage(reading.rows, reading.index, reading.page, fullTakhreej)
			: renderTexts(reading.rows, reading.index, { fullTakhreej, markPages: false });
	});

	const status = $derived.by(() => {
		if (!reading) return '';
		const count = toArabicDigits(reading.rows.length);
		return reading.page !== null
			? `صفحة ${toArabicDigits(reading.page)} — عدد النصوص: ${count}`
			: `عدد النصوص المعروضة: ${count}`;
	});

	const pageUrl = (page: number) => `/browse?volume=${index?.id}&page=${page}`;
	const bookUrl = (book?: VolumeBook) =>
		`/browse?volume=${index?.id}&view=book${book ? `&book=${book.id}` : ''}`;

	const tocUrl = (book: VolumeBook, chapter?: VolumeChapter) => {
		const page = (chapter ?? book).page;
		const url = reading?.mode === 'pages' && page !== null ? pageUrl(page) : bookUrl(book);
		return `${url}#${chapter ? `browse-c-${chapter.id}` : `browse-b-${book.id}`}`;
	};

	const open = (url: string, replace = false) => goto(url, { reset: false, replace });

	function openVolume(event: Event & { currentTarget: HTMLSelectElement }) {
		const id = event.currentTarget.value;
		const mode = preferredMode ?? (hasPages ? reading?.mode : 'pages');
		open(`/browse?volume=${id}${mode === 'book' ? '&view=book' : ''}`);
	}

	/** Shows the same place in the other view. */
	function setMode(mode: 'pages' | 'book') {
		preferredMode = mode;
		if (mode === 'book') open(bookUrl(book));
		else open(pageUrl(book?.page ?? index?.firstPage ?? 1));
	}

	function goToPosition(wanted: number) {
		if (!reading || wanted < first || wanted > last) return;
		position = wanted;
		open(reading.mode === 'pages' ? pageUrl(wanted) : bookUrl(index?.books[wanted]), true);
	}

	function onPageInput(event: Event & { currentTarget: HTMLInputElement }) {
		const wanted = Number(event.currentTarget.value);
		if (Number.isInteger(wanted) && wanted >= first && wanted <= last) goToPosition(wanted);
		else event.currentTarget.value = String(position);
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.target instanceof Element && event.target.closest('input, select, textarea')) return;
		// The text runs from right to left, so the left arrow goes forward.
		if (event.key === 'ArrowLeft') goToPosition(position + 1);
		if (event.key === 'ArrowRight') goToPosition(position - 1);
	}

	afterNavigate(async ({ from, to, type }) => {
		if (!to || !reading) return;
		const anchor = to.url.hash.slice(1);
		const chapterId = Number(/^browse-c-(\d+)$/.exec(anchor)?.[1]) || null;
		activeChapter = chapterId;
		if (chapterId && book) openBooks[book.id] = true;
		// Going back returns to where the reader was on the page.
		if (type === 'popstate') return;

		await tick();
		const target = anchor ? document.getElementById(anchor) : null;
		if (target) {
			target.scrollIntoView({ block: 'start' });
			target.classList.add('is-flash');
			setTimeout(() => target.classList.remove('is-flash'), FLASH_MS);
		} else if (from?.url.pathname === to.url.pathname) {
			viewbar?.scrollIntoView({ block: 'start' });
		}
	});

	$effect(() => {
		document.body.classList.toggle('tree-panel-open', treeOpen);
		return () => document.body.classList.remove('tree-panel-open');
	});
</script>

<svelte:window {onkeydown} />

<main class="page-wrap" style:--reading-size={readingSize && `${readingSize}px`}>
	<PageHeader
		title="عرض المجلدات والأحاديث"
		subtitle="تصفح شجري ثم عرض النصوص حسب ترتيبها."
	/>
	<section class="panel filters-panel mb-3">
		<div class="toolbar">
			<div>
				<label class="form-label" for="browse-volume">المجلد</label><select
					class="form-select"
					id="browse-volume"
					value={index?.id ?? ''}
					onchange={openVolume}
				>
					<option value="" disabled>اختر المجلد</option>
					{#each data.volumes as volume (volume.id)}
						<option value={volume.id}>{volume.name}</option>
					{/each}
				</select>
			</div>
			<div>
				<label class="form-label" for="reading-size">حجم النص</label><input
					class="form-range"
					id="reading-size"
					type="range"
					min="18"
					max="34"
					value={readingSize ?? 22}
					oninput={(event) => (readingSize = event.currentTarget.valueAsNumber)}
				/>
			</div>
			<div class="form-check mb-2">
				<input
					class="form-check-input"
					type="checkbox"
					id="full-takhreej"
					bind:checked={fullTakhreej}
				/><label class="form-check-label" for="full-takhreej">إظهار التخريج الكامل</label>
			</div>
		</div>
	</section>
	<button
		class="tree-toggle"
		type="button"
		aria-expanded={treeOpen}
		aria-controls="browse-tree"
		aria-label="عرض الكتب والأبواب"
		title="عرض الكتب والأبواب"
		onclick={() => (treeOpen = !treeOpen)}
	>
		<svg aria-hidden="true" viewBox="0 0 24 24" focusable="false"
			><path d="M4 6h16M4 12h16M4 18h16" /></svg
		>
	</button>
	<div class="tree-layout">
		<aside class={['panel tree-list', { 'is-open': treeOpen }]} id="browse-tree">
			<button
				class="tree-close"
				type="button"
				aria-label="إغلاق قائمة الكتب والأبواب"
				onclick={() => (treeOpen = false)}>إغلاق</button
			>
			<div>
				{#if !index}
					<div class="text-muted">اختر مجلداً لعرض الكتب والأبواب.</div>
				{:else}
					{#each index.books as item (item.id)}
						<details class="tree-group" bind:open={openBooks[item.id]}>
							<summary
								class={['tree-item tree-book', { active: item === book }]}
								onclick={() => open(tocUrl(item))}>{item.name}</summary
							>
							{#each item.chapters as chapter (chapter.id)}
								<a
									class={['tree-item tree-chapter', { active: chapter.id === activeChapter }]}
									href={tocUrl(item, chapter)}
									data-sveltekit-reset="false"
									onclick={() => (treeOpen = false)}
								>
									<span>{chapter.name}</span>
									{#if chapter.page !== null}
										<small class="tree-page">{toArabicDigits(chapter.page)}</small>
									{/if}
								</a>
							{/each}
						</details>
					{:else}
						<div class="text-muted">لا توجد كتب في هذا المجلد.</div>
					{/each}
				{/if}
			</div>
		</aside>
		<section>
			{#if reading && index}
				<div class="browse-viewbar" bind:this={viewbar}>
					<div
						class="btn-group"
						role="group"
						aria-label="طريقة العرض"
						title={hasPages ? undefined : 'لا تتوفر أرقام الصفحات لهذا المجلد'}
					>
						<input
							type="radio"
							class="btn-check"
							name="browse-mode"
							id="browse-mode-pages"
							checked={reading.mode === 'pages'}
							disabled={!hasPages}
							onchange={() => setMode('pages')}
						/>
						<label class="btn btn-outline-primary btn-sm" for="browse-mode-pages"
							>حسب صفحات الكتاب</label
						>
						<input
							type="radio"
							class="btn-check"
							name="browse-mode"
							id="browse-mode-book"
							checked={reading.mode === 'book'}
							onchange={() => setMode('book')}
						/>
						<label class="btn btn-outline-primary btn-sm" for="browse-mode-book">عرض متصل</label>
					</div>
					<div class="browse-pager">
						<button
							class="btn btn-outline-secondary btn-sm"
							type="button"
							disabled={position <= first}
							onclick={() => goToPosition(position - 1)}>→ السابق</button
						>
						{#if reading.mode === 'pages'}
							<span class="browse-page-box"
								>صفحة <input
									class="form-control form-control-sm"
									type="number"
									min={first}
									max={last}
									aria-label="رقم الصفحة"
									value={position}
									onchange={onPageInput}
								/>
								من <span>{toArabicDigits(last)}</span></span
							>
						{/if}
						<span class="browse-where">{reading.mode === 'book' ? (book?.name ?? '') : ''}</span>
						<button
							class="btn btn-outline-secondary btn-sm"
							type="button"
							disabled={position >= last}
							onclick={() => goToPosition(position + 1)}>التالي ←</button
						>
					</div>
				</div>
			{/if}
			<ExportBar
				rows={reading?.rows ?? []}
				columns={[
					'hadith_id',
					'hadith_number',
					'hadith_type',
					'volume_name',
					'book_name',
					'chapter_name',
					'hadith_text',
					'narrators',
					'takhreej'
				]}
				{status}
			/>
			<div class="mt-2">
				{#if reading && html}
					<article class="browse-reading-panel">
						{@html html}
						{#if reading.page !== null}
							<div class="browse-page-foot">{toArabicDigits(reading.page)}</div>
						{/if}
					</article>
				{:else if reading?.mode === 'pages'}
					<div class="panel text-center text-muted">لا يوجد نص في هذه الصفحة.</div>
				{:else if book}
					<article class="browse-reading-panel">
						<h2 class="browse-reading-book" id="browse-b-{book.id}">{book.name}</h2>
						<p class="text-center text-muted">لا توجد أحاديث في هذا الكتاب.</p>
					</article>
				{:else if reading}
					<div class="panel text-center text-muted">لا توجد أحاديث للعرض.</div>
				{/if}
			</div>
		</section>
	</div>
</main>
