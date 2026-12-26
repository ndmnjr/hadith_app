<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';

	const missing = $derived(page.status === 404);
	const title = $derived(missing ? 'الصفحة غير موجودة' : 'تعذّر تحميل الصفحة');
</script>

<svelte:head><title>{title}</title></svelte:head>

<header id="bar">
	<a class="brand" href="/" aria-label="دواوين السنة، الصفحة الرئيسية"><Logo /></a>
</header>
<main class="site prose">
	<header><h1>{title}</h1></header>
	<p>
		{missing ? 'قد يكون الرابط قديمًا أو فيه خطأ.' : 'حدث خطأ أثناء جلب البيانات. حاول مرة أخرى.'}
	</p>
	<div class="go2">
		<a class="go" href="/">الصفحة الرئيسية</a>
		{#if !missing}<button onclick={() => location.reload()}>أعد المحاولة</button>{/if}
	</div>
</main>
