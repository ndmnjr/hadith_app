<script lang="ts">
	import { goto } from '$app/navigation';
	import { ar } from '#lib/arabic.ts';
	import PickedBook from '#lib/components/PickedBook.svelte';
	import Shelf from '#lib/components/Shelf.svelte';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { contents } from '#lib/tree.svelte.ts';

	const first = $derived(contents.booksOf(1)[0]);
	const last = $derived(
		reader.last && contents.books.has(reader.last.book) ? reader.last : null
	);
	const place = $derived(last ?? { book: first?.id, page: first?.from, href: '/read' });

	const TOOLS = [
		['/hadith-index', 'فهرس الأطراف', 'أول كل حديث وموضعه، بترتيب الكتاب.'],
		['/narrators', 'البحث في الرواة', 'ترجمة كل راوٍ، وأحاديثه ومواضعها.'],
		['/musnad', 'مسند الرواة', 'الرواة بحسب عدد أحاديثهم في النطاق الذي تختاره.'],
		['/about', 'اعرف أكثر', 'التعريف بالشيخ يحيى اليحيى وبطريقته في الجمع.']
	];
	let query = $state('');
	let picked = $state(0);
</script>

<svelte:head>
	<title>دواوين السنة</title>
	<meta
		name="description"
		content="دواوين السنة الـ١٨ التي جمعها الشيخ يحيى اليحيى في ١٢ مجلدًا: نص وصوت ومعانٍ وفوائد."
	/>
</svelte:head>

<section class="site" id="home">
	<div class="cover">
		<div class="in1 hero">
			<h1>دواوين السُّنَّة الـ١٨</h1>
			<p>
				جمعها الشيخ يحيى اليحيى حفظه الله في ١٢ مجلدًا. اقرأها واستمع إليها، ومعها المعاني والفوائد.
			</p>
			<div class="start">
				<a class="resume" href={place.href}
					><small>{last ? 'تابع القراءة' : 'ابدأ القراءة'}</small><b
						>{contents.bookName(place.book)}{place.page ? `، صفحة ${ar(place.page)}` : ''}</b
					></a
				>
				<form
					id="q"
					onsubmit={(event) => {
						event.preventDefault();
						void goto(`/search?q=${encodeURIComponent(query)}`);
					}}
				>
					<label for="qi">ابحث في الأحاديث والأبواب والرواة والفوائد</label>
					<div>
						<input
							id="qi"
							type="search"
							placeholder="كلمة، أو جملة، أو اسم راوٍ"
							autocomplete="off"
							bind:value={query}
						/><button>ابحث</button>
					</div>
				</form>
			</div>
		</div>
		<Shelf bind:picked />
	</div>
	<PickedBook {picked} />
	<div class="in1 tools">
		{#each TOOLS as [href, name, description] (href)}
			<a {href}><b>{name}</b><span>{description}</span></a>
		{/each}
	</div>
</section>
