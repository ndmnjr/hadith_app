<script lang="ts">
	import { contents } from '#lib/tree.svelte.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { ui, type Popup, type Side } from '#lib/ui.svelte.ts';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
	import SiteLinks from './SiteLinks.svelte';

	let height = $state(60);
	$effect(() => document.documentElement.style.setProperty('--bar', `${height}px`));

	const open = (name: Side | Popup) => ({
		'data-open': name,
		'aria-expanded': ui.isOpen(name),
		onclick: () => ui.toggle(name)
	});
</script>

<header id="bar" bind:offsetHeight={height}>
	<a class="brand" href="/" aria-label="دواوين السنة، الصفحة الرئيسية"><Logo /></a>
	<nav class="links" aria-label="أقسام الموقع"><SiteLinks /></nav>
	<p id="crumb">
		{#if ui.route === 'intro'}
			<b>مقدمة الكتاب</b>
		{:else if ui.reading && reader.book}
			<b>{reader.book.name}</b><i>، </i><b>{contents.chapterName(reader.chapter)}</b>
		{/if}
	</p>
	<div class="acts">
		<button {...open('index')} aria-label="الفهرس"><Icon name="list" /><span>الفهرس</span></button>
		<button {...open('study')}>الفوائد والمعاني</button>
		<button class="ib" {...open('marks')} aria-label="علاماتي" title="علاماتي"
			><Icon name="mark" width={1.5} /></button
		>
		<button class="ib" {...open('display')} aria-label="العرض" title="العرض"
			><Icon name="display" /></button
		>
	</div>
	<button class="help" {...open('help')} aria-label="معنى الألوان والأقواس">؟</button>
	<button class="burger" {...open('menu')} aria-label="القائمة"><Icon name="menu" /></button>
</header>
