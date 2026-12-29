import { expect, it } from 'vitest';
import { draftOf, repeatChange, repeatOf } from './repeat-draft';
import type { Repeat } from './repeat.js';

const saved: Repeat = { every: 1, unit: 'month', day: 20, next: '2030-02-20', zone: 'Europe/Madrid' };
const then = { paidBy: 'mati' };

it('sin cambiar nada, no hay nada que guardar', () => {
	expect(repeatOf(draftOf(saved), '2030-01-20', saved)).toEqual(saved);
	expect(repeatChange(repeatOf(draftOf(saved), '2030-01-20', saved), saved, 's')).toEqual({});
});

it('apagarla la quita, y encenderla empieza una serie', () => {
	expect(repeatChange(undefined, saved, 's')).toEqual({ repeat: null });
	expect(repeatChange(undefined)).toEqual({});
	expect(repeatChange(saved).series).toBeTruthy();
});

it('lo que cambiaba en los siguientes se quita si ya van a ser como este', () => {
	expect(repeatChange({ ...saved, then: undefined }, { ...saved, then }, 's')).toEqual({ repeat: saved, series: 's' });
	expect(repeatChange({ ...saved, then }, saved, 's')).toEqual({ repeat: { ...saved, then }, series: 's' });
});

it('lo que no se entiende no se guarda', () => {
	expect(repeatOf({ ...draftOf(saved), every: '0' }, '2030-01-20', saved)).toBeUndefined();
	expect(repeatOf({ ...draftOf(saved), on: false }, '2030-01-20', saved)).toBeUndefined();
});
