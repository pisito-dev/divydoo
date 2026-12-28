interface Question {
	title: string;
	text: string;
	/** Lo que dice el botón que lo hace: «Borrar gasto», no «Aceptar». */
	action: string;
}

let current = $state.raw<Question & { answer: (yes: boolean) => void }>();

/** Pregunta antes de algo que no se puede deshacer. Devuelve true si se confirma. */
export function confirmAction(question: Question): Promise<boolean> {
	current?.answer(false);
	return new Promise((resolve) => {
		current = {
			...question,
			answer(yes) {
				current = undefined;
				resolve(yes);
			}
		};
	});
}

export const confirmation = {
	get current() {
		return current;
	}
};
