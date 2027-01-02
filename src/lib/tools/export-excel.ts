import { escapeHtml } from '../arabic.ts';
import { spansOf, type Heading, type Table } from './export-table.ts';

// The file is written here, because the library that reads and packs such files cannot write colours.

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** Places in the list of cell styles below */
/** Of the whole file */
const NAME = 6;
const TITLE = 1;
const HEADING = 2;
const CELL = 3;
/** By the look of the cell */
const LOOK: Record<string, number> = { head: 4, long: 5 };

export type Colours = Record<'title' | 'head' | 'muslim' | 'bukhari', string>;

const styles = ({ title, head }: Colours) => {
	const fill = (colour: string) =>
		`<fill><patternFill patternType="solid"><fgColor rgb="FF${colour}"/></patternFill></fill>`;
	const line = (name: string) => `<${name} style="thin"><color rgb="FF000000"/></${name}>`;
	const style = (font: number, filled: number, side = 'center') =>
		`<xf fontId="${font}" fillId="${filled}" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${side}" vertical="center" wrapText="1" readingOrder="2"/></xf>`;
	return `<styleSheet xmlns="${MAIN}"><fonts count="4"><font><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="22"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill(title)}${fill(head)}</fills><borders count="2"><border/><border>${['left', 'right', 'top', 'bottom'].map(line).join('')}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="7"><xf/>${style(1, 2)}${style(2, 3)}${style(0, 0)}${style(0, 3)}${style(0, 0, 'right')}<xf fontId="3" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
};

const words = (text: string) => `<t xml:space="preserve">${escapeHtml(text)}</t>`;

/** The words of a text as Excel writes them, each part with its colour */
function runs(html: string, colours: Colours): string {
	const parts = html.matchAll(/<span class="([\w ]+)">([^<]*)<\/span>|([^<]+)/g);
	return Array.from(parts, ([, names = '', inside, outside]) => {
		const name = names.split(' ').find((one) => one === 'muslim' || one === 'bukhari');
		const colour = name ? colours[name] : '000000';
		const font = `<rPr>${names.includes('said') ? '<b/>' : ''}<sz val="12"/><color rgb="FF${colour}"/><rFont val="Calibri"/></rPr>`;
		return `<r>${font}<t xml:space="preserve">${inside ?? outside}</t></r>`;
	}).join('');
}

/** The title of the file, and under it its scope in smaller letters */
const headingRuns = ({ title, scope }: Heading) =>
	[title, ...scope]
		.map((line, i) => {
			const font = i ? '<sz val="12"/>' : '<b/><sz val="22"/>';
			return `<r><rPr>${font}<rFont val="Calibri"/></rPr>${words(i ? `\n${line}` : line)}</r>`;
		})
		.join('');

const letter = (column: number) => String.fromCharCode(65 + column);

function sheet(heading: Heading, { title, columns, rows }: Table, colours: Colours): string {
	const cell = (row: number, column: number, style: number, content = '') =>
		content
			? `<c r="${letter(column)}${row}" s="${style}" t="inlineStr"><is>${content}</is></c>`
			: `<c r="${letter(column)}${row}" s="${style}"/>`;
	const end = letter(columns.length - 1);
	const merged = [`A1:${end}1`, `A2:${end}2`];
	const spans = spansOf(rows);
	// Excel does not fit the height of joined cells to their words, and allows 409 points at most.
	const across = columns.reduce((sum, { width }) => sum + width, 0);
	const lines = heading.scope.reduce((sum, line) => sum + Math.ceil(line.length / across), 0);
	const long = Math.ceil((heading.title.length * 2) / across);
	const height = Math.min(409, 12 + long * 30 + lines * 18);
	const body = rows.map((cells, i) => {
		const at = i + 4;
		const made = cells.map(({ text, html }, column) => {
			const span = spans[i][column];
			const { look } = columns[column];
			if (span > 1) merged.push(`${letter(column)}${at}:${letter(column)}${at + span - 1}`);
			const content = span ? (html ? runs(html, colours) : words(text)) : '';
			return cell(at, column, LOOK[look!] ?? CELL, content);
		});
		return `<row r="${at}">${made.join('')}</row>`;
	});
	const first = columns.map((_, i) => cell(2, i, TITLE, i ? '' : words(title))).join('');
	const second = columns.map(({ name }, i) => cell(3, i, HEADING, words(name))).join('');
	const widths = columns.map(
		({ width }, i) => `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`
	);
	return `<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.join('')}</cols><sheetData><row r="1" ht="${height}" customHeight="1">${cell(1, 0, NAME, headingRuns(heading))}</row><row r="2" ht="30" customHeight="1">${first}</row><row r="3">${second}</row>${body.join('')}</sheetData><mergeCells count="${merged.length}">${merged.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
}

export async function excelFile(heading: Heading, table: Table, colours: Colours): Promise<Blob> {
	const { CFB } = await import('xlsx');
	const files = {
		'[Content_Types].xml': `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/></Types>`,
		'_rels/.rels': `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
		'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}"><bookViews><workbookView/></bookViews><sheets><sheet name="النتائج" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'النتائج'!$2:$3</definedName></definedNames></workbook>`,
		'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OFFICE}/styles" Target="styles.xml"/></Relationships>`,
		'xl/styles.xml': styles(colours),
		'xl/worksheets/sheet1.xml': sheet(heading, table, colours)
	};
	const zip = CFB.utils.cfb_new({ root: 'R' } as never);
	for (const [name, xml] of Object.entries(files)) {
		CFB.utils.cfb_add(zip, `/${name}`, new TextEncoder().encode(HEAD + xml));
	}
	const made = CFB.write(zip, {
		type: 'array',
		fileType: 'zip',
		compression: true
	});
	return new Blob([new Uint8Array(made as ArrayBuffer)], {
		type: `${TYPE}.sheet`
	});
}
