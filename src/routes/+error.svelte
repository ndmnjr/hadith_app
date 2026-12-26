<script lang="ts">
	import { page } from '$app/state';
	import SiteHeader from '#lib/components/SiteHeader.svelte';

	const missing = $derived(page.status === 404);
	const title = $derived(missing ? 'الصفحة غير موجودة' : 'تعذّر تحميل الصفحة');
</script>

<svelte:head><title>{title}</title></svelte:head>

<SiteHeader />
<main class="page-wrap">
	<h1 class="page-title">{title}</h1>
	<p class="page-subtitle">
		{missing ? 'قد يكون الرابط قديمًا أو فيه خطأ.' : 'حدث خطأ أثناء جلب البيانات. حاول مرة أخرى.'}
	</p>
	<div class="mt-3 d-flex gap-2">
		{#if !missing}
			<button class="btn btn-primary" type="button" onclick={() => location.reload()}
				>إعادة المحاولة</button
			>
		{/if}
		<a class="btn btn-outline-primary" href="/">الصفحة الرئيسية</a>
	</div>
</main>
