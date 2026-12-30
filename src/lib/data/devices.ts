/** Los dispositivos en los que has activado los avisos. Van en tu espacio privado: solo los lees tú y el servidor. */
import type { Device } from '../db';
import { db, newRow } from './base';

export const findDevice = (endpoint: string) => db.devices.filter((device) => device.endpoint === endpoint).first();

export async function addDevice(device: Omit<Device, 'id' | 'createdAt' | 'realmId' | 'owner'>) {
	const row = { ...newRow(), ...device };
	await db.devices.add(row);
	return row;
}

export const updateDevice = (id: string, changes: Partial<Pick<Device, 'language' | 'hideAmounts' | 'muted'>>) => db.devices.update(id, changes);
export const removeDevice = (id: string) => db.devices.delete(id);
