import { ar, count, withoutMarks } from '../arabic.ts';
import type { ExportRow } from '../types.ts';
import { KINDS } from './kinds.ts';

/** A table of results, in which cells that follow each other with the same content are one cell */
export interface Table {
	title: string;
	columns: { name: string; width: number }[];
	rows: Cell[][];
	/** How many rows, one after another, stay together on a page of a PDF. No cell covers rows of two groups. */
	group?: number;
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

// A cell over many pages or screens shows its words on one of them only, so it is written again after
// some rows.
const OPENINGS = { paper: 10, sheet: 30 };
const WHOLE_TEXTS = { paper: 4, sheet: 15 };
/** Hadiths of one narrator that are not divided */
const SMALL_GROUP = 14;

function make(title: string, columns: Column[], rows: ExportRow[], most: number, group?: number): Table {
	const cells = columns.map(({ text, html, key, look }) => {
		let first: Cell | null = null;
		let last: string | undefined;
		return rows.map((row, i): Cell => {
			const same = key?.(row, i);
			if (first && same !== undefined && same === last && first.span < most) {
				first.span += 1;
				return { text: '', span: 0, look };
			}
			last = same;
			return (first = { text: text(row, i), html: html?.(row), span: 1, look });
		});
	});
	return {
		title,
		columns: columns.map(({ name, width }) => ({ name, width })),
		rows: rows.map((_, i) => cells.map((column) => column[i])),
		group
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
	return make(
		'نتائج من دواوين السنة',
		columns.filter((column) => column !== false),
		rows,
		(rows[0]?.html ? OPENINGS : WHOLE_TEXTS)[medium]
	);
}

const FEW = ['ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];

/** «كتاب الإيمان» under the head «الكتاب» is only «الإيمان». */
const nameAfter = (word: string, name: string) =>
	withoutMarks(name).replace(new RegExp(`^${word}\\s*:?\\s+(?=\\S)`), '');

/** Narrators with the same number of hadiths: each has one cell beside the rows of his hadiths. */
export function musnadTable(
	rows: ExportRow[],
	hadiths: number,
	filtered: boolean,
	medium: Medium
): Table {
	const number = (i: number) => Math.floor(i / hadiths);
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
				text: (row) => nameAfter('باب', row.chapter),
				key: (row, i) => joined(book(row, i), row.chapter)
			},
			{
				name: 'طرف الحديث',
				width: 50,
				text: (row) => row.text,
				html: (row) => row.html
			},
			{ name: 'الكتاب', width: 18, text: (row) => nameAfter('كتاب', row.book), key: book },
			{ name: 'المجلد', width: 22, text: (row) => row.volume, key: volume },
			{ name: 'الصفحة', width: 9, text: (row) => (row.page ? ar(row.page) : '') }
		],
		rows,
		hadiths <= SMALL_GROUP ? hadiths : OPENINGS[medium],
		hadiths <= SMALL_GROUP ? hadiths : undefined
	);
}
