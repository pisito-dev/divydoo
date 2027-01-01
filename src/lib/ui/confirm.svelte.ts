interface Question {
	title: string;
	text: string;
	/** Details line by line, when it helps to see what's affected. */
	lines?: string[];
	/** What the button that does it says: "Delete expense", not "OK". */
	action: string;
	/** The button is red by default. With false, nothing gets deleted and it has the normal color. */
	danger?: boolean;
	/** Something to decide before going on. The first option starts selected. */
	choice?: { label: string; options: { value: string; label: string }[] };
}

let current = $state.raw<Question & { answer: (value?: string) => void }>();

/** Like confirmAction, but returns the chosen option, or undefined if cancelled. */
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

/** Asks before something delicate or irreversible. Returns true if confirmed. */
export const confirmAction = async (question: Question) => (await confirmChoice(question)) !== undefined;

export const confirmation = {
	get current() {
		return current;
	},
	cancel: () => current?.answer()
};
