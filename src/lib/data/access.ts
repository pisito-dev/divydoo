/** Who can do what in a group. The server enforces the same with each member's permissions. */
import type { Group } from '../db';

/** Whoever created the group. Only that person deletes it and names admins, and nobody can remove them. */
export const isOwner = (group: Group, userId?: string) => !group.owner || group.owner === userId;

/**
 * What a named admin can do: manage people, access and the group's looks. There's no permission to delete it, so
 * the server doesn't allow it either.
 */
export const adminPermissions = {
	manage: ['expenses', 'payments', 'categories', 'people', 'members'],
	update: { groups: ['name', 'icon', 'color', 'archivedAt', 'inviteCode'], realms: ['name', 'spanish', 'catalan'] }
};

type Access = { userId?: string; permissions?: { manage?: string | string[] } };

/** Whether that member has been named admin. Whoever created the group has `*` and doesn't count here. */
export const isNamedAdmin = ({ permissions }: Access) =>
	Array.isArray(permissions?.manage) && permissions.manage.includes('members');

/** Whoever created the group, or someone they named. */
export const isAdmin = (group: Group, userId?: string, members: Access[] = []) =>
	isOwner(group, userId) || members.some((m) => m.userId === userId && isNamedAdmin(m));

/** Everything about expenses, payments and categories, even other people's. The group and its people, only the admin. */
export const guestPermissions = { manage: ['expenses', 'payments', 'categories'] };
