import { beforeEach, expect, it, vi } from 'vitest';
import type { Expense, Group } from '../db';
import { rememberGroup, suggestedGroup } from './last-group';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
beforeEach(() => store.clear());

const group = (id: string, ...createdAt: number[]) => ({ group: { id } as Group, expenses: createdAt.map((at) => ({ createdAt: at }) as Expense) });
const all = [group('vacío'), group('piso', 5, 9), group('egipto', 7)];

it('suggests the last one used, if it is still open', () => {
	rememberGroup('egipto');
	expect(suggestedGroup(all)?.group.id).toBe('egipto');
	rememberGroup('archivado');
	expect(suggestedGroup(all)?.group.id).toBe('piso');
});

it('with none remembered, the one with the latest expense, and with no expenses, the first', () => {
	expect(suggestedGroup(all)?.group.id).toBe('piso');
	expect(suggestedGroup([group('a'), group('b')])?.group.id).toBe('a');
	expect(suggestedGroup([])).toBeUndefined();
});
