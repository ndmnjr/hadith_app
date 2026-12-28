import type { BookIndex } from '../reader/book-index.ts';
import type { Recording } from '../types.ts';

/** A recording and its place on the one timeline that runs over all of them */
export interface Track extends Recording {
	at: number;
}

export interface TimedWord {
	word: number;
	start: number;
	end: number;
	track: Track;
}

/** A hadith number with all its narrations */
export interface TimedHadith {
	no: number;
	book: number;
	/** First and last word that is read */
	from: number;
	to: number;
	/** Where it starts when names are read too: at the chapter name before the first hadith of a chapter */
	head: number;
}

/** What is read of a book, and when */
export class BookAudio {
	readonly index: BookIndex;
	/** In the order of time */
	readonly words: TimedWord[];
	readonly hadiths: TimedHadith[] = [];
	readonly times: Map<number, TimedWord>;
	/** Texts that are not read at all, so a range does not colour them */
	readonly silent: [from: number, to: number][] = [];

	constructor(index: BookIndex, tracks: Map<number, Track>) {
		this.index = index;
		this.words = index.book.timings.flatMap(([word, recording, start, end]) => {
			const track = tracks.get(recording);
			return track ? { word, start: track.at + start, end: track.at + end, track } : [];
		});
		this.times = new Map(this.words.map((timed) => [timed.word, timed]));

		const read = [...this.times.keys()].sort((a, b) => a - b);
		let i = 0;
		let chapter = 0;
		let name = read[0];
		let previous = '';
		for (const item of index.items) {
			const [from, to] = index.range(item.type, item.id);
			const start = i;
			while (i < read.length && read[i] <= to) i += 1;
			// The first chapter under a collective heading starts from the heading.
			if (item.type === 'chapter' && chapter && previous !== 'chapter') name = read[start];
			previous = item.type;
			if (item.type !== 'text') continue;
			if (i === start) {
				this.silent.push([from, to]);
				continue;
			}
			const newChapter = item.chapter !== chapter;
			chapter = item.chapter;
			const { no } = item.text!;
			const last = this.hadiths.at(-1);
			if (last?.no === no) last.to = read[i - 1];
			else {
				const head = newChapter ? name : read[start];
				this.hadiths.push({ no, book: index.book.id, from: read[start], to: read[i - 1], head });
			}
		}
	}

	/** The last word that started before a time */
	at(time: number): TimedWord | undefined {
		let low = 0;
		let high = this.words.length - 1;
		let found = -1;
		while (low <= high) {
			const middle = (low + high) >> 1;
			if (this.words[middle].start <= time + 0.03) {
				found = middle;
				low = middle + 1;
			} else high = middle - 1;
		}
		return this.words[found];
	}

	isSilent = (word: number) => this.silent.some(([from, to]) => word >= from && word <= to);
}
