/**
 * The single point of access to the data: screens don't read or write the tables directly. Signing in, syncing and
 * invitations do use `db.cloud`, because they are Dexie Cloud's own.
 */
export { currentUser, db, syncEnabled } from './data/base';
export { guestPermissions, isAdmin, isNamedAdmin, isOwner } from './data/access';
export { isShared, type Member } from './data/members';
export * from './data/watch';
export * from './data/groups';
export * from './data/people';
export * from './data/share';
export * from './data/expenses';
export * from './data/recurring-expenses';
export * from './data/payments';
export * from './data/categories';
export * from './data/devices';
