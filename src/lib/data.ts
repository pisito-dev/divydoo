/**
 * The single point of access to the data. Screens don't touch Dexie directly, so switching sync providers only
 * affects db.ts and the data/ folder.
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
