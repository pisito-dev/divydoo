import { stored } from '../device/stored';

/**
 * Invite reminders you've closed, by group. It stores who was still to be invited: if you add someone else, it
 * shows again. It belongs to this device.
 */
const key = (groupId: string) => `invite-closed-${groupId}`;

export function isReminderClosed(groupId: string, missing: string[]): boolean {
	const closed = stored.list(key(groupId));
	return missing.every((id) => closed.includes(id));
}
export const closeReminder = (groupId: string, missing: string[]) => stored.setList(key(groupId), missing);
