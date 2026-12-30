/**
 * Lo que se recuerda en este dispositivo. El navegador puede no dejar guardar nada, por ejemplo en privado: como
 * solo son comodidades, sin ellas la app sigue igual.
 */
export const stored = {
	get(key: string): string {
		try {
			return localStorage.getItem(key) ?? '';
		} catch {
			return '';
		}
	},
	/** Vacío, lo olvida. */
	set(key: string, value: string) {
		try {
			if (value) localStorage.setItem(key, value);
			else localStorage.removeItem(key);
		} catch {
			// Dura hasta cerrar la app.
		}
	},
	list(key: string): string[] {
		try {
			return JSON.parse(stored.get(key) || '[]');
		} catch {
			return [];
		}
	},
	setList: (key: string, items: string[]) => stored.set(key, items.length ? JSON.stringify(items) : ''),
	clear() {
		try {
			localStorage.clear();
		} catch {
			// Si no deja guardar, tampoco hay nada guardado.
		}
	}
};
