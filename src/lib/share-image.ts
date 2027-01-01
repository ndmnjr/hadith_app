import { ar, escapeHtml } from './arabic.ts';
import * as logo from './logo.ts';
import { contents } from './tree.svelte.ts';
import type { ReaderText, WholeHadith } from './types.ts';
import { volumeName } from './volumes.ts';

// The card of a hadith: a sheet in the shape of the mihrab of the logo, drawn in the browser.
// A long text goes on in more than one image.

const WIDTH = 1080;
const MIN_HEIGHT = 1080;
const MAX_HEIGHT = 1920;
/** From the edge of the image to the sheet, and from its edge to the text */
const SIDE = 48;
const PADDING = 62;
const TEXT_WIDTH = WIDTH - 2 * (SIDE + PADDING);
const FOOTER = 250;
const COLOURS = {
	green: '#12503a',
	ink: '#191919',
	muslim: '#00803a',
	bukhari: '#c80000',
	muted: '#5b6661'
};
const LARGEST = 46;
const SMALLEST = 38;
const LEADING = 1.92;
const SPACE = 0.27;
const PARAGRAPH = 0.35;
const TAKHREEJ = 0.72;

/** A part of a word in one colour, with its width when the font is one pixel high */
interface Piece {
	text: string;
	bold: boolean;
	colour: string;
	small: boolean;
	width: number;
}
type Word = Piece[];
interface Line {
	words: Word[];
	/** Last of its paragraph */
	last: boolean;
}

const font = (size: number, bold = false) =>
	`${bold ? 700 : 400} ${size}px "Kitab Phrases", Kitab, serif`;

function wordsOf({ type, html, takhreej }: ReaderText): Word[] {
	const isNote = type.startsWith('h_');
	const template = document.createElement('template');
	template.innerHTML =
		(type === 'sub' ? '● ' : '') +
		html +
		(isNote && takhreej ? ` <small>[${escapeHtml(takhreej)}]</small>` : '');
	const words: Word[] = [];
	let joined = false;
	const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const node = walker.currentNode as Text;
		const inside = (selector: string) => !!node.parentElement?.closest(selector);
		const small = inside('small');
		const colour = small
			? COLOURS.green
			: isNote
				? COLOURS.bukhari
				: inside('.muslim')
					? COLOURS.muslim
					: inside('.bukhari')
						? COLOURS.bukhari
						: COLOURS.ink;
		for (const text of node.data.split(/(\s+)/)) {
			if (!text) continue;
			if (!text.trim()) {
				joined = false;
				continue;
			}
			const piece: Piece = { text, bold: inside('b'), colour, small, width: 0 };
			if (joined) words.at(-1)!.push(piece);
			else words.push([piece]);
			joined = true;
		}
	}
	return words;
}

const widthOf = (word: Word, size: number) =>
	word.reduce((sum, piece) => sum + piece.width * size, 0);

function layOut(paragraphs: Word[][], size: number): Line[] {
	const lines: Line[] = [];
	for (const words of paragraphs) {
		let line: Word[] = [];
		let width = 0;
		for (const word of words) {
			const wide = widthOf(word, size);
			if (line.length && width + SPACE * size + wide > TEXT_WIDTH) {
				lines.push({ words: line, last: false });
				line = [];
				width = 0;
			}
			width += (line.length ? SPACE * size : 0) + wide;
			line.push(word);
		}
		lines.push({ words: line, last: true });
	}
	return lines;
}
const heightOf = (line: Line, size: number) => size * (LEADING + (line.last ? PARAGRAPH : 0));

function wrap(context: CanvasRenderingContext2D, text: string, width: number): string[] {
	const lines: string[] = [];
	for (const word of text.split(' ')) {
		const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
		if (lines.length && context.measureText(longer).width <= width) lines[lines.length - 1] = longer;
		else lines.push(word);
	}
	return lines;
}

