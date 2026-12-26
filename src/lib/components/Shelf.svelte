<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import { printedBooks } from '#lib/volumes.ts';

	/** The twelve printed books. `picked` is the place of the chosen one. */
	let { picked = $bindable() }: { picked: number } = $props();
</script>

<div class="shelf" id="shelf" role="group" aria-label="المجلدات الاثنا عشر">
	{#each printedBooks as { spine, volumes, series }, i (i)}
		<button
			class={['sp', `g${series}`, { soon: !volumes.some((id) => contents.volume(id)) }]}
			style="--n: {volumes.length}"
			aria-pressed={i === picked}
			onclick={() => (picked = i)}><span>{spine}</span><i>{ar(i + 1)}</i></button
		>
	{/each}
</div>
