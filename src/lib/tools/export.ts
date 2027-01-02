import { getJson } from '../api.ts';
import type { ExportRow } from '../types.ts';
import { excelFile, type Colours } from './export-excel.ts';
import { documentHtml, writePages, type Face, type Section } from './export-paper.ts';
import { indexTables, musnadTable, resultsTable, type Table } from './export-table.ts';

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
		const heading = HEADINGS[kindOf(url)];
		if (type === 'Excel') {
			const file = await excelFile(heading, tableOf(rows, url), COLOURS);
			download(file, `${nameOf(heading, rows, url)}.xlsx`);
			return;
		}
		const sections = sectionsOf(rows, url);
		const name = nameOf(heading, rows, url);
		if (type === 'Word') await saveWord(name, heading, sections);
		else await print(page!, name, heading, sections);
	} catch (cause) {
		page?.close();
		throw cause;
	}
}

/** At the start of a file, by what the address of the results says they are */
const HEADINGS: Record<string, string> = {
	search: 'نتائج البحث',
	index: 'فهرس الأطراف',
	narrators: 'أحاديث الرواة',
	musnad: 'مسند الرواة'
};
const kindOf = (address: string) => new URL(address, location.href).searchParams.get('kind')!;

/** The name of a file. The musnad has many, so its name says which narrators it has. */
const nameOf = (heading: string, rows: ExportRow[], address: string) =>
	kindOf(address) === 'musnad' ? tableOf(rows, address).title : heading;

function tableOf(rows: ExportRow[], address: string): Table {
	const { searchParams } = new URL(address, location.href);
	if (kindOf(address) !== 'musnad') return resultsTable(rows);
	const filtered = ['volume', 'book', 'chapter'].some((level) => searchParams.has(level));
	return musnadTable(rows, Number(searchParams.get('hadiths')), filtered);
}

/** The index is printed as in the books, and the others as one table. */
function sectionsOf(rows: ExportRow[], address: string): Section[] {
	if (!rows[0]?.type) return [{ table: tableOf(rows, address) }];
	return indexTables(rows).map(({ volume, table }, i, all) => ({
		table,
		headings: [...(volume === all[i - 1]?.volume ? [] : [volume]), table.title]
	}));
}

async function saveWord(name: string, heading: string, sections: Section[]) {
	// The pages are measured out of sight, because Word cannot write a name again on the next page.
	const frame = document.createElement('iframe');
	frame.style.cssText = 'position:fixed;left:-9999px;width:1000px;height:1000px;visibility:hidden';
	document.body.append(frame);
	try {
		const made = frame.contentDocument!;
		made.write(documentHtml('Word', name, COLOURS));
		made.close();
		writePages(made, 'Word', heading, sections, COLOURS);
		const html = documentHtml('Word', name, COLOURS, made.body.innerHTML);
		download(
			new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' }),
			`${name}.doc`
		);
	} finally {
		frame.remove();
	}
}

function download(blob: Blob, name: string) {
	const url = URL.createObjectURL(blob);
	const link = document.createElement('a');
	link.href = url;
	link.download = name;
	link.click();
	URL.revokeObjectURL(url);
}

async function print(page: Window, name: string, heading: string, sections: Section[]) {
	// The fonts go inside the page, and the lines are measured only after they are ready.
	const faces = await Promise.all(
		FONTS.map(async ({ file, ...font }): Promise<Face> => ({
			...font,
			url: await dataUrl(file)
		}))
	);
	page.document.write(documentHtml('PDF', name, COLOURS, '', faces));
	page.document.close();
	await Promise.all([...page.document.fonts].map((font) => font.load()));
	writePages(page.document, 'PDF', heading, sections, COLOURS);
	// The name that the browser gives to the file
	page.document.title = name;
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
