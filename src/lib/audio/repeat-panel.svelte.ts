import type { Pick, Place, RepeatChoice } from '../reader/marks.svelte.ts';
import { reader } from '../reader/reader.svelte.ts';
import { contents } from '../tree.svelte.ts';
import { ui } from '../ui.svelte.ts';
import { player } from './player.svelte.ts';

type End = 'first' | 'last';

/** The choices of «التكرار والنطاق», and choosing the first and last word of a range on the page */
class RepeatPanel {
	/** Nothing is chosen until the reader changes something: the range is then the open book */
	#choice = $state.raw<RepeatChoice | null>(null);
	choice = $derived(this.#choice ?? this.#wholeBook());
	/** The end of the range whose page is being asked for */
	asking = $state<End | null>(null);
	/** The end of the range that a tap on a word sets */
	picking = $state<End | null>(null);

	#wholeBook(): RepeatChoice {
		const open = reader.book?.id ?? 0;
		const book = player.recorded.includes(open) ? open : (player.recorded[0] ?? 0);
		const numbers = contents.books.get(book)?.numbers ?? [1];
		return {
			kind: 'hadiths',
			from: { book, no: numbers[0] },
			to: { book, no: numbers.at(-1)! },
			each: 1,
			times: 1,
			withNames: false
		};
	}
	set(changes: Partial<RepeatChoice>) {
		this.#choice = { ...this.choice, ...changes };
	}
	/** Changing one end past the other moves the other with it */
	setEnd(end: 'from' | 'to', place: Place) {
		const order = ({ book, no }: Place) => player.recorded.indexOf(book) * 1e6 + no;
		const { from, to }: RepeatChoice = { ...this.choice, [end]: place };
		const wrong = order(from) > order(to);
		this.set({ from: wrong ? place : from, to: wrong ? place : to });
	}
	clear() {
		this.#choice = null;
		this.asking = null;
		this.#markEdges();
		player.endRepeat();
	}

	/** Plays the chosen range, or one that was kept in «علاماتي» */
	async play(saved?: RepeatChoice) {
		if (saved) this.#choice = saved;
		const { kind, from, to, first, last, each, times, withNames } = this.choice;
		this.asking = null;
		this.#markEdges();
		const common = { each, times: times || Infinity, withNames };
		ui.panel = null;
		if (saved && ui.route !== 'read') {
			const { openPlace } = await import('../actions.ts');
			const book = kind === 'words' ? first!.book : from.book;
			await openPlace({ book });
		}
		if (kind === 'words') {
			if (!first || !last) return;
			await player.repeatRange({
				...common,
				from: first.word,
				to: last.word,
				books: [first.book, last.book]
			});
			return;
		}
		const { start, end } = await player.rangeOf(from, to);
		await player.repeatRange({
			...common,
			from: withNames ? start.head : start.from,
			to: end.to,
			books: [start.book, end.book]
		});
	}

	/** Opens a page so that a word on it can be tapped. False when the page has no audio. */
	async find(page: number): Promise<boolean> {
		const { volume } = reader;
		const book = contents
			.booksOf(volume)
			.find(({ id, from, to }) => player.recorded.includes(id) && from! <= page && to! >= page);
		if (!book) return false;
		this.picking = this.asking;
		this.asking = null;
		player.endRepeat();
		player.stop();
		ui.closeAll();
		await reader.open({ page, volume });
		this.#markEdges(this.picking === 'first' ? this.choice.last : this.choice.first);
		return true;
	}
	pick(word: number) {
		const end = this.picking!;
		const index = player.bookOf(word)?.index;
		if (!index || !player.timeOf(word)) {
			player.note = 'هذه الكلمة غير مقروءة في التسجيل، اختر كلمة أخرى';
			return;
		}
		const pick: Pick = {
			word,
			text: index.word(word),
			page: index.page(word)!,
			book: index.book.id
		};
		let { first, last }: RepeatChoice = { ...this.choice, [end]: pick };
		if (first && last && first.word > last.word) [first, last] = [last, first];
		this.set({ kind: 'words', first, last });
		this.picking = null;
		player.note = '';
		this.#markEdges(first, last);
		ui.panel = 'repeat';
		this.asking = !last ? 'last' : !first ? 'first' : null;
	}
	cancelPick() {
		this.picking = null;
		player.note = '';
		this.#markEdges();
		ui.panel = 'repeat';
	}
	/** Outlines the words that were chosen */
	#markEdges(...picks: (Pick | undefined)[]) {
		for (const old of document.querySelectorAll('.edge')) old.classList.remove('edge');
		for (const pick of picks) {
			const words = [...(reader.text?.of(pick?.word ?? null) ?? [])];
			words.push(...(reader.print?.of(pick?.word ?? null) ?? []));
			for (const word of words) word.classList.add('edge');
		}
	}
}

export const repeatPanel = new RepeatPanel();
