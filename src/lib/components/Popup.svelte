<script lang="ts">
	import type { Snippet } from 'svelte';
	import { ui, type Popup } from '#lib/ui.svelte.ts';
	import CloseButton from './CloseButton.svelte';

	let { name, title, children }: { name: Popup; title: string; children: Snippet } = $props();
</script>

{#if ui.popup === name}
	<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role (HTML allows it) -->
	<section class="pop" id={name} role="dialog" aria-label={title}>
		<div class="ttl">
			<h2>{title}</h2>
			<CloseButton onclick={() => ui.toggle(name, false)} />
		</div>
		{@render children()}
	</section>
{/if}
