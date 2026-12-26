<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import { shortVolumeName } from '#lib/volumes.ts';

	interface Props {
		/** Left out when the line is about the book itself */
		book?: number;
		volume: number;
		page?: number | null;
	}
	let { book, volume, page }: Props = $props();
</script>

{#if book}{contents.bookName(book)}{' '}{/if}<i
	>{shortVolumeName(volume)}{page ? `، ص ${ar(page)}` : ''}</i
>
