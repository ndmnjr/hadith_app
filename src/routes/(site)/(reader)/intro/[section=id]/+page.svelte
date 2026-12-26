<script lang="ts">
	import { turning } from '#lib/reader/turning.svelte.ts';
	import { contents } from '#lib/tree.svelte.ts';

	const section = $derived(contents.tree.intro[turning.section - 1]);
</script>

<svelte:head><title>مقدمة الكتاب | دواوين السنة</title></svelte:head>

<article id="intro" class="intro">
	{#if section}
		<h1>{section.title}</h1>
		<div>{@html section.html}</div>
		<nav>
			<button hidden={turning.previous.disabled} onclick={() => turning.previous.go()}
				>{turning.previous.label}</button
			>
			<button class={{ go: turning.isLastSection }} onclick={() => turning.next.go()}
				>{turning.next.label}</button
			>
		</nav>
	{/if}
</article>
