import { expect, it } from 'vitest';
import { gravatarUrl } from './gravatar';

// The example in Gravatar's docs, which ignore spaces and case.
it("uses the email's SHA-256 fingerprint", async () =>
	expect(await gravatarUrl(' MyEmailAddress@example.com ')).toContain(
		'84059b07d4be67b806386c0aad8070a23f18836bbaae342275dc0a83414c32ee'
	));
