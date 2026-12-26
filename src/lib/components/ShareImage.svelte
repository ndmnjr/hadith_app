<script lang="ts">
	import { getHadith } from '#lib/api.ts';
	import { ar, count, IMAGES } from '#lib/arabic.ts';
	import { modal } from '#lib/modal.ts';
	import { hadithImages } from '#lib/share-image.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import CloseButton from './CloseButton.svelte';

	let { id }: { id: number } = $props();

	/** With the other narrations of the hadith */
	let all = $state(false);
	let many = $state(false);
	let failed = $state(false);
	let files = $state.raw<File[]>([]);
	let urls = $state.raw<string[]>([]);

	$effect(() => {
		const request = { id, all };
		let current = true;
		files = [];
		failed = false;
		(async () => {
			const hadith = await getHadith(request.id);
			if (current) many = hadith.texts.length > 1;
			const images = await hadithImages(hadith, request.all);
			if (!current) return;
			const { no } = hadith.texts[0];
			files = images.map((image, i) => {
				const part = images.length > 1 ? `-${i + 1}` : '';
				return new File([image], `hadith-${no}${part}.png`, { type: 'image/png' });
			});
		})().catch((cause) => {
			console.error(cause);
			if (current) failed = true;
		});
		return () => (current = false);
	});
	$effect(() => {
		const made = files.map((file) => URL.createObjectURL(file));
		urls = made;
		return () => made.forEach((url) => URL.revokeObjectURL(url));
	});

	const BY_HAND = 'اضغط على الصورة مطولًا، أو بالزر الأيمن، ثم احفظها.';
	const canShare = $derived(!!files.length && !!navigator.canShare?.({ files }));

	async function share() {
		try {
			await navigator.share({ files });
		} catch (cause) {
			if ((cause as Error).name !== 'AbortError') {
				toast.show(`المتصفح منع المشاركة هنا. ${BY_HAND}`);
			}
		}
	}
	async function copy() {
		try {
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': files[0] })]);
			toast.show('نُسخت الصورة. ألصقها في الواتساب.');
		} catch {
			toast.show(`المتصفح منع نسخ الصورة هنا. ${BY_HAND}`);
		}
	}
	function download() {
		files.forEach((file, i) => {
			const link = document.createElement('a');
			link.href = urls[i];
			link.download = file.name;
			link.click();
		});
	}
	const close = () => (ui.share = null);
</script>

<div
	id="shr"
	role="presentation"
	onclick={(event) => event.target === event.currentTarget && close()}
	{@attach modal}
>
	<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role (HTML allows it) -->
	<section role="dialog" aria-modal="true" aria-labelledby="shrT">
		<header>
			<h2 id="shrT">مشاركة الحديث كصورة</h2>
			<CloseButton id="shrX" onclick={close} />
		</header>
		{#if many}
			<div id="shrO">
				<div class="seg" role="group" aria-label="محتوى الصورة">
					<button aria-pressed={!all} onclick={() => (all = false)}>الحديث فقط</button>
					<button aria-pressed={all} onclick={() => (all = true)}>مع رواياته</button>
				</div>
			</div>
		{/if}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls) -->
		<div id="shrB" tabindex="0" role="group" aria-label="معاينة الصورة">
			{#if failed}
				<p class="cap">تعذّر رسم الصورة. أغلق النافذة وجرّب مرة ثانية.</p>
			{:else}
				{#each urls as url, i (url)}
					<img
						src={url}
						alt="بطاقة الحديث{urls.length > 1 ? ` ${ar(i + 1)} من ${ar(urls.length)}` : ''}"
					/>
				{:else}
					<p class="cap" role="status">تُجهّز الصورة…</p>
				{/each}
			{/if}
		</div>
		<footer>
			<p id="shrN">
				{files.length > 1 ? `النص طويل، فانقسم على ${count(files.length, IMAGES)}.` : ''}
			</p>
			<div class="ac">
				{#if canShare}<button class="go" onclick={share}>مشاركة</button>{/if}
				{#if files.length < 2 && 'ClipboardItem' in window}
					<button disabled={!files.length} onclick={copy}>نسخ الصورة</button>
				{/if}
				<button disabled={!files.length} onclick={download}>تنزيل</button>
			</div>
		</footer>
	</section>
</div>
