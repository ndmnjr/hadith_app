<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { copyHadith, copyLink, toggleMark } from '#lib/actions.ts';
	import { PHRASE, spellPhrases } from '#lib/arabic.ts';
	import { showOnLockScreen } from '#lib/audio/lock-screen.svelte.ts';
	import { player } from '#lib/audio/player.svelte.ts';
	import { repeatPanel } from '#lib/audio/repeat-panel.svelte.ts';
	import Dock from '#lib/components/Dock.svelte';
	import FullHadith from '#lib/components/FullHadith.svelte';
	import MeaningTip from '#lib/components/MeaningTip.svelte';
	import Popups from '#lib/components/Popups.svelte';
	import ShareImage from '#lib/components/ShareImage.svelte';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import { display } from '#lib/display.svelte.ts';
	import { hifz } from '#lib/reader/hifz.svelte.ts';
	import { marks } from '#lib/reader/marks.svelte.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { ui, type RouteName } from '#lib/ui.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const ROUTES: Record<string, RouteName> = {
		'/(site)': 'home',
		'/(site)/(reader)/read': 'read',
		'/(site)/(reader)/intro/[volume=id]/[section=id]': 'intro',
		'/(site)/search': 'search',
		'/(site)/hadith-index': 'atraf',
		'/(site)/narrators': 'rawis',
		'/(site)/musnad': 'musnad',
		'/(site)/about': 'about'
	};
	const route = $derived.by((): RouteName => {
		const name = ROUTES[page.route.id ?? ''] ?? 'home';
		return name === 'read' && reader.book && !reader.paged ? 'ch' : name;
	});
	$effect.pre(() => {
		ui.route = route;
	});

	display.load();
	marks.load();
	player.start();
	showOnLockScreen();
	reader.start();
	hifz.start();
	player.onstop = () => (reader.following = true);

	/** What the style sheet needs to know about the whole page */
	$effect(() => {
		const { body } = document;
		body.dataset.route = route;
		const classes = {
			'has-index': ui.index,
			'has-study': ui.study,
			full: ui.moreAudio,
			fopen: ui.filters,
			fullon: covered,
			zen: ui.focus,
			away: ui.away && ui.reading,
			hifz: hifz.on,
			snd: player.open,
			rep: !!player.repeat,
			pick: !!repeatPanel.picking,
			bv: route === 'read' && reader.view === 'books',
			under: display.all.benefits === 'under',
			nomean: !display.all.underline
		};
		for (const [name, on] of Object.entries(classes)) body.classList.toggle(name, on);
	});
	const covered = $derived(!!ui.full || ui.share !== null);

	$effect(() => {
		void ui.wide.current;
		untrack(() => ui.columns());
	});
	afterNavigate(({ shallow }) => {
		if (shallow) return;
		ui.closeAll();
		ui.full = ui.share = null;
		if (ui.reading) return;
		ui.setFocus(false);
		hifz.stop();
	});
	// The texts are drawn as HTML, so what changes in them is changed here.
	$effect(() => {
		void [reader.drawn, route];
		const { hadiths } = marks;
		for (const button of document.querySelectorAll<HTMLElement>('.fw[data-mark]')) {
			button.setAttribute('aria-pressed', String(hadiths.has(Number(button.dataset.mark))));
		}
	});
	$effect(() => {
		void [reader.drawn, route];
		untrack(() => hifz.refresh());
	});
	$effect(() => {
		if (ui.focus) void tick().then(() => document.getElementById('zenX')?.focus({ preventScroll: true }));
	});

	/* ---------- Words, and the buttons inside the texts ---------- */

	const wordOf = ({ dataset }: HTMLElement) => Number(dataset.w ?? dataset.g ?? 0);

	function onclick(event: MouseEvent) {
		const target = event.target as HTMLElement;
		if (!target.closest('.mean, #tip')) reader.closeTip();
		const button = target.closest<HTMLElement>('.fw, .ear');
		if (button) return onButton(button.dataset);
		const word = wordOf(target);
		if (!word || target.closest('button, a')) return;
		if (repeatPanel.picking) return repeatPanel.pick(word);
		if (reader.meaningOf(word)) {
			const open = reader.tip?.sticky && reader.tip.meaning === reader.meaningOf(word);
			if (open) reader.closeTip();
			else reader.openTip(word, target, true);
			return;
		}
		player.playFrom(word);
	}
	function onButton({ play, fw, copy, share, link, mark }: DOMStringMap) {
		if (play) player.playText(Number(play));
		else if (fw) void showBenefits(Number(fw));
		else if (copy) void copyHadith(Number(copy));
		else if (share) ui.share = Number(share);
		else if (link) void copyLink(Number(link));
		else if (mark) void toggleMark(Number(mark));
	}
	async function showBenefits(text: number) {
		ui.tab = 'benefits';
		if (reader.whole) {
			const chapter = reader.book!.texts.find((row) => row.id === text)!.chapter;
			reader.setChapter(chapter);
		}
		ui.toggle('study', true);
		await tick();
		document.querySelector(`#cards [data-h="${text}"]`)?.scrollIntoView({ block: 'start' });
		document.getElementById('study')!.scrollTop -= 70;
	}

	function onpointerover(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || repeatPanel.picking || reader.tip?.sticky) return;
		const target = event.target as HTMLElement;
		if (target.closest('#tip')) return;
		const hidden = hifz.on && target.closest('.hz');
		reader.openTip(hidden ? 0 : wordOf(target), target, false);
	}

	/** In the memorising mode a tap on a hidden word only shows it. */
	function onclickcapture(event: MouseEvent) {
		const word = (event.target as Element).closest<HTMLElement>('.hz');
		if (!hifz.on || repeatPanel.picking || !word) return;
		event.stopPropagation();
		event.preventDefault();
		hifz.reveal(word);
	}

	function onkeydowncapture(event: KeyboardEvent) {
		const target = event.target as HTMLElement;
		if (hifz.on && event.key === ' ' && !target.closest('button, input, select, summary, a')) {
			event.preventDefault();
			event.stopPropagation();
			hifz.next(event.shiftKey);
		}
	}
	function onkeydown(event: KeyboardEvent) {
		const target = event.target as HTMLElement;
		if ((event.key === 'Enter' || event.key === ' ') && target.dataset.w) {
			event.preventDefault();
			target.click();
		}
		if (event.key !== 'Escape') return;
		// One step back at a time: the window on top, then what is open, then the focus mode.
		if (ui.share !== null) ui.share = null;
		else if (ui.full) ui.full = null;
		else {
			const open = ui.popup || ui.panel || (!ui.wide.current && (ui.index || ui.study));
			if (repeatPanel.picking) repeatPanel.cancelPick();
			else if (ui.focus && !open) ui.setFocus(false);
			reader.closeTip();
			ui.closeAll();
		}
	}
	function onpointerdown(event: PointerEvent) {
		if (ui.popup && !(event.target as Element).closest('.pop, .nt-menu, [data-open], #dock')) ui.popup = null;
	}

	/** Phrases that are one character in the site's font are copied in full. */
	function oncopy(event: ClipboardEvent) {
		const selection = getSelection();
		const target = event.target as Element;
		if (target.closest?.('input, textarea') || !selection?.rangeCount) return;
		if (!PHRASE.test(selection.toString())) return;
		const copied = document.createElement('div');
		copied.append(selection.getRangeAt(0).cloneContents());
		copied.querySelectorAll('button, .ear, [hidden]').forEach((element) => element.remove());
		const html = `<div dir="rtl">${spellPhrases(copied.innerHTML)}</div>`;
		event.clipboardData!.setData('text/plain', spellPhrases(selection.toString()));
		event.clipboardData!.setData('text/html', html);
		event.preventDefault();
	}

	onMount(() => {
		const leave = () => {
			if (!reader.tip?.sticky) reader.closeTip();
		};
		document.documentElement.addEventListener('pointerleave', leave);
		return () => document.documentElement.removeEventListener('pointerleave', leave);
	});
