export type Theme = 'auto' | 'light' | 'dark';

export const themes: [Theme, string][] = [
	['auto', 'Automático'],
	['light', 'Claro'],
	['dark', 'Oscuro']
];

function read(): Theme {
	try {
		const saved = localStorage.getItem('theme');
		return saved === 'light' || saved === 'dark' ? saved : 'auto';
	} catch {
		return 'auto';
	}
}

let current = $state<Theme>(read());

/** Se guarda en cada dispositivo. app.html lo aplica antes de pintar, para que no parpadee. */
export const theme = {
	get current() {
		return current;
	},
	set current(value: Theme) {
		current = value;
		try {
			localStorage.setItem('theme', value);
		} catch {
			// Sin almacenamiento, el cambio dura hasta cerrar la app.
		}
		window.applyTheme(value);
	}
};
