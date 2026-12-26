<script lang="ts">
	let { title, subtitle, badge }: { title: string; subtitle: string; badge?: string } = $props();
</script>

<svelte:head><title>{title}</title></svelte:head>

<header class="mb-3">
	{#if badge}<div class="hero-badge">{badge}</div>{/if}
	<h1 class="page-title">{title}</h1>
	<p class="page-subtitle">{subtitle}</p>
</header>
