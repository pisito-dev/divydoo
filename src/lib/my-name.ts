/** El nombre con el que sueles apuntarte, para no escribirlo en cada grupo. Se guarda en el móvil. */
const KEY = 'my-name';

export const getMyName = () => localStorage.getItem(KEY) ?? '';

export function setMyName(name: string) {
	try {
		localStorage.setItem(KEY, name.trim());
	} catch {
		// Solo es una comodidad: si falla, no pasa nada.
	}
}
