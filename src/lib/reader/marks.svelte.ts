import { read, save } from '../storage.ts';

/** A word of a custom range, with what is shown about it */
export interface Pick {
	word: number;
	text: string;
	page: number;
	book: number;
}
export interface Place {
	book: number;
	no: number;
}
/** The choices of the repeat panel */
export interface RepeatChoice {
	kind: 'hadiths' | 'words';
	from: Place;
	to: Place;
	first?: Pick;
	last?: Pick;
	each: number;
	/** 0 is without end, which JSON has no number for */
	times: number;
	withNames: boolean;
}

export interface Mark {
	id: number;
	name: string;
	hadith?: { id: number; opening: string };
	range?: RepeatChoice;
}

/** «علاماتي»: hadiths and ranges to come back to, on this device only */
class Marks {
	list = $state.raw<Mark[]>([]);
	/** Just deleted, and still shown with «تراجع» */
	removed = $state.raw<Mark | null>(null);
	hadiths = $derived(
		new Set(this.list.filter((mark) => mark !== this.removed).map((mark) => mark.hadith?.id))
	);

	load() {
		this.list = read<Mark[]>('marks') ?? [];
	}
	#save() {
		save(
			'marks',
			this.list.filter((mark) => mark !== this.removed)
		);
	}
	add(mark: Omit<Mark, 'id'>) {
		this.list = [{ ...mark, id: Date.now() }, ...this.list];
		this.#save();
	}
	removeHadith(id: number) {
		this.list = this.list.filter((mark) => mark.hadith?.id !== id);
		this.#save();
	}
	remove(mark: Mark) {
		this.forget();
		this.removed = mark;
		this.#save();
	}
	undo() {
		this.removed = null;
		this.#save();
	}
	/** A deleted mark can no longer be brought back */
	forget() {
		if (!this.removed) return;
		this.list = this.list.filter((mark) => mark !== this.removed);
		this.removed = null;
	}
	rename(mark: Mark, name: string) {
		if (name) this.list = this.list.map((other) => (other === mark ? { ...mark, name } : other));
		this.#save();
	}
}
export const marks = new Marks();

