/** Quién puede hacer qué en un grupo. El servidor aplica lo mismo con los permisos de cada miembro. */
import type { Group } from '../db';

/** Quien creó el grupo. Solo esa persona lo elimina y nombra admins, y nadie puede sacarla. */
export const isOwner = (group: Group, userId?: string) => !group.owner || group.owner === userId;

/**
 * Lo que puede un admin nombrado: gestionar personas, accesos y el aspecto del grupo. No
 * lleva permiso para eliminarlo, así que el servidor tampoco le deja.
 */
export const adminPermissions = {
	manage: ['expenses', 'payments', 'categories', 'people', 'members'],
	update: { groups: ['name', 'icon', 'color', 'archivedAt', 'inviteCode'], realms: ['name', 'spanish', 'catalan'] }
};

type Access = { userId?: string; permissions?: { manage?: string | string[] } };

/** Si a ese miembro se le ha nombrado admin. Quien creó el grupo tiene `*` y no cuenta aquí. */
export const isNamedAdmin = ({ permissions }: Access) =>
	Array.isArray(permissions?.manage) && permissions.manage.includes('members');

/** Quien creó el grupo, o a quien haya nombrado. Son quienes añaden personas e invitan. */
export const isAdmin = (group: Group, userId?: string, members: Access[] = []) =>
	isOwner(group, userId) || members.some((m) => m.userId === userId && isNamedAdmin(m));

/** Todo sobre gastos, pagos y categorías, aunque sean de otros. El grupo y las personas, solo el admin. */
export const guestPermissions = { manage: ['expenses', 'payments', 'categories'] };
