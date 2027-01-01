import { knownSize, PAGE_SIZE } from '../page-sizes.ts';
import { read, save } from '../storage.ts';

const KEY = 'page-size';

/** Results in a page of the search and the indexes, as the reader chose on this device */
class PageSize {
	#value = $state(knownSize(read(KEY)));

	get value() {
		return this.#value;
	}
	set value(size: number) {
		this.#value = knownSize(size);
		save(KEY, this.#value);
	}
	/** For the address of results. The usual size is left out. */
	get asked(): number | '' {
		return this.#value === PAGE_SIZE ? '' : this.#value;
	}
}

export const pageSize = new PageSize();
