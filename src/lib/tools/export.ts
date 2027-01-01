import { getJson } from '../api.ts';
import { ar, escapeHtml } from '../arabic.ts';
import type { ExportRow } from '../types.ts';
import { KINDS } from './kinds.ts';

export type FileType = 'Word' | 'Excel' | 'PDF';

const TEXT = 'النص';
const TITLE = 'نتائج من دواوين السنة';

function table(rows: ExportRow[]): Row[] {
	const withNarrator = rows.some((row) => row.narrator);
	const withPage = rows.some((row) => row.page);
	return rows.map((row) => ({
		...(withNarrator && { الراوي: row.narrator ?? '' }),
		'رقم الحديث': ar(row.no),
		...(row.type && { النوع: KINDS[row.type] || 'حديث' }),
		[TEXT]: row.text,
		المجلد: row.volume,
		الكتاب: row.book,
		الباب: row.chapter,
		...(withPage && { الصفحة: row.page ? ar(row.page) : '' })
	}));
}

/** Saves every result to a file. A PDF is saved from the print window. */
export async function exportResults(url: string, type: FileType) {
	// Browsers open a window only while they handle the tap, before the results arrive.
	const page = type === 'PDF' ? window.open('', '_blank') : null;
	if (type === 'PDF' && !page) throw new Error('The window was blocked');
	try {
		const rows = await getJson<ExportRow[]>(url);
		if (type === 'Excel') await saveExcel(rows);
		else if (type === 'Word') saveWord(rows);
		else await print(page!, rows);
	} catch (cause) {
		page?.close();
		throw cause;
	}
}

type Row = Record<string, string>;

const COLOURS: Record<string, string> = { muslim: '00803A', bukhari: 'C80000' };

async function saveExcel(results: ExportRow[]) {
	const XLSX = await import('xlsx');
	// The library cannot colour words, so a coloured text is a number in braces until the file is made.
	const rows = table(results).map((row, i) => (results[i].html ? { ...row, [TEXT]: `{${i}}` } : row));
	const sheet = XLSX.utils.json_to_sheet(rows);
	const book = XLSX.utils.book_new();
	book.Workbook = { Views: [{ RTL: true }] };
	XLSX.utils.book_append_sheet(book, sheet, 'النتائج');
	const made = XLSX.write(book, { type: 'array', bookSST: true, compression: true });

	const zip = XLSX.CFB.read(new Uint8Array(made), { type: 'array' });
	const strings = XLSX.CFB.find(zip, '/xl/sharedStrings.xml')!;
	const xml = new TextDecoder().decode(Uint8Array.from(strings.content));
	strings.content = new TextEncoder().encode(
		xml.replace(/<t(?: [^>]*)?>\{(\d+)\}<\/t>/g, (_, i) => excelRuns(results[i].html!))
	) as never;
	strings.size = strings.content.length;
	const file = XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true });
	download(
		new Blob([new Uint8Array(file as ArrayBuffer)], {
			type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
		}),
		'hadith-results.xlsx'
	);
}

/** The words of a text as Excel writes them, each part with its colour */
function excelRuns(html: string): string {
	const parts = html.matchAll(/<span class="([\w ]+)">([^<]*)<\/span>|([^<]+)/g);
	return Array.from(parts, ([, names = '', inside, outside]) => {
		const name = names.split(' ').find((one) => COLOURS[one]);
		const colour = name ? `<color rgb="FF${COLOURS[name]}"/>` : '<color theme="1"/>';
		const font = `<rPr>${names.includes('said') ? '<b/>' : ''}<sz val="12"/>${colour}<rFont val="Calibri"/></rPr>`;
		return `<r>${font}<t xml:space="preserve">${inside ?? outside}</t></r>`;
	}).join('');
}

function saveWord(rows: ExportRow[]) {
	const blob = new Blob([toHtml(rows)], { type: 'application/msword;charset=utf-8' });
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

async function print(page: Window, rows: ExportRow[]) {
	// The fonts go inside the page, and it is printed only after they are ready.
	page.document.write(toHtml(rows, await Promise.all(FONTS.map(({ file }) => dataUrl(file)))));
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

function tableHtml(results: ExportRow[]): string {
	const rows = table(results);
	const names = Object.keys(rows[0] ?? {});
	const head = names.map((name) => `<th>${name}</th>`).join('');
	const body = rows
		.map((row) => `<tr>${names.map((name) => `<td>${escapeHtml(row[name])}</td>`).join('')}</tr>`)
		.join('');
	return `<h1>${TITLE}</h1><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function toHtml(rows: ExportRow[], fonts: string[] = []): string {
	const isIndex = !!rows[0]?.html;
	const faces = fonts.map(
		(url, i) =>
			`@font-face{font-family:'${FONTS[i].name}';src:url(${url}) format('woff2');font-weight:${FONTS[i].weight}}`
	);
	const css = `
		${faces.join('')}
		body{direction:rtl;font-family:'Kitab Phrases',Kitab,'Traditional Arabic','Times New Roman',serif;line-height:1.8}
		table{width:100%;border-collapse:collapse}
		td,th{border:1px solid #bbb;padding:6px;text-align:right;vertical-align:top}
		th{background:#f1f1ee}
		tr{break-inside:avoid}
		h1,h2{text-align:center;break-after:avoid}
		.index{table-layout:fixed}
		.index td,.index th{border-color:#000;text-align:center;vertical-align:middle;padding:2px 5px;line-height:1.7}
		.index th{background:none}
		.index .ch{width:24%}
		.index .nn{width:8%}
		.index .nr{width:15%}
		.muslim{color:#${COLOURS.muslim}}
		.bukhari{color:#${COLOURS.bukhari}}`;
	return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${isIndex ? 'فهرس الأطراف' : TITLE}</title><style>${css}</style></head><body>${isIndex ? indexHtml(rows) : tableHtml(rows)}</body></html>`;
}
