import { getJson } from '../api.ts';
import { ar, escapeHtml } from '../arabic.ts';
import type { ExportRow } from '../types.ts';
import { excelFile, type Colours } from './export-excel.ts';
import { musnadTable, resultsTable, type Cell, type Medium, type Table } from './export-table.ts';

export type FileType = 'Word' | 'Excel' | 'PDF';

/** The title and the head of a table, and the words that only Muslim or only al-Bukhari has */
const COLOURS: Colours = {
	title: '1F3864',
	head: 'B4C6E7',
	muslim: '00803A',
	bukhari: 'C80000'
};

/** Saves every result to a file. A PDF is saved from the print window. */
export async function exportResults(url: string, type: FileType) {
	// Browsers open a window only while they handle the tap, before the results arrive.
	const page = type === 'PDF' ? window.open('', '_blank') : null;
	if (type === 'PDF' && !page) throw new Error('The window was blocked');
	try {
		const rows = await getJson<ExportRow[]>(url);
		const table = tableOf(rows, url, type === 'Excel' ? 'sheet' : 'paper');
		if (type === 'Excel') download(await excelFile(table, COLOURS), 'hadith-results.xlsx');
		else {
			// The index is printed as in the books.
			const content = rows[0]?.type ? rows : table;
			if (type === 'Word') saveWord(content);
			else await print(page!, content);
		}
	} catch (cause) {
		page?.close();
		throw cause;
	}
}

/** The address of the results says what they are. */
function tableOf(rows: ExportRow[], address: string, medium: Medium): Table {
	const { searchParams } = new URL(address, location.href);
	if (searchParams.get('kind') !== 'musnad') return resultsTable(rows, medium);
	const filtered = ['volume', 'book', 'chapter'].some((level) => searchParams.has(level));
	return musnadTable(rows, Number(searchParams.get('hadiths')), filtered, medium);
}

/** The rows of the index, or a table */
type Content = ExportRow[] | Table;

function saveWord(content: Content) {
	const blob = new Blob([toHtml(content)], { type: 'application/msword;charset=utf-8' });
	download(blob, 'hadith-results.doc');
}

function download(blob: Blob, name: string) {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = name;
	link.click();
	URL.revokeObjectURL(url);
}

async function print(page: Window, content: Content) {
	// The fonts go inside the page, and it is printed only after they are ready.
	page.document.write(toHtml(content, await Promise.all(FONTS.map(({ file }) => dataUrl(file)))));
	page.document.close();
	await Promise.all([...page.document.fonts].map((font) => font.load()));
	page.focus();
	page.print();
}

const FONTS = [
	{ name: 'Kitab', file: 'kitab-base.woff2', weight: 400 },
	{ name: 'Kitab', file: 'kitab-base-bold.woff2', weight: 700 },
	{ name: 'Kitab Phrases', file: 'kitab-phrases.woff2', weight: 400 }
];

async function dataUrl(file: string): Promise<string> {
	const response = await fetch(`/fonts/${file}`);
	if (!response.ok) throw new Error(`${file}: ${response.status}`);
	const bytes = await response.blob();
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(reader.result as string);
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(bytes);
	});
}

/** How many rows, from this one on, go on with the same value */
function runOf<T>(rows: T[], i: number, same: (a: T, b: T) => boolean): number {
	let end = i + 1;
	while (end < rows.length && same(rows[i], rows[end])) end += 1;
	return end - i;
}

/** Word reads one class of an element, so the bold words get a tag of their own */
const boldTags = (html: string) =>
	html.replace(/<span class="(\w+ )?said">([^<]*)<\/span>/g, (_, colour, words) =>
		colour ? `<span class="${colour.trim()}"><b>${words}</b></span>` : `<b>${words}</b>`
	);

