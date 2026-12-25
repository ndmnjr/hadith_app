<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Filters, FilterTree } from '#lib/types.ts';

	interface Props {
		tree: FilterTree;
		filters: Filters;
		/** Bootstrap column classes of the volume, book and chapter fields */
		columns: [string, string, string];
		submitLabel: string;
		onclear?: () => void;
		before?: Snippet;
		after?: Snippet;
	}

	let { tree, filters, columns, submitLabel, onclear, before, after }: Props = $props();

	// What is chosen in the form follows the address: a search, or going back to an older one.
	let volumes = $derived(filters.volumes);
	let books = $derived(filters.books);
	let chapters = $derived(filters.chapters);
	let volumeQuery = $state('');
	let bookQuery = $state('');
	let chapterQuery = $state('');

	const shownBooks = $derived(
		tree.books.filter((book) => !volumes.length || volumes.includes(book.volume_id))
	);
	const shownChapters = $derived.by(() => {
		const inBooks = new Set(shownBooks.map((book) => book.id));
		return tree.chapters.filter(
			(chapter) =>
				inBooks.has(chapter.book_id) && (!books.length || books.includes(chapter.book_id))
		);
	});

	/** Drops chosen books and chapters that are outside what is now chosen above them. */
	function prune() {
		books = books.filter((id) => shownBooks.some((book) => book.id === id));
		chapters = chapters.filter((id) => shownChapters.some((chapter) => chapter.id === id));
	}

	function isHidden(name: string, query: string): boolean {
		const wanted = query.trim().toLocaleLowerCase();
		return wanted !== '' && !name.toLocaleLowerCase().includes(wanted);
	}

	function clear() {
		volumes = [];
		books = [];
		chapters = [];
		volumeQuery = bookQuery = chapterQuery = '';
		onclear?.();
	}
</script>

<form class="panel filters-panel" data-sveltekit-reset="false">
	<div class="row g-3">
		{@render before?.()}
		<div class={columns[0]}>
			<label class="form-label" for="filter-volume">المجلد</label><input
				class="form-control filter-search"
				placeholder="بحث في المجلدات"
				aria-label="بحث في المجلدات"
				bind:value={volumeQuery}
			/><select
				class="form-select"
				id="filter-volume"
				name="volume"
				multiple
				size="4"
				bind:value={volumes}
				onchange={prune}
			>
				{#each tree.volumes as volume (volume.id)}
					<option value={volume.id} hidden={isHidden(volume.name, volumeQuery)}>{volume.name}</option>
				{/each}
			</select>
		</div>
		<div class={columns[1]}>
			<label class="form-label" for="filter-book">الكتاب</label><input
				class="form-control filter-search"
				placeholder="بحث في الكتب"
				aria-label="بحث في الكتب"
				bind:value={bookQuery}
			/><select
				class="form-select"
				id="filter-book"
				name="book"
				multiple
				size="4"
				bind:value={books}
				onchange={prune}
			>
				{#each shownBooks as book (book.id)}
					<option value={book.id} hidden={isHidden(book.name, bookQuery)}>{book.name}</option>
				{/each}
			</select>
		</div>
		<div class={columns[2]}>
			<label class="form-label" for="filter-chapter">الباب</label><input
				class="form-control filter-search"
				placeholder="بحث في الأبواب"
				aria-label="بحث في الأبواب"
				bind:value={chapterQuery}
			/><select
				class="form-select"
				id="filter-chapter"
				name="chapter"
				multiple
				size="4"
				bind:value={chapters}
			>
				{#each shownChapters as chapter (chapter.id)}
					<option value={chapter.id} hidden={isHidden(chapter.name, chapterQuery)}
						>{chapter.name}</option
					>
				{/each}
			</select>
		</div>
		{@render after?.()}
	</div>
	<!-- Tells a search with nothing chosen from a page that was only opened. -->
	<input type="hidden" name="show" value="1" />
	<div class="mt-3 d-flex gap-2">
		<button class="btn btn-primary" type="submit">{submitLabel}</button><button
			class="btn btn-outline-secondary"
			type="button"
			onclick={clear}>مسح</button
		>
	</div>
</form>
