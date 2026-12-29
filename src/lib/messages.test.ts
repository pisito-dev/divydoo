import { expect, it } from 'vitest';
import ca from '../../messages/ca.json';
import en from '../../messages/en.json';
import es from '../../messages/es.json';

/** Lo que tiene que coincidir en un texto entre idiomas: los datos y si las negritas cierran. */
const shape = (text: unknown) => {
	const all = JSON.stringify(text);
	return { data: [...new Set(all.match(/\{\w+\}/g))].sort(), bold: (all.match(/\*\*/g)?.length ?? 0) % 2 };
};

it.each(Object.entries({ en, ca }))('%s tiene los mismos textos que el español, con los mismos datos', (_, texts) => {
	expect(Object.keys(texts)).toEqual(Object.keys(es));
	for (const [key, text] of Object.entries(texts)) expect({ key, ...shape(text) }).toEqual({ key, ...shape(es[key as keyof typeof es]) });
});