/** The index as the books print it: a table for each book, where a chapter and a number are written once */
function indexHtml(rows: ExportRow[]): string {
	const sameBook = (a: ExportRow, b: ExportRow) => a.volume === b.volume && a.book === b.book;
	const sameChapter = (a: ExportRow, b: ExportRow) => a.chapter === b.chapter;
	const sameNumber = (a: ExportRow, b: ExportRow) => sameChapter(a, b) && a.no === b.no;
	const head =
		'<thead><tr><th class="ch">الباب</th><th class="nn">رقم الحديث</th><th class="nr">الراوي ﵁</th><th>طرف الحديث</th></tr></thead>';
	let html = '';
	for (let at = 0; at < rows.length; ) {
		const book = rows.slice(at, at + runOf(rows, at, sameBook));
		if (book[0].volume !== rows[at - 1]?.volume) html += `<h1>${escapeHtml(book[0].volume)}</h1>`;
		html += `<h2>${escapeHtml(book[0].book)}</h2><table class="index" border="1">${head}<tbody>`;
		const once = (i: number, same: typeof sameBook, text: string) =>
			i && same(book[i - 1], book[i])
				? ''
				: `<td rowspan="${runOf(book, i, same)}">${escapeHtml(text)}</td>`;
		book.forEach((row, i) => {
			html += `<tr>${once(i, sameChapter, row.chapter)}${once(i, sameNumber, ar(row.no))}`;
			html += `<td>${escapeHtml(row.narrator ?? '')}</td><td>${boldTags(row.html!)}</td></tr>`;
		});
		html += '</tbody></table>';
		at += book.length;
	}
	return html;
}

/** Word reads the colour of a cell only from here */
const HEAD = ` bgcolor="#${COLOURS.head}"`;
const LOOK: Record<string, string> = { head: HEAD, long: ' class="long"' };

const KEEP = '<p style="margin:0;page-break-after:avoid">';

function tableHtml({ title, columns, rows, blocks }: Table): string {
	const head = columns.map(({ name }) => `<th${HEAD}>${name}</th>`).join('');
	const rowHtml = (cells: Cell[], isLast: boolean) => {
		// Word keeps a row on the page of the one after it only when its paragraphs say so.
		const keep = isLast ? ['', ''] : [KEEP, '</p>'];
		const shown = cells.filter(({ span }) => span);
		const written = shown.map(
			({ text, html, span, look }) =>
				`<td${span > 1 ? ` rowspan="${span}"` : ''}${LOOK[look!] ?? ''}>${keep[0]}${html ? boldTags(html) : escapeHtml(text)}${keep[1]}</td>`
		);
		return `<tr>${written.join('')}</tr>`;
	};
	let at = 0;
	const body = blocks.map((size) => {
		const block = rows.slice(at, (at += size));
		return `<tbody>${block.map((cells, i) => rowHtml(cells, i === size - 1)).join('')}</tbody>`;
	});
	return `<table class="results" border="1"><thead><tr><th class="title" bgcolor="#${COLOURS.title}" colspan="${columns.length}">${title}</th></tr><tr>${head}</tr></thead>${body.join('')}</table>`;
}

function toHtml(content: Content, fonts: string[] = []): string {
	const isIndex = Array.isArray(content);
	const faces = fonts.map(
		(url, i) =>
			`@font-face{font-family:'${FONTS[i].name}';src:url(${url}) format('woff2');font-weight:${FONTS[i].weight}}`
	);
	const css = `
		${faces.join('')}
		body{direction:rtl;font-family:'Kitab Phrases',Kitab,'Traditional Arabic','Times New Roman',serif;line-height:1.8}
		table{width:100%;border-collapse:collapse}
		td,th{border:1px solid #000;padding:4px 6px;text-align:center;vertical-align:middle;line-height:1.7}
		tr,.results tbody{break-inside:avoid}
		.results{print-color-adjust:exact}
		.results .long{text-align:right}
		.results .title{color:#fff;font-size:20px}
		h1,h2{text-align:center;break-after:avoid}
		.index{table-layout:fixed}
		.index td,.index th{padding:2px 5px}
		.index .ch{width:24%}
		.index .nn{width:8%}
		.index .nr{width:15%}
		.muslim{color:#${COLOURS.muslim}}
		.bukhari{color:#${COLOURS.bukhari}}`;
	return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${isIndex ? 'فهرس الأطراف' : content.title}</title><style>${css}</style></head><body>${isIndex ? indexHtml(content) : tableHtml(content)}</body></html>`;
}
