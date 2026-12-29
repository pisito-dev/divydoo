import type { Look } from './look';

interface Question {
	title: string;
	text: string;
	/** Detalle en líneas, si hace falta ver a qué afecta. */
	lines?: string[];
	/** Lo mismo, cuando cada línea trata de algo con icono y nombre, como un grupo. */
	items?: { look: Look; name: string; text: string }[];
	/** Lo que dice el botón que lo hace: «Borrar gasto», no «Aceptar». */
	action: string;
	/** Por defecto el botón va en rojo. Con false, no borra nada y va en el color normal. */
	danger?: boolean;
	/** Si tarda, se hace sin cerrar la ventana: ahí se ve la espera (`label`) y, si falla, el motivo. */
	run?: { label: string; task: () => Promise<void> };
	/** Algo que decidir antes de seguir. Sale elegida la primera opción. */
	choice?: { label: string; options: { value: string; label: string }[] };
}

let current = $state.raw<Question & { answer: (value?: string) => void }>();

/** Como confirmAction, pero devuelve la opción elegida, o undefined si se cancela. */
export function confirmChoice(question: Question): Promise<string | undefined> {
	current?.answer();
	return new Promise((resolve) => {
		current = {
			...question,
			answer(value) {
				current = undefined;
				resolve(value);
			}
		};
	});
}

/** Pregunta antes de algo delicado o que no se puede deshacer. Devuelve true si se confirma. */
export const confirmAction = async (question: Question) => (await confirmChoice(question)) !== undefined;

export const confirmation = {
	get current() {
		return current;
	}
};
