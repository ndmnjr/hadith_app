/** Digits as they are written in the site: ١٢٫٥ */
export const ar = (value: number | string) =>
	String(value)
		.replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)])
		.replace('.', '٫');

/** A number typed with Arabic or Latin digits. NaN when it is not a number. */
export const toNumber = (text: string) =>
	Number(text.trim().replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 1632)));

/** A noun after one, two, three to ten, and more */
export type Forms = [one: string, two: string, few: string, many: string];

/** A count with its noun: حديث واحد، حديثان، ٣ أحاديث، ١١ حديثًا */
export function count(
	n: number,
	[one, two, few, many]: Forms = ['حديث واحد', 'حديثان', 'أحاديث', 'حديثًا']
): string {
	if (n === 1) return one;
	if (n === 2) return two;
	return `${ar(n)} ${n % 100 > 2 && n % 100 < 11 ? few : many}`;
}
export const NARRATORS: Forms = ['راوٍ واحد', 'راويان', 'رواة', 'راويًا'];
export const NARRATIONS: Forms = ['رواية واحدة', 'روايتان', 'روايات', 'رواية'];
export const IMAGES: Forms = ['صورة واحدة', 'صورتين', 'صور', 'صورة'];

const SAME_LETTER: Record<string, string> = {
	أ: 'ا',
	إ: 'ا',
	آ: 'ا',
	ٱ: 'ا',
	ى: 'ي',
	ی: 'ي',
	ة: 'ه',
	ؤ: 'و',
	ئ: 'ي',
	ک: 'ك',
	// One sign in volume 2, two words in volume 1: a search for either finds both.
	'﷿': 'عز وجل'
};
const MARK = /[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/;
/** The text without tashkeel, to put a name inside a sentence: its last vowel would be wrong there */
export const withoutMarks = (text: string) => text.replace(new RegExp(MARK, 'g'), '');
const LETTER = /[\u0621-\u064Aﷺ﵀﵁﵂﵃﵄﵇﵈﵉]/;

export interface Searchable {
	/** Text without tashkeel or punctuation, and one shape for letters that are often interchanged */
	bare: string;
	/** Place of every character of `bare` in the original text */
	at: number[];
}

export function searchable(text: string): Searchable {
	let bare = '';
	const at: number[] = [];
	for (let i = 0; i < text.length; i += 1) {
		if (MARK.test(text[i])) continue;
		const letter = SAME_LETTER[text[i]] ?? (LETTER.test(text[i]) ? text[i] : ' ');
		if (letter === ' ' && (!bare || bare.endsWith(' '))) continue;
		for (const char of letter) {
			bare += char;
			at.push(i);
		}
	}
	return { bare, at };
}
export const bareText = (text: string) => searchable(text).bare.trim();

/** Phrases that are one character in the site's font, which other programs may not show. */
const PHRASES: Record<string, string> = {
	'\uFD40': 'رَحِمَهُ اللَّهُ',
	'\uFD41': 'رَضِيَ اللَّهُ عَنْهُ',
	'\uFD42': 'رَضِيَ اللَّهُ عَنْهَا',
	'\uFD43': 'رَضِيَ اللَّهُ عَنْهُمْ',
	'\uFD44': 'رَضِيَ اللَّهُ عَنْهُمَا',
	'\uFD45': 'رَضِيَ اللَّهُ عَنْهُنَّ',
	'\uFD47': 'عَلَيْهِ السَّلَامُ',
	'\uFD48': 'عَلَيْهِمُ السَّلَامُ',
	'\uFD49': 'عَلَيْهِمَا السَّلَامُ',
	'\uFD4A': 'عَلَيْهِ الصَّلَاةُ وَالسَّلَامُ',
	'\uFD4D': 'عَلَيْهَا السَّلَامُ',
	'\uFD4E': 'تَبَارَكَ وَتَعَالَى',
	'\uFD4F': 'رَحِمَهُمُ اللَّهُ',
	'\uFDFF': 'عَزَّ وَجَلَّ'
};
export const PHRASE = /[\uFD40-\uFD4F\uFDFF]/;
export const spellPhrases = (text: string) =>
	text.replace(/[\uFD40-\uFD4F\uFDFF]/g, (sign) => PHRASES[sign] ?? sign);

/** Each phrase as it is typed in a search, and its sign. The longest come first: عنهما before عنهم. */
const SIGNS = Object.entries({ ...PHRASES, ﷺ: 'صلى الله عليه وسلم' })
	.filter(([sign]) => LETTER.test(sign))
	.map(([sign, phrase]) => ({ sign, phrase: bareText(phrase) }))
	.sort((a, b) => b.phrase.length - a.phrase.length);

/**
 * What to look for in the hadiths: the query with its phrases as signs, and with them in words.
 * The texts have the signs, but for a few where the words are written out.
 */
export function queryForms(query: string): string[] {
	const bare = bareText(query).replace('عليه و سلم', 'عليه وسلم');
	let signs = ` ${bare} `;
	let words = bare;
	for (const { sign, phrase } of SIGNS) {
		signs = signs.replaceAll(` ${phrase} `, ` ${sign} `);
		words = words.replaceAll(sign, phrase);
	}
	return [...new Set([signs.trim(), words])].filter(Boolean);
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => ENTITIES[char]);
export const decodeHtml = (html: string) =>
	html
		.replace(/&nbsp;/g, ' ')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&quot;/g, '"')
		.replace(/&amp;/g, '&');
export const plainText = (html: string) => decodeHtml(html.replace(/<[^>]*>/g, ''));
export const withoutBrackets = (quote: string) => quote.replace(/^\(|\)$/g, '');
