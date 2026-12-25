<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';

	const links = [
		{ href: '/browse', label: 'تصفح الكتب' },
		{ href: '/search', label: 'البحث في الحديث' },
		{ href: '/hadith-index', label: 'فهرس الأطراف' },
		{ href: '/narrators', label: 'البحث في الرواة' },
		{ href: '/musnad', label: 'مسند الرواة' },
		{ href: '/about', label: 'اعرف أكثر' }
	];

	let open = $state(false);
	afterNavigate(() => (open = false));
</script>

<nav class="navbar navbar-expand-lg navbar-dark site-nav">
	<div class="container-xl py-2">
		<a class="navbar-brand d-flex align-items-center gap-2" href="/">
			<span class="brand-mark" aria-hidden="true">
				<svg
					xmlns="http://www.w3.org/2000/svg"
					width="28"
					height="28"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<rect x="3" y="16" width="18" height="5" rx="1" />
					<rect x="4" y="10" width="16" height="5" rx="1" />
					<rect x="5" y="4" width="14" height="5" rx="1" />
					<path d="M8 4v8l2.5-1.5L13 12V4" fill="currentColor" stroke="none" />
				</svg>
			</span>
			<span class="brand-copy"
				><strong>دواويــن السُّـنَّة الــ١٨</strong><small>للشيخ يحيى اليحيى -حفظه الله-</small></span
			>
		</a>
		<button
			class="navbar-toggler"
			type="button"
			aria-controls="mainNav"
			aria-expanded={open}
			aria-label="فتح القائمة"
			onclick={() => (open = !open)}
		>
			<span class="navbar-toggler-icon"></span>
		</button>
		<div class={['collapse navbar-collapse', { show: open }]} id="mainNav">
			<div class="navbar-nav me-auto gap-lg-1">
				{#each links as { href, label } (href)}
					{const active = $derived(page.url.pathname === href)}
					<a class={['nav-link', { active }]} aria-current={active ? 'page' : undefined} {href}
						>{label}</a
					>
				{/each}
			</div>
		</div>
	</div>
</nav>
