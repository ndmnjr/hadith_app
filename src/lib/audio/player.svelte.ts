import { getBook } from '../api.ts';
import { ar } from '../arabic.ts';
import { BookIndex } from '../reader/book-index.ts';
import { read, save } from '../storage.ts';
import { contents } from '../tree.svelte.ts';
import { BookAudio, type TimedHadith, type Track } from './book-audio.ts';

/** A part of a repeated range. The parts are read in order, each `times` times, then all of them again. */
interface Part {
	from: number;
	to: number;
	start: number;
	end: number;
	times: number;
	/** Hadith number */
	no: number;
}

interface Repeat {
	parts: Part[];
	/** The part that is read now, and how many times it was read */
	part: number;
	read: number;
	/** How many times the whole range was read, out of `times` */
	done: number;
	times: number;
	withNames: boolean;
}

export interface Range {
	from: number;
	to: number;
	/** Books that the range starts and ends in */
	books: [number, number];
	each: number;
	times: number;
	withNames: boolean;
}

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

/**
 * One clock over all the recordings of the volume. The rest of the site uses only `now`, `seek` and
 * `play`, and does not see that every chapter is a file of its own.
 */
class Player {
	readonly rates = RATES;
	/** What the reader wants. It stays true while one file gives way to the next. */
	playing = $state(false);
	/** Whether the bar was opened by playing, and not closed since */
	open = $state(false);
	rate = $state(1);
	reciter = $state(0);
	time = $state(0);
	track = $state.raw<Track>();
	hadith = $state.raw<TimedHadith>();
	/** The word being read */
	word = $state.raw<number | null>(null);
	repeat = $state<Repeat | null>(null);
	/** Shown instead of the usual hint until something else happens */
	note = $state('');
	/** Audio of the books opened so far */
	books = $state.raw(new Map<number, BookAudio>());

	/** Called on every step with the word read now, or the next one before the first word of a file */
	onword: (next: number | undefined) => void = () => {};
	onrange: () => void = () => {};
	onstop: () => void = () => {};
	onplay: () => void = () => {};

	#audio: HTMLAudioElement | undefined;
	#next: HTMLAudioElement | undefined;
	#target: number | null = null;
	#ticking = false;
	#indexes = new Map<number, BookIndex>();

	/** The recordings of the chosen reciter, one after another on the same timeline */
	tracks = $derived.by((): Track[] => {
		let at = 0;
		const mine = contents.tree.recordings.filter((row) => row.reciter === this.reciter);
		return [...contents.books.keys()].flatMap((book) =>
			mine
				.filter((row) => row.book === book)
				.map((row) => {
					const track = { ...row, at };
					at += row.duration;
					return track;
				})
		);
	});
	total = $derived.by(() => {
		const last = this.tracks.at(-1);
		return last ? last.at + last.duration : 0;
	});
	ready = $derived(this.tracks.length > 0);
	reciterName = $derived(
		ar(contents.tree.reciters.find((reciter) => reciter.id === this.reciter)?.name ?? '')
	);

