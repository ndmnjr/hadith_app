import { ar, count } from '../arabic.ts';
import type { ExportRow } from '../types.ts';
import { KINDS } from './kinds.ts';

/** A table of results, in which cells that follow each other with the same content are one cell */
export interface Table {
	title: string;
	columns: { name: string; width: number }[];
	rows: Cell[][];
	/** How many rows are in each block. A block is not divided over two pages, and no cell goes out of it. */
	blocks: number[];
}
export interface Cell {
	text: string;
	/** The same text in colour */
	html?: string;
	/** Rows that the cell covers. 0 when it is covered by the one above it. */
	span: number;
	/** `head` has the colour of the head, and `long` is a whole text, which is not centred */
	look?: 'head' | 'long';
}

interface Column {
	name: string;
	/** In letters, for Excel */
	width: number;
	text: (row: ExportRow, i: number) => string;
	html?: (row: ExportRow) => string | undefined;
	/** Rows with the same key share a cell. Without it every row has its own. */
	key?: (row: ExportRow, i: number) => string;
	look?: Cell['look'];
}

/** What the file is read as: pages of paper, or one long sheet */
export type Medium = 'paper' | 'sheet';

// A cell shows its words once. In blocks that fit in a page or a screen they are never out of sight.
const OPENINGS = { paper: 5, sheet: 30 };
const WHOLE_TEXTS = { paper: 3, sheet: 15 };
/** Openings that still fit in a page, when they are all of one narrator */
const WHOLE_NARRATOR = { paper: 8, sheet: 30 };

function make(
	title: string,
	columns: Column[],
	rows: ExportRow[],
	blockOf: (i: number) => number
): Table {
	const cells = columns.map(({ text, html, key, look }) => {
		let first: Cell | null = null;
		let last: string | undefined;
		return rows.map((row, i): Cell => {
			const same = key && joined(blockOf(i), key(row, i));
			if (first && same !== undefined && same === last) {
				first.span += 1;
				return { text: '', span: 0, look };
			}
			last = same;
			return (first = { text: text(row, i), html: html?.(row), span: 1, look });
		});
	});
	const blocks: number[] = [];
	rows.forEach((_, i) => {
		if (i && blockOf(i) === blockOf(i - 1)) blocks[blocks.length - 1] += 1;
		else blocks.push(1);
	});
	return {
		title,
		columns: columns.map(({ name, width }) => ({ name, width })),
		rows: rows.map((_, i) => cells.map((column) => column[i])),
		blocks
	};
}

const joined = (...parts: unknown[]) => parts.join('\n');

/** Results of the search, the index and the narrators */
export function resultsTable(rows: ExportRow[], medium: Medium): Table {
	const place = ({ volume, book }: ExportRow) => joined(volume, book);
	const columns: (Column | false)[] = [
		rows.some((row) => row.narrator) && {
			name: 'الراوي',
			width: 20,
			text: (row) => row.narrator ?? '',
			key: (row) => row.narrator ?? ''
		},
		{
			name: 'رقم الحديث',
			width: 11,
			text: (row) => ar(row.no),
			key: (row) => joined(row.volume, row.no)
		},
		rows.some((row) => row.type) && {
			name: 'النوع',
			width: 14,
			text: (row) => KINDS[row.type!] || 'حديث',
			key: (row) => KINDS[row.type!]
		},
		{
			name: 'النص',
			width: 80,
			text: (row) => row.text,
			html: (row) => row.html,
			look: rows[0]?.html ? undefined : 'long'
		},
		{ name: 'المجلد', width: 22, text: (row) => row.volume, key: (row) => row.volume },
		{ name: 'الكتاب', width: 22, text: (row) => row.book, key: place },
		{
			name: 'الباب',
			width: 34,
			text: (row) => row.chapter,
			key: (row) => joined(place(row), row.chapter)
		},
		rows.some((row) => row.page) && {
			name: 'الصفحة',
			width: 9,
			text: (row) => (row.page ? ar(row.page) : ''),
			key: (row) => joined(row.volume, row.page)
		}
	];
	const size = (rows[0]?.html ? OPENINGS : WHOLE_TEXTS)[medium];
	return make(
		'نتائج من دواوين السنة',
		columns.filter((column) => column !== false),
		rows,
		(i) => Math.floor(i / size)
	);
}

const FEW = ['ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];

/** Narrators with the same number of hadiths: each has one cell beside the rows of his hadiths. */
export function musnadTable(
	rows: ExportRow[],
	hadiths: number,
	filtered: boolean,
	medium: Medium
): Table {
	const number = (i: number) => Math.floor(i / hadiths);
	// The hadiths of one narrator are divided into equal parts when they are many.
	const parts =
		hadiths > WHOLE_NARRATOR[medium] ? Math.ceil(hadiths / OPENINGS[medium]) : 1;
	const many = FEW[hadiths - 3] ? `${FEW[hadiths - 3]} أحاديث` : count(hadiths);
	const volume = (row: ExportRow, i: number) => joined(number(i), row.volume);
	const book = (row: ExportRow, i: number) => joined(volume(row, i), row.book);
	return make(
		`الرواة الذين ليس لهم إلا ${many}${filtered ? ' في النطاق المحدد' : ''}`,
		[
			{
				name: 'م',
				width: 6,
				text: (_, i) => ar(number(i) + 1),
				key: (_, i) => String(number(i)),
				look: 'head'
			},
			{
				name: 'الراوي',
				width: 20,
				text: (row) => row.narrator ?? '',
				key: (_, i) => String(number(i))
			},
			{
				name: 'الباب',
				width: 34,
				text: (row) => row.chapter,
				key: (row, i) => joined(book(row, i), row.chapter)
			},
			{
				name: 'طرف الحديث',
				width: 50,
				text: (row) => row.text,
				html: (row) => row.html
			},
			{ name: 'الكتاب', width: 18, text: (row) => row.book, key: book },
			{ name: 'المجلد', width: 22, text: (row) => row.volume, key: volume },
			{ name: 'الصفحة', width: 9, text: (row) => (row.page ? ar(row.page) : '') }
		],
		rows,
		(i) => number(i) * parts + Math.floor(((i % hadiths) * parts) / hadiths)
	);
}
