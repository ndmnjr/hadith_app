/** Kind of a row of the hadith table: h_ rows come from the footnotes. */
export type TextType = 'main' | 'sub' | 'part' | 'h_main' | 'h_part';

export interface IntroSection {
	volume: number;
	title: string;
	html: string;
}

export interface TreeChapter {
	id: number;
	book: number;
	name: string;
	/** The collective heading it is under, such as «سورة البقرة» */
	parent?: number;
	/** Printed pages it covers, when they are known */
	from: number | null;
	to: number | null;
}

export interface TreeBook {
	id: number;
	volume: number;
	name: string;
	from: number | null;
	to: number | null;
	/** Hadith numbers, in order */
	numbers: number[];
}

/** Everything the indexes, the filters and the home page need, without the texts themselves. */
export interface Tree {
	/** Open volumes and how many texts each has. The others are shown as «قريبًا». */
	volumes: { id: number; texts: number; hasBenefits: boolean }[];
	books: TreeBook[];
	chapters: TreeChapter[];
	intro: IntroSection[];
	reciters: { id: number; name: string }[];
	recordings: Recording[];
}

export interface Recording {
	id: number;
	reciter: number;
	book: number;
	url: string;
	duration: number;
}

export interface Benefit {
	quote: string;
	text: string;
	/** Numbers of the first and last word of the quotation in the text */
	at?: [from: number, to: number];
}

export interface ReaderText {
	id: number;
	chapter: number;
	/** Hadith number */
	no: number;
	type: TextType;
	html: string;
	/** Its opening words, as in the index */
	opening: string;
	/** Number of its first word. 0 when the volume has no words table. */
	first: number;
	page: number | null;
	takhreej?: string;
	longTakhreej?: string;
	benefits: Benefit[];
}

export interface Meaning {
	from: number;
	to: number;
	text: string;
}

/** Word, recording id, start and end in seconds from the start of the recording */
export type Timing = [word: number, recording: number, start: number, end: number];

export interface ReaderBook {
	id: number;
	volume: number;
	name: string;
	first: number;
	chapters: { id: number; name: string; first: number; isHeading: boolean }[];
	texts: ReaderText[];
	meanings: Meaning[];
	timings: Timing[];
}

export interface PrintedPage {
	page: number;
	src: string;
	width: number;
	height: number;
	/** Place of each word, in percent of the image */
	boxes: [word: number, x: number, y: number, w: number, h: number][];
}

/** A hadith from its main text to the last of its narrations and footnotes */
export interface WholeHadith {
	/** The text that was asked for */
	id: number;
	volume: number;
	book: number;
	chapter: number;
	from: number | null;
	to: number | null;
	texts: ReaderText[];
}

export interface Filters {
	volumes: number[];
	books: number[];
	chapters: number[];
}

/** One text in a list of results */
export interface Hit {
	id: number;
	no: number;
	type: TextType;
	/** Coloured, and shortened around the words searched for */
	html: string;
	volume: number;
	book: number;
	chapter: number;
	page: number | null;
	narrator?: { id: number; name: string };
	/** Only in the index: their names in one line */
	narrators?: string;
}

export interface ChapterHit {
	/** A whole book has no chapter */
	chapter?: number;
	book: number;
	/** The collective heading of the chapter */
	heading?: string;
	html: string;
}

export interface NarratorHit {
	id: number;
	html: string;
	/** Other names that hold the words searched for */
	aliases: string;
	count: number;
}

export type SearchTab = 'all' | 'texts' | 'chapters' | 'narrators' | 'benefits';

export interface SearchResults {
	counts: Record<Exclude<SearchTab, 'all'>, number>;
	texts: Hit[];
	chapters: ChapterHit[];
	narrators: NarratorHit[];
	benefits: Hit[];
}

export interface ListResults {
	total: number;
	/** How many of them are main hadiths. The others follow them, or are parts of narrations. */
	main: number;
	rows: Hit[];
}

export interface NarratorName {
	id: number;
	name: string;
	count: number;
}

export interface NarratorResults {
	id: number;
	name: string;
	aliases: string[];
	bio?: string;
	death?: string;
	musnad?: string;
	source?: string;
	total: number;
	rows: Hit[];
}

export interface MusnadResults {
	/** How many narrators have each number of hadiths */
	bars: { hadiths: number; narrators: number }[];
	/** The chosen number, or the smallest one when it is not there */
	hadiths: number;
	total: number;
	narrators: (NarratorName & { rows: Hit[] })[];
}

/** One line of an exported file */
export interface ExportRow {
	narrator?: string;
	no: number;
	text: string;
	/** Only in the index: what the text is */
	type?: TextType;
	/** Opening words in colour and bold, in the index and the musnad */
	html?: string;
	volume: string;
	book: string;
	chapter: string;
	page: number | null;
}
