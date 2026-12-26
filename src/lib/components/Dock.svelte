<script lang="ts">
	import { tick } from 'svelte';
	import { openPlace } from '#lib/actions.ts';
	import { ar } from '#lib/arabic.ts';
	import { player } from '#lib/audio/player.svelte.ts';
	import { repeatPanel } from '#lib/audio/repeat-panel.svelte.ts';
	import { hifz } from '#lib/reader/hifz.svelte.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { turning } from '#lib/reader/turning.svelte.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import { ui, type DockPanel, type Side } from '#lib/ui.svelte.ts';
	import HifzBar from './HifzBar.svelte';
	import Icon from './Icon.svelte';
	import PlayIcon from './PlayIcon.svelte';
	import RepeatPanel from './RepeatPanel.svelte';

	const HINTS = ['اضغط على أي كلمة لتستمع من عندها', 'اضغط كلمة لتستمع منها'];

	const place = $derived(
		player.hadith
			? `${contents.bookName(player.hadith.book)}، الحديث ${ar(player.hadith.no)}`
			: ''
	);
	const message = $derived.by(() => {
		if (player.note) return player.note;
		if (repeatPanel.picking) {
			return repeatPanel.picking === 'first'
				? 'اضغط على أول كلمة في النطاق'
				: 'اضغط على آخر كلمة في النطاق';
		}
		if (player.repeat) return player.repeatText;
		if (player.playing && player.word === null && player.time < 3) return 'البسملة';
		return player.ready ? '' : 'لا يوجد تسجيل';
	});

	// The name of the book and the number of the hadith always show in full. The hint gives way to them.
	let width = $state(0);
	let hint = $state(HINTS[0]);
	let messageElement: HTMLElement;
	let placeElement: HTMLElement;
	$effect(() => {
		void [width, place, message];
		void fitHint();
	});
	let fitting = 0;
	async function fitHint() {
		if (message) return;
		const turn = (fitting += 1);
		await document.fonts.ready;
		for (const text of [...HINTS, '']) {
			if (turn !== fitting) return;
			hint = text;
			await tick();
			const fits = messageElement.scrollWidth <= messageElement.clientWidth;
			if (fits && placeElement.offsetHeight < 44) return;
		}
	}

	const track = $derived(player.track);
	const passed = $derived(track ? player.time - track.at : 0);
	/** The part of the repeated range that is in this recording */
	const range = $derived.by(() => {
		const parts = player.repeat?.parts;
		if (!parts || !track) return null;
		const percent = (time: number) =>
			(Math.min(track.duration, Math.max(0, time - track.at)) / track.duration) * 100;
		const [start, end] = [percent(parts[0].start), percent(parts.at(-1)!.end)];
		return end > start ? { start, width: end - start } : null;
	});

	const panel = (name: DockPanel) => ({
		'aria-expanded': ui.panel === name,
		onclick: () => ui.togglePanel(name)
	});
	const side = (name: Side) => ({
		'data-open': name,
		'aria-expanded': ui.isOpen(name),
		onclick: () => ui.toggle(name)
	});
	const playLabel = $derived(player.playing ? 'إيقاف مؤقت' : 'تشغيل');
	const rate = $derived(`${ar(player.rate)}×`);

	async function returnToVoice() {
		if (ui.route !== 'read') {
			const hadith = player.hadith;
			reader.usual();
			await openPlace({ book: hadith?.book ?? reader.book?.id });
		}
		await reader.returnToVoice();
	}
</script>