	/** Once, when the site opens and the list of recordings is here */
	start() {
		if (this.#audio) return;
		const saved = read<number>('reciter');
		this.reciter =
			contents.tree.reciters.find((reciter) => reciter.id === saved)?.id ??
			contents.tree.reciters[0]?.id ??
			0;
		this.rate = RATES.find((rate) => rate === read<number>('rate')) ?? 1;

		const audio = (this.#audio = new Audio());
		audio.preservesPitch = true;
		audio.addEventListener('timeupdate', () => this.#step()); // It also comes when the page is in the background
		audio.addEventListener('seeked', () => this.#paint());
		audio.addEventListener('ended', () => this.#ended());
		audio.addEventListener('play', () => {
			this.playing = true;
			this.open = true;
			if (!this.#ticking) this.#tick();
		});
		audio.addEventListener('pause', () => {
			// Stopped by the system, as when a call comes in
			if (!audio.ended && this.#target === null && audio.readyState > 1) this.playing = false;
		});
		audio.addEventListener('error', () => this.#fail());
	}

	/* ---------- Books ---------- */

	/** The reader gives every book it opens, so that a book is fetched and indexed once. */
	add(index: BookIndex): BookAudio {
		this.#indexes.set(index.book.id, index);
		const known = this.books.get(index.book.id);
		if (known) return known;
		const tracks = new Map(this.tracks.map((track) => [track.id, track]));
		const audio = new BookAudio(index, tracks);
		this.books = new Map(this.books).set(index.book.id, audio);
		return audio;
	}
	async index(book: number): Promise<BookIndex> {
		const known = this.#indexes.get(book);
		if (known) return known;
		const index = new BookIndex(await getBook(book));
		// A book without numbered words has no audio.
		if (index.book.first) this.add(index);
		else this.#indexes.set(book, index);
		return index;
	}
	async #book(id: number): Promise<BookAudio> {
		return this.books.get(id) ?? this.add(await this.index(id));
	}
	bookOf(word: number): BookAudio | undefined {
		return [...this.books.values()].find((book) => book.index.has(word));
	}
	timeOf = (word: number) => this.bookOf(word)?.times.get(word);

	/* ---------- Clock ---------- */

	get now() {
		return this.#target ?? (this.track ? this.track.at + (this.#audio?.currentTime ?? 0) : 0);
	}
	get started() {
		return !!this.#audio?.src;
	}
	#trackAt(time: number): Track {
		return this.tracks.findLast((track) => track.at <= time + 1e-6) ?? this.tracks[0];
	}

	/** Puts a file in the same audio element, which lets an iPhone go on without another tap. */
	#use(track: Track, seconds: number) {
		const audio = this.#audio!;
		this.track = track;
		this.#target = track.at + seconds;
		audio.src = track.url;
		audio.defaultPlaybackRate = audio.playbackRate = this.rate;
		audio.addEventListener(
			'loadedmetadata',
			() => {
				if (this.track !== track) return;
				audio.playbackRate = this.rate;
				audio.currentTime = (this.#target ?? track.at) - track.at;
				this.#target = null;
				this.#paint();
			},
			{ once: true }
		);
		void this.#book(track.book).then(() => this.#paint());
	}
	#jump(time: number) {
		const audio = this.#audio!;
		const track = this.#trackAt(time);
		if (track === this.track && this.started) {
			if (this.#target !== null) this.#target = time;
			else audio.currentTime = time - track.at;
			return;
		}
		this.#use(track, time - track.at);
		if (this.playing) this.#run();
	}
	/** Where to start when nothing was played yet: the page that is open. Nothing is downloaded. */
	cue(word: number) {
		const { words } = this.bookOf(word) ?? {};
		// The page may begin with words that are not read.
		const timed = words?.find((other) => other.word >= word);
		if (this.started || !timed) return;
		const { track } = timed;
		const isFirst = words!.find((other) => other.track === track) === timed;
		this.track = track;
		this.#target = isFirst ? track.at : timed.start; // With the basmala before a book
		this.#paint();
	}

	#run() {
		this.#audio!.play().catch((cause) => {
			if (cause?.name !== 'AbortError') this.#fail();
		});
	}
	#fail() {
		this.playing = false;
		this.note = 'تعذّر تشغيل الصوت. اضغط مرة أخرى.';
	}

	play() {
		if (!this.ready) return;
		this.note = '';
		const { repeat } = this;
		if (repeat && repeat.done >= repeat.times) {
			repeat.done = repeat.part = repeat.read = 0;
			this.#jump(repeat.parts[0].start);
		} else if (!this.started) this.#jump(this.now);
		if (this.now >= this.total - 0.15) this.#jump(0);
		this.playing = true;
		this.onplay();
		this.#audio!.playbackRate = this.rate;
		this.#run();
	}
	stop() {
		this.playing = false;
		this.#audio?.pause();
		this.onstop();
	}
	toggle = () => (this.playing ? this.stop() : this.play());
	close() {
		this.stop();
		this.open = false;
	}

	seek(time: number) {
		if (!this.ready) return;
		time = Math.max(0, Math.min(time, this.total - 0.05));
		this.note = '';
		const { repeat } = this;
		if (repeat) {
			const i = repeat.parts.findIndex((part) => time < part.end);
			if (time < repeat.parts[0].start - 0.05 || i < 0) {
				this.endRepeat('أُلغي التكرار لأنك خرجت من النطاق');
			} else {
				if (i !== repeat.part || repeat.done >= repeat.times) {
					repeat.part = i;
					repeat.read = 0;
					if (repeat.done >= repeat.times) repeat.done = 0;
				}
				time = Math.max(time, repeat.parts[i].start);
			}
		}
		this.#jump(time);
		this.#paint();
	}
	skip(seconds: number) {
		const time = this.now + seconds;
		this.seek(this.repeat ? Math.max(this.repeat.parts[0].start, time) : time);
	}
	playFrom(word: number) {
		const timed = this.timeOf(word);
		if (!timed) return;
		this.seek(timed.start);
		this.play();
	}
	/** From the first word of a text of the open books that is read */
	playText(id: number) {
		for (const { index, times } of this.books.values()) {
			if (!index.book.texts.some((text) => text.id === id)) continue;
			const [from, to] = index.range('text', id);
			for (let word = from; word <= to; word += 1) {
				if (times.has(word)) return this.playFrom(word);
			}
		}
	}

	/* ---------- Hadiths ---------- */

	#hadithAt(time: number): TimedHadith | undefined {
		const book = this.books.get(this.#trackAt(time)?.book);
		return (
			book?.hadiths.findLast((hadith) => time >= book.times.get(hadith.head)!.start - 0.05) ??
			book?.hadiths[0]
		);
	}
	#goTo(hadith: TimedHadith) {
		const word = this.repeat && !this.repeat.withNames ? hadith.from : hadith.head;
		this.seek(this.timeOf(word)!.start);
	}
	/** Books that have recordings, in the order they are read */
	recorded = $derived([...new Set(this.tracks.map((track) => track.book))]);
	isLast = $derived(
		!!this.hadith &&
			this.hadith.book === this.recorded.at(-1) &&
			this.books.get(this.hadith.book)?.hadiths.at(-1) === this.hadith
	);

	async step(direction: 1 | -1) {
		const time = this.now;
		const here = this.#hadithAt(time);
		if (!here) return;
		if (direction < 0 && time - this.timeOf(here.from)!.start > 3) return this.#goTo(here);
		const list = this.books.get(here.book)!.hadiths;
		const near = list[list.indexOf(here) + direction];
		if (near) return this.#goTo(near);
		const id = this.recorded[this.recorded.indexOf(here.book) + direction];
		if (!id) return this.#goTo(here);
		const book = await this.#book(id);
		const next = direction > 0 ? book.hadiths[0] : book.hadiths.at(-1);
		if (next) this.#goTo(next);
	}

	/* ---------- Repeat ---------- */

	/** Hadith range by book and number, turned into words */
	async rangeOf(from: { book: number; no: number }, to: { book: number; no: number }) {
		const [first, last] = await Promise.all([this.#book(from.book), this.#book(to.book)]);
		return {
			start: first.hadiths.find((hadith) => hadith.no >= from.no) ?? first.hadiths.at(-1)!,
			end: last.hadiths.findLast((hadith) => hadith.no <= to.no) ?? last.hadiths[0]
		};
	}
	async repeatRange({ from, to, books: [first, last], each, times, withNames }: Range) {
		const between = this.recorded.slice(
			this.recorded.indexOf(first),
			this.recorded.indexOf(last) + 1
		);
		const parts: Part[] = [];
		for (const book of await Promise.all(between.map((id) => this.#book(id)))) {
			const add = (a: number, b: number, count: number, no: number) => {
				const words = book.words.filter(
					({ word }) => word >= Math.max(a, from) && word <= Math.min(b, to)
				);
				if (!words.length) return;
				const [start, end] = [words[0], words.at(-1)!];
				parts.push({
					...{ from: start.word, to: end.word, start: start.start, end: end.end },
					times: count,
					no
				});
			};
			for (const { no, head, from: a, to: b } of book.hadiths) {
				// The name of the chapter is read once, whatever the hadith is repeated.
				if (withNames && head < a) add(head, a - 1, 1, no);
				add(a, b, each, no);
			}
		}
		if (!parts.length) return;
		this.repeat = { parts, part: 0, read: 0, done: 0, times, withNames };
		this.note = '';
		this.onrange();
		this.#jump(parts[0].start);
		this.play();
	}
	endRepeat(note = '') {
		this.repeat = null;
		this.note = note;
		this.onrange();
	}
	inRange(word: number) {
		const { repeat } = this;
		return (
			!!repeat?.parts.some((part) => word >= part.from && word <= part.to) &&
			!this.bookOf(word)?.isSilent(word)
		);
	}
	repeatText = $derived.by(() => {
		const { repeat } = this;
		if (!repeat) return '';
		if (repeat.done >= repeat.times) return 'اكتمل التكرار';
		const part = repeat.parts[repeat.part];
		const text: string[] = [];
		if (part.times > 1) {
			text.push(`الحديث ${ar(part.no)}: ${ar(repeat.read + 1)} من ${ar(part.times)}`);
		}
		if (repeat.times === Infinity) text.push(`النطاق: المرة ${ar(repeat.done + 1)}`);
		else if (repeat.times > 1) {
			text.push(`النطاق: ${ar(repeat.done + 1)} من ${ar(repeat.times)}`);
		}
		return text.join('، ') || 'يقرأ النطاق المحدد';
	});

	#advance() {
		const repeat = this.repeat!;
		const part = repeat.parts[repeat.part];
		repeat.read += 1;
		if (repeat.read < part.times) return this.#jump(part.start);
		repeat.read = 0;
		repeat.part += 1;
		if (repeat.part >= repeat.parts.length) {
			repeat.part = 0;
			repeat.done += 1;
		}
		if (repeat.done >= repeat.times) return this.stop();
		const next = repeat.parts[repeat.part].start;
		// The next part follows at once: going on is smoother than jumping to it.
		const follows = repeat.part && next >= this.now - 0.05 && next - this.now < 1;
		if (!follows) this.#jump(next);
	}

	/* ---------- Steps ---------- */

	#endOfPart(): boolean {
		const { repeat } = this;
		if (!repeat || !this.playing || this.#target !== null || repeat.done >= repeat.times) return false;
		if (this.now < repeat.parts[repeat.part].end) return false;
		this.#advance();
		return true;
	}
	#step() {
		this.#endOfPart();
		this.#paint();
		this.#prepareNext();
	}
	#tick = () => {
		this.#endOfPart();
		this.#paint();
		this.#ticking = this.playing;
		if (this.playing) requestAnimationFrame(this.#tick);
	};
	#paint() {
		if (!this.track) return;
		const time = this.now;
		this.time = time;
		this.hadith = this.#hadithAt(time);
		const book = this.books.get(this.track.book);
		if (!book) return;
		const timed = book.at(time);
		let word = timed && timed.track.id === this.#trackAt(time).id ? timed.word : null;
		if (this.repeat && word !== null) {
			const { from, to } = this.repeat.parts[this.repeat.part];
			word = Math.max(from, Math.min(word, to));
		}
		this.word = word;
		this.onword(word ?? book.words.find(({ start }) => start > time)?.word);
	}
	/** The next file is asked for before this one ends, so that there is no gap between them. */
	#prepareNext() {
		const { track } = this;
		if (!track || !this.playing || track.at + track.duration - this.now > 15) return;
		const next = this.tracks[this.tracks.indexOf(track) + 1];
		if (!next || this.#next?.src === next.url) return;
		this.#next ??= new Audio();
		this.#next.preload = 'auto';
		this.#next.src = next.url;
		void this.#book(next.book);
	}
	#ended() {
		if (this.#endOfPart()) {
			if (this.playing) this.#run();
			return;
		}
		const { repeat, track } = this;
		if (!track) return;
		const end = track.at + track.duration;
		if (
			repeat &&
			repeat.done < repeat.times &&
			Math.abs(repeat.parts[repeat.part].end - end) < 0.3
		) {
			this.#advance();
			if (this.playing && this.#target === null) this.#run();
			return;
		}
		const next = this.tracks[this.tracks.indexOf(track) + 1];
		if (next && this.playing) this.#jump(next.at);
		else this.stop();
	}

	setRate(rate: number) {
		this.rate = rate;
		if (this.#audio) this.#audio.defaultPlaybackRate = this.#audio.playbackRate = rate;
		save('rate', rate);
	}
	setReciter(id: number) {
		if (id === this.reciter) return;
		const { word } = this;
		this.stop();
		this.endRepeat();
		this.reciter = id;
		save('reciter', id);
		this.#audio!.removeAttribute('src');
		this.track = undefined;
		const indexes = [...this.#indexes.values()];
		this.books = new Map();
		for (const index of indexes) this.add(index);
		if (word) this.cue(word);
	}
}

export const player = new Player();
