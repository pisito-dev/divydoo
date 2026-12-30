/**
 * Único punto de acceso a los datos. Las pantallas no tocan Dexie directamente, así que cambiar
 * de proveedor de sincronización solo afecta a db.ts y a la carpeta data/.
 */
export { db, syncEnabled } from './data/base';
export { guestPermissions, isAdmin, isNamedAdmin, isOwner } from './data/access';
export type { Member } from './data/members';
export * from './data/watch';
export * from './data/groups';
export * from './data/people';
export * from './data/share';
export * from './data/expenses';
export * from './data/payments';
export * from './data/categories';
export * from './data/devices';
