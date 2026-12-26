class Toast {
	text = $state('');
	#timer: ReturnType<typeof setTimeout> | undefined;

	show(text: string) {
		this.text = text;
		clearTimeout(this.#timer);
		this.#timer = setTimeout(() => (this.text = ''), 3600);
	}
}
export const toast = new Toast();
