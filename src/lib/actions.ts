import { goto } from '$app/navigation';
import { getHadith } from './api.ts';
import { ar, plainText, spellPhrases } from './arabic.ts';
import { marks } from './reader/marks.svelte.ts';
import { reader, type Target } from './reader/reader.svelte.ts';
import { toast } from './toast.svelte.ts';
import { contents } from './tree.svelte.ts';
import { ui } from './ui.svelte.ts';
import { volumeName } from './volumes.ts';

const BLOCKED = 'المتصفح منع النسخ هنا.';

async function copy(text: string, done: string) {
	try {
		await navigator.clipboard.writeText(text);
		toast.show(done);
	} catch {
		toast.show(BLOCKED);
	}
}

/** Copies a text with the narrations that follow it, and where it is from */
export async function copyHadith(id: number) {
	const { texts, volume, book } = await getHadith(id);
	const rows = texts.slice(texts.findIndex((text) => text.id === id));
	const lines = rows.map(
		({ html, takhreej }) => plainText(html) + (takhreej ? ` (${takhreej})` : '')
	);
	const source = `[${volumeName(volume)}، ${contents.bookName(book)}، الحديث ${ar(rows[0].no)}]`;
	await copy(
		spellPhrases([...lines, source].join('\n')),
		'نُسخ الحديث مع رواياته ومصدره.'
	);
}

export const copyLink = (id: number) =>
	copy(`${location.origin}/h/${id}`, 'نُسخ رابط الحديث. من يفتحه يصل إلى الحديث نفسه.');

export async function toggleMark(id: number) {
	if (marks.hadiths.has(id)) {
		marks.removeHadith(id);
		toast.show('حُذف الحديث من علاماتك.');
		return;
	}
	const { texts, book } = await getHadith(id);
	const { no, opening } = texts.find((text) => text.id === id)!;
	marks.add({ name: `${contents.bookName(book)}، الحديث ${ar(no)}`, hadith: { id, opening } });
	toast.show('حُفظ الحديث في علاماتك.');
}

/** Opens a place in the books, from any page of the site */
export async function openPlace(target: Target) {
	if (!ui.wide.current) ui.closeAll();
	else ui.popup = ui.panel = null;
	ui.full = null;
	const { volume, view, ...place } = target;
	const [name, value] = Object.entries(place)[0] ?? [];
	const inVolume = volume && volume > 1 ? `volume=${volume}&` : '';
	const href = `/read?${inVolume}${name}=${value}${view ? `&view=${view}` : ''}`;
	// The address of an open page may already be the one asked for.
	if (location.pathname + location.search === href) await reader.open(target);
	else await goto(href, { reset: false });
}
