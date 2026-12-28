interface Toast {
	text: string;
	undo?: () => unknown;
}

let current = $state.raw<Toast>();
let timer: ReturnType<typeof setTimeout>;

/** Aviso breve, con opción de deshacer si hace falta. Solo hay uno a la vez. */
export const toast = {
	get current() {
		return current;
	},
	show(text: string, undo?: () => unknown) {
		clearTimeout(timer);
		current = { text, undo };
		timer = setTimeout(toast.hide, 7000);
	},
	async undo() {
		const undo = current?.undo;
		toast.hide();
		await undo?.();
	},
	hide() {
		clearTimeout(timer);
		current = undefined;
	}
};
