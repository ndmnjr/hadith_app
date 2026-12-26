import { plainText } from '#lib/arabic.ts';
import { found } from '#lib/server/api.ts';
import { getLibrary } from '#lib/server/library.ts';
import { getWholeHadith } from '#lib/server/reading.ts';
import { volumeName } from '#lib/volumes.ts';

/** The link of a hadith. Its words are in the page itself, for the previews that apps show of a link. */
export async function load({ params, setHeaders }) {
	const hadith = found(await getWholeHadith(params.id));
	const { books } = await getLibrary();
	const text = hadith.texts.find(({ id }) => id === params.id)!;
	setHeaders({ 'cache-control': 'public, max-age=60, s-maxage=3600' });
	return {
		id: params.id,
		title: `${books.get(hadith.book)!.name}، الحديث ${text.no}`,
		volume: volumeName(hadith.volume),
		text: plainText(text.html)
	};
}
