/**
 * Tips on the home screen: installing the app and, once installed, turning on the notifications. Closing one means
 * "not now": it comes back once, a month later. Closed twice, it doesn't show again on this device.
 */
import { today } from '../common/dates';
import { stored } from './stored';

export type Tip = 'install' | 'push';
const MONTH = 30 * 24 * 60 * 60 * 1000;
/** The days it was closed. */
const key = (tip: Tip) => `tip-closed-${tip}`;

export function isTipClosed(tip: Tip): boolean {
	const closed = stored.list(key(tip));
	if (!closed.length) return false;
	return closed.length > 1 || Date.parse(today()) - Date.parse(closed[0]) < MONTH;
}
export const closeTip = (tip: Tip) => stored.setList(key(tip), [...stored.list(key(tip)), today()]);
