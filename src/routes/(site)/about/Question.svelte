<script lang="ts">
	import type { Snippet } from 'svelte';
	import { slide } from 'svelte/transition';

	let { title, children }: { title: string; children: Snippet } = $props();

	let open = $state(false);
	const id = $props.id();
</script>

<div class="accordion-item">
	<h3 class="accordion-header">
		<button
			class={['accordion-button', { collapsed: !open }]}
			type="button"
			aria-expanded={open}
			aria-controls={id}
			onclick={() => (open = !open)}>{title}</button
		>
	</h3>
	{#if open}
		<div {id} transition:slide={{ duration: 200 }}>
			<div class="accordion-body faq-answer">{@render children()}</div>
		</div>
	{/if}
</div>
