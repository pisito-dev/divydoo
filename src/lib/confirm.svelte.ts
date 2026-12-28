interface Question {
	title: string;
	text: string;
	/** Detalle en líneas, si hace falta ver a qué afecta. */
	lines?: string[];
	/** Lo que dice el botón que lo hace: «Borrar gasto», no «Aceptar». */
	action: string;
	/** Por defecto el botón va en rojo. Con false, no borra nada y va en el color normal. */
	danger?: boolean;
}

let current = $state.raw<Question & { answer: (yes: boolean) => void }>();

/** Pregunta antes de algo delicado o que no se puede deshacer. Devuelve true si se confirma. */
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
