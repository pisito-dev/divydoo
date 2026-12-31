/** The devices where you've turned notifications on. They're in your private space: only you and the server read them. */
import type { Device } from '../db';
import { db, newRow } from './base';

export const findDevice = (endpoint: string) => db.devices.filter((device) => device.endpoint === endpoint).first();

export const hasDevices = async () => (await db.devices.count()) > 0;

export async function addDevice(device: Omit<Device, 'id' | 'createdAt' | 'realmId' | 'owner'>) {
	const row = { ...newRow(), ...device };
	await db.devices.add(row);
	return row;
}

export const updateDevice = (id: string, changes: Partial<Pick<Device, 'language' | 'endpoint' | 'keys'>>) => db.devices.update(id, changes);

/** Muted groups. It holds for all your devices, although it's stored on each one. */
export const mutedGroups = async () => [...new Set((await db.devices.toArray()).flatMap((device) => device.muted ?? []))];
export const muteGroup = (groupId: string, mute: boolean) =>
	db.devices.toCollection().modify((device) => {
		device.muted = [...(device.muted ?? []).filter((id) => id !== groupId), ...(mute ? [groupId] : [])];
	});

export const removeDevice = (id: string) => db.devices.delete(id);
