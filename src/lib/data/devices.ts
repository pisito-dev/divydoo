/** Los dispositivos en los que has activado los avisos. Van en tu espacio privado: solo los lees tú y el servidor. */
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

/** Los grupos silenciados. Vale para todos tus dispositivos, aunque se guarde en cada uno. */
export const mutedGroups = async () => [...new Set((await db.devices.toArray()).flatMap((device) => device.muted ?? []))];
export const muteGroup = (groupId: string, mute: boolean) =>
	db.devices.toCollection().modify((device) => {
		device.muted = [...(device.muted ?? []).filter((id) => id !== groupId), ...(mute ? [groupId] : [])];
	});

export const removeDevice = (id: string) => db.devices.delete(id);
