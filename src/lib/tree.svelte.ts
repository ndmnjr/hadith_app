import type { Tree, TreeBook, TreeChapter } from './types.ts';

export interface BookEntry extends TreeBook {
	chapters: TreeChapter[];
}

/** Books and chapters of the open volumes, loaded once by the layout of the site. */
class Contents {
	tree = $state.raw<Tree>({
		volumes: [],
		books: [],
		chapters: [],
		intro: [],
		reciters: [],
		recordings: []
	});
	books = $derived.by(() => {
		const books = new Map<number, BookEntry>(
			this.tree.books.map((book) => [book.id, { ...book, chapters: [] }])
		);
		for (const chapter of this.tree.chapters) books.get(chapter.book)?.chapters.push(chapter);
		return books;
	});
	chapters = $derived(new Map(this.tree.chapters.map((chapter) => [chapter.id, chapter])));

	volume(id: number) {
		return this.tree.volumes.find((volume) => volume.id === id);
	}
	booksOf(volume: number): BookEntry[] {
		return [...this.books.values()].filter((book) => book.volume === volume);
	}
	bookName(id: number) {
		return this.books.get(id)?.name ?? '';
	}
	chapterName(id: number) {
		return this.chapters.get(id)?.name ?? '';
	}
}

export const contents = new Contents();
