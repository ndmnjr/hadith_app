import { ar, withoutMarks } from '../arabic.ts';
import { contents } from '../tree.svelte.ts';
import { volumeName } from '../volumes.ts';
import { player } from './player.svelte.ts';

const ARTWORK = [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }];

/**
 * What the lock screen, the notification and the buttons of headphones show and do.
 * The steps of five seconds are left out: an iPhone has room for them or for the hadiths, not both.
 */
export function showOnLockScreen() {
	if (!('mediaSession' in navigator)) return;
	const { mediaSession } = navigator;

	const actions: Partial<Record<MediaSessionAction, MediaSessionActionHandler>> = {
		play: () => player.play(),
		pause: () => player.stop(),
		previoustrack: () => void player.step(-1),
		nexttrack: () => void player.step(1),
		// The bar there is for the file that is playing, as it is in the site.
		seekto: ({ seekTime }) => {
			if (player.track && seekTime !== undefined) player.seek(player.track.at + seekTime);
		}
	};
	for (const [action, handler] of Object.entries(actions)) {
		try {
			mediaSession.setActionHandler(action as MediaSessionAction, handler);
		} catch {
			// An older browser does not know this button.
		}
	}

	const book = $derived(
		player.open && player.track ? contents.books.get(player.track.book) : undefined
	);
	const title = $derived(
		[withoutMarks(book?.name ?? ''), player.hadith && `الحديث ${ar(player.hadith.no)}`]
			.filter(Boolean)
			.join('، ')
	);
	$effect(() => {
		mediaSession.metadata = book
			? new MediaMetadata({
					title,
					artist: volumeName(book.volume), // The second line, which every phone shows
					album: 'دواوين السنة',
					artwork: ARTWORK
				})
			: null;
	});
	$effect(() => {
		mediaSession.playbackState = player.playing ? 'playing' : player.open ? 'paused' : 'none';
	});
}
