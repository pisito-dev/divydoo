import { expect, it } from 'vitest';
import { gravatarUrl } from './gravatar';

// El ejemplo de la documentación de Gravatar, que ignora espacios y mayúsculas.
it('usa la huella SHA-256 del email', async () =>
	expect(await gravatarUrl(' MyEmailAddress@example.com ')).toContain(
		'84059b07d4be67b806386c0aad8070a23f18836bbaae342275dc0a83414c32ee'
	));
