<script lang="ts">
	import { player } from '#lib/audio/player.svelte.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';

	/** Over the word, or under it when there is no room above */
	function place(tip: HTMLElement) {
		const { over } = reader.tip!;
		const { offsetWidth: width, offsetHeight: height } = tip;
		const middle = over.left + over.width / 2;
		const right = document.documentElement.clientWidth - width - 12;
		const above = over.top - height - 8;
		tip.style.left = `${Math.max(12, Math.min(middle - width / 2, right))}px`;
		tip.style.top = `${scrollY + (above > 4 ? above : over.bottom + 8)}px`;
	}
	function listen(word: number) {
		reader.closeTip();
		player.playFrom(word);
	}
</script>

{#if reader.tip}
	{const { meaning, sticky } = $derived(reader.tip)}
	<div id="tip" role="tooltip" {@attach place}>
		{meaning.text}{#if sticky && player.timeOf(meaning.from)}<button
				style="display: block"
				onclick={() => listen(meaning.from)}>استمع من هنا</button
			>{/if}
	</div>
{/if}
