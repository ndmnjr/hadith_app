import { ar, count } from '../arabic.ts';
import type { ExportRow } from '../types.ts';
import { KINDS } from './kinds.ts';

/** A table of results, in which cells that follow each other with the same content become one cell */
export interface Table {
	title: string;
	columns: Pick<Column, 'name' | 'width' | 'share' | 'look'>[];
	rows: Cell[][];
}
/** What a file starts with */
export interface Heading {
	title: string;
	/** The filters that were chosen, one on each line */
	scope: string[];
}
export interface Cell {
	text: string;
	/** The same text in colour */
	html?: string;
	/** Cells with the same key share one place. Without it every row has its own. */
	key?: string;
}

interface Column {
	name: string;
	/** In letters, for Excel */
	width: number;
	/** Part of the width of a page, beside the shares of the other columns */
	share: number;
	/** `head` has the colour of the head, and `long` is a whole text, which is not centred */
	look?: 'head' | 'long';
	text: (row: ExportRow, i: number) => string;
	html?: (row: ExportRow) => string | undefined;
	key?: (row: ExportRow, i: number) => string;
}

const make = (title: string, columns: Column[], rows: ExportRow[]): Table => ({
	title,
	columns,
	rows: rows.map((row, i) =>
		columns.map(({ text, html, key }) => ({
			text: text(row, i),
			html: html?.(row),
			key: key?.(row, i)
		}))
	)
});

/** How many rows each cell covers: 0 when the one above it covers it. Nothing goes out of the rows given. */
export function spansOf(rows: Cell[][]): number[][] {
	const spans = rows.map((cells) => cells.map(() => 1));
	for (let column = 0; column < (rows[0]?.length ?? 0); column += 1) {
		let first = 0;
		for (let i = 1; i < rows.length; i += 1) {
			const { key } = rows[i][column];
			if (key !== undefined && key === rows[i - 1][column].key) {
				spans[first][column] += 1;
				spans[i][column] = 0;
			} else first = i;
		}
	}
	return spans;
}

const joined = (...parts: unknown[]) => parts.join('\n');

/** Results of the search, the index and the narrators */
export function resultsTable(rows: ExportRow[]): Table {
	const place = ({ volume, book }: ExportRow) => joined(volume, book);
	const columns: (Column | false)[] = [
		rows.some((row) => row.narrator) && {
			name: 'الراوي',
			width: 20,
			share: 11,
			text: (row) => row.narrator ?? '',
			key: (row) => row.narrator ?? ''
		},
		{
			name: 'رقم الحديث',
			width: 11,
			share: 10,
			text: (row) => ar(row.no),
			key: (row) => joined(row.volume, row.no)
		},
		rows.some((row) => row.type) && {
			name: 'النوع',
			width: 14,
			share: 8,
			text: (row) => KINDS[row.type!] || 'حديث',
			key: (row) => KINDS[row.type!]
		},
		{
			name: 'النص',
			width: 80,
			share: 40,
			text: (row) => row.text,
			html: (row) => row.html,
			look: rows[0]?.html ? undefined : 'long'
		},
		{
			name: 'المجلد',
			width: 22,
			share: 11,
			text: (row) => row.volume,
			key: (row) => row.volume
		},
		{
			name: 'الكتاب',
			width: 22,
			share: 10,
			text: (row) => row.book,
			key: place
		},
		{
			name: 'الباب',
			width: 34,
			share: 13,
			text: (row) => row.chapter,
			key: (row) => joined(place(row), row.chapter)
		},
		rows.some((row) => row.page) && {
			name: 'الصفحة',
			width: 9,
			share: 8,
			text: (row) => (row.page ? ar(row.page) : ''),
			key: (row) => joined(row.volume, row.page)
		}
	];
	return make(
		'نتائج من دواوين السنة',
		columns.filter((column) => column !== false),
		rows
	);
}

const FEW = ['ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];

/** Narrators with the same number of hadiths: each has one cell beside the rows of his hadiths. */
export function musnadTable(rows: ExportRow[], hadiths: number, filtered: boolean): Table {
	const number = (i: number) => Math.floor(i / hadiths);
	const many = FEW[hadiths - 3] ? `${FEW[hadiths - 3]} أحاديث` : count(hadiths);
	const volume = (row: ExportRow, i: number) => joined(number(i), row.volume);
	const book = (row: ExportRow, i: number) => joined(volume(row, i), row.book);
	return make(
		`الرواة الذين لهم ${many}${filtered ? ' في النطاق المحدد' : ''}`,
		[
			{
				name: 'م',
				width: 6,
				share: 5,
				text: (_, i) => ar(number(i) + 1),
				key: (_, i) => String(number(i)),
				look: 'head'
			},
			{
				name: 'الراوي',
				width: 20,
				share: 13,
				text: (row) => row.narrator ?? '',
				key: (_, i) => String(number(i))
			},
			{
				name: 'الباب',
				width: 34,
				share: 22,
				text: (row) => row.chapter,
				key: (row, i) => joined(book(row, i), row.chapter)
			},
			{
				name: 'طرف الحديث',
				width: 50,
				share: 29,
				text: (row) => row.text,
				html: (row) => row.html
			},
			{
				name: 'الكتاب',
				width: 18,
				share: 12,
				text: (row) => row.book,
				key: book
			},
			{
				name: 'المجلد',
				width: 22,
				share: 11,
				text: (row) => row.volume,
				key: volume
			},
			{
				name: 'الصفحة',
				width: 9,
				share: 8,
				text: (row) => (row.page ? ar(row.page) : '')
			}
		],
		rows
	);
}

/** The index as the books print it: a table for each book, where a chapter and a number are written once */
export function indexTables(rows: ExportRow[]): { volume: string; table: Table }[] {
	const columns: Column[] = [
		{
			name: 'الباب',
			width: 34,
			share: 24,
			text: (row) => row.chapter,
			key: (row) => row.chapter
		},
		{
			name: 'رقم الحديث',
			width: 11,
			share: 10,
			text: (row) => ar(row.no),
			key: (row) => joined(row.chapter, row.no)
		},
		{
			name: 'الراوي ﵁',
			width: 20,
			share: 15,
			text: (row) => row.narrator ?? ''
		},
		{
			name: 'طرف الحديث',
			width: 50,
			share: 51,
			text: (row) => row.text,
			html: (row) => row.html
		}
	];
	const books: ExportRow[][] = [];
	for (const row of rows) {
		const last = books.at(-1)?.[0];
		if (last?.volume === row.volume && last.book === row.book) books.at(-1)!.push(row);
		else books.push([row]);
	}
	return books.map((book) => ({
		volume: book[0].volume,
		table: make(book[0].book, columns, book)
	}));
}
