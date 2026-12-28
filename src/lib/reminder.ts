/**
 * Recordatorios de invitar que has cerrado, por grupo. Se guarda a quién faltaba por invitar:
 * si añades a alguien más, vuelve a salir. Es de este dispositivo.
 */
const key = (groupId: string) => `invite-closed-${groupId}`;

export function isReminderClosed(groupId: string, missing: string[]): boolean {
	try {
		const closed: string[] = JSON.parse(localStorage.getItem(key(groupId)) ?? '[]');
		return missing.every((id) => closed.includes(id));
	} catch {
		return false;
	}
}

export function closeReminder(groupId: string, missing: string[]) {
	try {
		localStorage.setItem(key(groupId), JSON.stringify(missing));
	} catch {
		// Volverá a salir al recargar.
	}
}
