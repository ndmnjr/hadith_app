<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { display } from '#lib/display.svelte.ts';
	import ColourKey from './ColourKey.svelte';
	import DisplayOptions from './DisplayOptions.svelte';
	import Logo from './Logo.svelte';
	import Popover from './Popover.svelte';

	type Panel = 'display' | 'help' | 'menu';

	const LINKS = [
		{ href: '/browse', label: 'الكتب' },
		{ href: '/search', label: 'البحث' },
		{ href: '/hadith-index', label: 'فهرس الأطراف' },
		{ href: '/narrators', label: 'الرواة' },
		{ href: '/musnad', label: 'مسند الرواة' },
		{ href: '/about', label: 'اعرف أكثر' }
	];
	const READING = ['/browse', '/hadith'];

	const path = $derived(page.url.pathname);
	const reading = $derived(READING.includes(path));

	let open = $state<Panel | null>(null);
	let header: HTMLElement;

	const close = () => (open = null);
	const toggle = (panel: Panel) => (open = open === panel ? null : panel);

	afterNavigate(close);

	onMount(() => {
		display.load();
		const dark = matchMedia('(prefers-color-scheme: dark)');
		const follow = () => applyDisplay(display.choices);
		dark.addEventListener('change', follow);
		return () => dark.removeEventListener('change', follow);
	});
</script>

<svelte:window
	onkeydown={(event) => event.key === 'Escape' && close()}
	onpointerdown={(event) => {
		if (open && !header.contains(event.target as Node)) close();
	}}
/>

{#snippet links()}
	{#each LINKS as { href, label } (href)}
		<a {href} aria-current={path === href ? 'page' : undefined}>{label}</a>
	{/each}
{/snippet}

{#snippet opener(panel: Panel, label: string, icon: string, className: string)}
	<button
		type="button"
		class={className}
		aria-label={label}
		title={label}
		aria-expanded={open === panel}
		onclick={() => toggle(panel)}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
	</button>
{/snippet}

<header class="no-print" bind:this={header}>
	<div class="bar">
		<a class="brand" href="/" aria-label="دواوين السنة، الصفحة الرئيسية"><Logo /></a>
		<nav class="links" aria-label="أقسام الموقع">{@render links()}</nav>
		<div class="actions">
			{@render opener(
				'display',
				'العرض',
				'M4 8h8.8M17.2 8H20M4 16h2.8M11.2 16H20M17.2 8a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 1 1 4.4 0M11.2 16a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 1 1 4.4 0',
				'icon'
			)}
			{#if reading}
				<button
					type="button"
					class="help"
					aria-label="معنى الألوان والأقواس"
					title="معنى الألوان والأقواس"
					aria-expanded={open === 'help'}
					onclick={() => toggle('help')}>؟</button
				>
			{/if}
			{@render opener('menu', 'القائمة', 'M4 7h16M4 12h16M4 17h16', 'icon burger')}
		</div>
	</div>

	{#if open === 'help' || open === 'menu'}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div class="shade" onclick={close}></div>
	{/if}
	{#if open === 'display'}
		<Popover id="display-panel" title="العرض" onclose={close}>
			<DisplayOptions {reading} />
		</Popover>
	{:else if open === 'help'}
		<Popover id="help-panel" title="معنى الألوان والأقواس" onclose={close}>
			<ColourKey />
		</Popover>
	{:else if open === 'menu'}
		<Popover id="menu-panel" title="القائمة" from="top" onclose={close}>
			<nav class="menu" aria-label="أقسام الموقع">
				{@render links()}
				<button type="button" class="in-menu" onclick={() => (open = 'help')}
					>معنى الألوان والأقواس</button
				>
			</nav>
		</Popover>
	{/if}
</header>

<style>
	/* The panels are fixed to the window, so the header itself must not become a layer. */
	header {
		display: contents;
	}

	.bar {
		position: sticky;
		top: 0;
		z-index: 25;
		display: flex;
		align-items: center;
		gap: 16px;
		height: var(--bar-height);
		padding: 0 20px;
		background: var(--cover);
		color: var(--on-cover);
	}

	:global([data-look='calm']) .bar {
		border-bottom: 1px solid var(--line);
	}

	a {
		color: inherit;
	}

	button {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		touch-action: manipulation;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
	}

	.links {
		display: flex;
		gap: 2px;
	}

	.links a {
		display: flex;
		align-items: center;
		min-height: 40px;
		padding: 0 12px;
		border-radius: 8px;
		white-space: nowrap;
	}

	.links a[aria-current] {
		border-radius: 0;
		box-shadow: inset 0 -3px var(--highlight);
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-inline-start: auto;
	}

	.icon {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 8px;
	}

	.icon svg {
		width: 27px;
		height: 27px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.help {
		width: 40px;
		height: 40px;
		border: 1px solid color-mix(in srgb, var(--on-cover) 28%, transparent);
		border-radius: 50%;
		font-weight: 600;
	}

	.burger {
		display: none;
		width: 46px;
		border: 1.5px solid color-mix(in srgb, var(--on-cover) 45%, transparent);
	}

	.burger svg {
		stroke-width: 1.9;
	}

	.links a:hover,
	.actions button:is(:hover, [aria-expanded='true']) {
		background: var(--cover-hover);
	}

	.shade {
		position: fixed;
		inset: 0;
		z-index: 35;
		background: #0007;
	}

	.menu {
		display: grid;
	}

	.menu > :is(a, button) {
		display: flex;
		align-items: center;
		min-height: 48px;
		border-bottom: 1px solid var(--line);
		font-size: 17px;
		text-align: start;
	}

	.menu a[aria-current] {
		color: var(--brand);
		font-weight: 600;
	}

	.menu .in-menu {
		display: none;
	}

	/* Wide enough for all the links */
	@media (max-width: 1239.9px) {
		.links {
			display: none;
		}

		.burger {
			display: grid;
		}
	}

	@media (min-width: 1100px) {
		.shade {
			display: none;
		}
	}

	@media (max-width: 760px) {
		.bar {
			gap: 12px;
			padding: 0 14px;
		}

		.help {
			display: none;
		}

		.menu .in-menu {
			display: flex;
		}
	}
</style>