<section id="dock" aria-label="مشغّل الصوت">
	{#if ui.panel === 'speed'}
		<div class="panel" id="pSpeed">
			<h2>سرعة القراءة</h2>
			<div class="row" id="speeds">
				{#each player.rates as value (value)}
					<button
						aria-pressed={value === player.rate}
						onclick={() => {
							player.setRate(value);
							ui.panel = null;
						}}>{ar(value)}×</button
					>
				{/each}
			</div>
		</div>
	{:else if ui.panel === 'reciter'}
		<div class="panel" id="pRdr" role="dialog" aria-label="القارئ">
			<h2>القارئ</h2>
			<div id="readers" role="radiogroup" aria-label="القارئ">
				{#each contents.tree.reciters as { id, name } (id)}
					<button
						role="radio"
						aria-checked={id === player.reciter}
						onclick={() => {
							player.setReciter(id);
							ui.panel = null;
						}}>{ar(name)}</button
					>
				{/each}
			</div>
		</div>
	{:else if ui.panel === 'repeat'}
		<div class="panel" id="pRep" role="dialog" aria-label="التكرار والنطاق"><RepeatPanel /></div>
	{/if}

	{#if hifz.on}<HifzBar />{/if}

	<div class="mid">
		<div id="say" bind:clientWidth={width}>
			<span id="msg" role="status" bind:this={messageElement} hidden={!message && !hint}
				>{message || hint}</span
			>
			{#if repeatPanel.picking}
				<button id="cancel" onclick={() => repeatPanel.cancelPick()}>إلغاء</button>
			{:else if player.repeat}
				<button id="cancel" onclick={() => player.endRepeat()}>إلغاء التكرار</button>
			{/if}
			{#if player.playing && !reader.following}
				<button id="follow" onclick={returnToVoice}>العودة إلى موضع القراءة</button>
			{/if}
			<a
				id="rec"
				href="/read"
				bind:this={placeElement}
				onclick={(event) => {
					event.preventDefault();
					void returnToVoice();
				}}>{place}</a
			>
			<button
				id="more"
				aria-expanded={ui.moreAudio}
				aria-label="أدوات الصوت"
				onclick={() => (ui.moreAudio = !ui.moreAudio)}
				><svg
					width="22"
					height="22"
					viewBox="0 0 20 20"
					fill="none"
					stroke="currentColor"
					stroke-width="2.2"
					stroke-linecap="round"
					aria-hidden="true"><path d="M4 13l6-6 6 6" /></svg
				></button
			>
		</div>
		<div id="seek" style="--p: {track ? (passed / track.duration) * 100 : 0}%">
			<i></i>
			{#if range}<u style="right: {range.start}%; width: {range.width}%"></u>{/if}
			<input
				id="pos"
				type="range"
				min="0"
				max={track?.duration ?? 1}
				step="0.1"
				value={passed}
				disabled={!track}
				aria-label="موضع الصوت"
				oninput={(event) => player.seek(track!.at + Number(event.currentTarget.value))}
			/>
		</div>
	</div>

	<div class="mini">
		<button id="play3" aria-label={playLabel} disabled={!player.ready} onclick={player.toggle}
			><PlayIcon size={22} /></button
		>
		<span id="mRec">{place}</span>
		<button id="mBack" onclick={returnToVoice}>ارجع إلى موضع القراءة</button>
		<button
			id="mClose"
			aria-label="إيقاف الصوت وإغلاق الشريط"
			onclick={() => player.close()}><Icon name="close" size={20} /></button
		>
	</div>

	<div class="ctl">
		<button
			class={['side', { on: player.repeat }]}
			id="bRep"
			aria-label="التكرار والنطاق"
			title="التكرار والنطاق"
			{...panel('repeat')}
			>{@render repeatIcon(2.2)}</button
		>
		<button
			id="hPrev"
			aria-label="الحديث السابق"
			title="الحديث السابق"
			onclick={() => player.step(-1)}
			><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"
				><path d="M4 4l12 8-12 8zM17 4h3v16h-3z" /></svg
			></button
		>
		<button
			id="back"
			aria-label="رجوع خمس ثوانٍ"
			title="رجوع خمس ثوانٍ"
			onclick={() => player.skip(-5)}
			>{@render skipIcon('M18 5l5 4-5 4M22 9H12a7 7 0 1 0 0 14h4')}</button
		>
		<button id="play" aria-label={playLabel} disabled={!player.ready} onclick={player.toggle}
			><PlayIcon /></button
		>
		<button
			id="fwd"
			aria-label="تقديم خمس ثوانٍ"
			title="تقديم خمس ثوانٍ"
			onclick={() => player.skip(5)}
			>{@render skipIcon('M10 5L5 9l5 4M6 9h10a7 7 0 1 1 0 14h-4')}</button
		>
		<button
			id="hNext"
			aria-label="الحديث التالي"
			title="الحديث التالي"
			disabled={player.isLast}
			onclick={() => player.step(1)}
			><svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"
				><path d="M20 4L8 12l12 8zM4 4h3v16H4z" /></svg
			></button
		>
		<button
			class={['side', { on: player.rate !== 1 }]}
			id="bSpeed"
			aria-label="السرعة {ar(player.rate)}"
			{...panel('speed')}>{rate}</button
		>
		<button class="side" id="bRdr" title="اختيار القارئ" {...panel('reciter')}
			><span>{player.reciterName}</span><svg
				width="12"
				height="12"
				viewBox="0 0 12 12"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"><path d="M2 8l4-4 4 4" /></svg
			></button
		>
	</div>

	<nav class="tabs" aria-label="أدوات القراءة">
		<button {...side('index')}><Icon name="index" />الفهرس</button>
		<button
			{...side('study')}
			onclick={() => {
				ui.tab = 'benefits';
				ui.toggle('study');
			}}><Icon name="benefits" />الفوائد</button
		>
		<button id="play2" aria-label={playLabel} disabled={!player.ready} onclick={player.toggle}
			><PlayIcon /></button
		>
		<button
			id="tRep"
			class={{ on: player.repeat }}
			aria-label="التكرار والنطاق"
			{...panel('repeat')}>{@render repeatIcon(2)}التكرار</button
		>
		<button
			id="tSpd"
			class={{ on: player.rate !== 1 }}
			aria-label="السرعة {ar(player.rate)}"
			{...panel('speed')}><b aria-hidden="true">{rate}</b>السرعة</button
		>
	</nav>

	<nav id="ibar" aria-label="التنقل في مقدمة الكتاب">
		<button {...side('index')}><Icon name="index" /><span>الفهرس</span></button>
		<button
			id="iPrev"
			disabled={turning.previous.disabled}
			onclick={() => turning.previous.go()}><Icon name="back" /><span>السابق</span></button
		>
		<p id="iNo" role="status">
			<b>مقدمة الكتاب</b>
			<span>{ar(turning.section)} من {ar(contents.tree.intro.length)}</span>
		</p>
		<button id="iNext" onclick={() => turning.next.go()}
			><span>{turning.isLastSection ? 'كتاب الإيمان' : 'التالي'}</span><Icon
				name="forward"
			/></button
		>
	</nav>

	<nav class="stabs" aria-label="أقسام الموقع">
		<a href="/" aria-current={ui.route === 'home' ? 'page' : undefined}
			><Icon name="books" />الكتب</a
		>
		<a href="/read" aria-current={ui.reading || ui.route === 'intro' ? 'page' : undefined}
			><Icon name="read" />القراءة</a
		>
		<a href="/search" aria-current={ui.route === 'search' ? 'page' : undefined}
			><Icon name="search" />البحث</a
		>
		<a href="/narrators" aria-current={ui.route === 'rawis' ? 'page' : undefined}
			><Icon name="person" />الرواة</a
		>
	</nav>
</section>

{#snippet repeatIcon(thickness: number)}
	<svg
		width="24"
		height="24"
		viewBox="0 0 26 26"
		fill="none"
		stroke="currentColor"
		stroke-width={thickness}
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		><path
			d="M18 3l4 4-4 4M22 7H8a4 4 0 0 0-4 4v1M8 23l-4-4 4-4M4 19h14a4 4 0 0 0 4-4v-1"
		/></svg
	>
{/snippet}
{#snippet skipIcon(d: string)}
	<svg
		width="28"
		height="28"
		viewBox="0 0 28 28"
		fill="none"
		stroke="currentColor"
		stroke-width="2.2"
		stroke-linecap="round"
		aria-hidden="true"><path {d} /></svg
	>
{/snippet}