</script>

<svelte:document
	{onclick}
	{onclickcapture}
	{onpointerover}
	{onpointerdown}
	{onkeydown}
	{onkeydowncapture}
	{oncopy}
/>
<svelte:window
	onwheel={(event) => reader.onmove(event)}
	ontouchmove={(event) => reader.onmove(event)}
	onresize={() => reader.closeTip()}
/>

<!-- Darkens the ink of the printed pages on coloured paper -->
<svg width="0" height="0" style="position: absolute" aria-hidden="true">
	<filter id="ink" color-interpolation-filters="sRGB">
		<feComponentTransfer>
			<feFuncR type="gamma" exponent="1.9" />
			<feFuncG type="gamma" exponent="1.9" />
			<feFuncB type="gamma" exponent="1.9" />
		</feComponentTransfer>
	</filter>
</svg>

<div style="display: contents" inert={covered}>
	<SiteHeader />
	{@render children()}
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (Escape does the same) -->
	<div id="shade" hidden={!ui.shade} onclick={() => ui.closeAll()}></div>
	<Popups />
	<div id="zenN" role="group" aria-label="اللوحات">
		<button data-open="index" aria-expanded={ui.index} onclick={() => ui.toggle('index')}
			>الفهرس</button
		>
		<button
			data-open="study"
			aria-expanded={ui.study}
			onclick={() => {
				ui.tab = 'benefits';
				ui.toggle('study');
			}}>الفوائد</button
		>
	</div>
	<button id="zenX" onclick={() => ui.setFocus(false)}>إنهاء التركيز</button>
	<MeaningTip />
	<Dock />
</div>

{#if ui.full}
	<div style="display: contents" inert={ui.share !== null}>
		{#key ui.full}<FullHadith {...ui.full} />{/key}
	</div>
{/if}
{#if ui.share !== null}<ShareImage id={ui.share} />{/if}
<div id="toast" role="status" hidden={!toast.text}>{toast.text}</div>
