<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const href = $derived(`/read?text=${data.id}`);
	const short = $derived(
		data.text.length > 200 ? `${data.text.slice(0, data.text.lastIndexOf(' ', 200))}…` : data.text
	);
	onMount(() => goto(href, { replace: true }));
</script>

<svelte:head>
	<title>{data.title} | دواوين السنة</title>
	<meta name="description" content={short} />
	<meta property="og:title" content={data.title} />
	<meta property="og:description" content={short} />
	<meta property="og:site_name" content="دواوين السنة" />
</svelte:head>

<main class="site prose">
	<h1>{data.title}</h1>
	<p>{data.volume}</p>
	<p>{data.text}</p>
	<p><a href={href}>افتحه في موضعه بالكتاب</a></p>
</main>