/** The images of one text of a hadith, or of all its narrations */
export async function hadithImages(hadith: WholeHadith, all: boolean): Promise<Blob[]> {
	const asked = hadith.texts.find((text) => text.id === hadith.id)!;
	const texts = all ? hadith.texts : [asked];
	const canvas = document.createElement('canvas');
	const context = canvas.getContext('2d')!;
	await Promise.all(
		[font(40), font(40, true)].map((name) => document.fonts.load(name, 'بَاب ﷺ ﵁'))
	);
	context.direction = 'rtl';

	const paragraphs = texts.map(wordsOf).filter((words) => words.length);
	for (const bold of [false, true]) {
		context.font = font(100, bold);
		for (const piece of paragraphs.flat(2).filter((piece) => piece.bold === bold)) {
			piece.width =
				(context.measureText(piece.text).width / 100) * (piece.small ? TAKHREEJ : 1);
		}
	}

	context.font = font(42, true);
	const chapter = contents.chapterName(hadith.chapter).replace(/\s*\*$/, '');
	const title = wrap(context, chapter, TEXT_WIDTH - 150);
	const header = 205 + title.length * 66;
	const room = MAX_HEIGHT - header - FOOTER;

	let size = LARGEST;
	let lines = layOut(paragraphs, size);
	const height = (some: Line[]) => some.reduce((sum, line) => sum + heightOf(line, size), 0);
	while (size > SMALLEST && height(lines) > room) {
		size -= 2;
		lines = layOut(paragraphs, size);
	}

	const sheets: Line[][] = [[]];
	for (const line of lines) {
		const sheet = sheets.at(-1)!;
		if (sheet.length && height(sheet) + size * LEADING > room) sheets.push([line]);
		else sheet.push(line);
	}

	const book = contents.bookName(hadith.book);
	const page = hadith.from ? `، ص ${ar(all ? hadith.from : (asked.page ?? hadith.from))}` : '';
	const source = `${volumeName(hadith.volume)}، ${book}، الحديث ${ar(asked.no)}${page}`;
	const images: Blob[] = [];
	for (const [i, sheet] of sheets.entries()) {
		const body = height(sheet);
		canvas.width = WIDTH;
		canvas.height = Math.round(Math.max(MIN_HEIGHT, header + body + FOOTER));
		context.direction = 'rtl';
		context.fillStyle = COLOURS.green;
		context.fillRect(0, 0, WIDTH, canvas.height);
		context.fillStyle = '#fff';
		context.fill(mihrab(canvas.height - 136));

		context.textAlign = 'center';
		context.fillStyle = COLOURS.green;
		context.font = font(36);
		context.fillText(book, WIDTH / 2, 158);
		context.font = font(42, true);
		title.forEach((line, j) => context.fillText(line, WIDTH / 2, 224 + j * 66));

		const free = canvas.height - header - FOOTER - body;
		drawLines(context, sheet, size, header + Math.max(0, free / 2) + size * 1.15);

		context.textAlign = 'center';
		context.fillStyle = COLOURS.muted;
		let small = 30;
		context.font = font(small);
		while (context.measureText(source).width > TEXT_WIDTH && small > 20) {
			small -= 1;
			context.font = font(small);
		}
		const part = sheets.length > 1 ? `   (${ar(i + 1)} من ${ar(sheets.length)})` : '';
		context.fillText(source + part, WIDTH / 2, canvas.height - 136 - 34);
		drawLogo(context, canvas.height - 68);
		images.push(
			await new Promise<Blob>((resolve, reject) =>
				canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Empty image'))))
			)
		);
	}
	return images;
}

function drawLines(context: CanvasRenderingContext2D, lines: Line[], size: number, top: number) {
	context.textAlign = 'right';
	let y = top;
	for (const line of lines) {
		const { words, last } = line;
		const width = words.reduce((sum, word) => sum + widthOf(word, size), 0);
		const justified = !last && words.length > 1;
		const space = justified ? (TEXT_WIDTH - width) / (words.length - 1) : SPACE * size;
		let x = WIDTH - SIDE - PADDING;
		for (const word of words) {
			for (const { text, bold, colour, small, width } of word) {
				context.font = font(small ? size * TAKHREEJ : size, bold);
				context.fillStyle = colour;
				context.fillText(text, x, y);
				x -= width * size;
			}
			x -= space;
		}
		y += heightOf(line, size);
	}
}

function mihrab(bottom: number): Path2D {
	const [left, right, middle, top, shoulder, radius] = [SIDE, WIDTH - SIDE, WIDTH / 2, 44, 250, 26];
	const path = new Path2D();
	path.moveTo(left, shoulder);
	path.bezierCurveTo(left, shoulder - 112, middle - 190, top + 58, middle, top);
	path.bezierCurveTo(middle + 190, top + 58, right, shoulder - 112, right, shoulder);
	path.lineTo(right, bottom - radius);
	path.arcTo(right, bottom, right - radius, bottom, radius);
	path.lineTo(left + radius, bottom);
	path.arcTo(left, bottom, left, bottom - radius, radius);
	path.closePath();
	return path;
}

function drawLogo(context: CanvasRenderingContext2D, middle: number) {
	const [markScale, nameScale] = [0.84, 0.27];
	const markWidth = 72 * markScale;
	const width = 1000 * nameScale + 22 + markWidth;
	const draw = (d: string, x: number, y: number, scale: number) => {
		context.save();
		context.translate(x, y);
		context.scale(scale, scale);
		context.fill(new Path2D(d), 'evenodd');
		context.restore();
	};
	context.fillStyle = '#fff';
	draw(logo.name.d, (WIDTH - width) / 2, middle - 172 * nameScale, nameScale);
	draw(
		logo.mark.d,
		(WIDTH + width) / 2 - markWidth - 14 * markScale,
		middle - 50.7 * markScale,
		markScale
	);
}
