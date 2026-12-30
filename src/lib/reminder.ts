import { stored } from './stored';

/**
 * Recordatorios de invitar que has cerrado, por grupo. Se guarda a quién faltaba por invitar:
 * si añades a alguien más, vuelve a salir. Es de este dispositivo.
 */
const key = (groupId: string) => `invite-closed-${groupId}`;

export function isReminderClosed(groupId: string, missing: string[]): boolean {
	const closed = stored.list(key(groupId));
	return missing.every((id) => closed.includes(id));
}
export const closeReminder = (groupId: string, missing: string[]) => stored.setList(key(groupId), missing);
