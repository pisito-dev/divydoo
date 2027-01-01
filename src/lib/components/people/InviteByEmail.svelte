<!-- Giving access by email, all at once, to people already in the list. -->
<script lang="ts">
	import { inviteAll } from '#lib/data.ts';
	import type { Group, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/common/errors.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { emailErrors } from '#lib/people/people.ts';
	import { closeReminder } from '#lib/people/invite-reminder.ts';
	import Avatar from './Avatar.svelte';
	import FieldError from '../ui/FieldError.svelte';

	interface Props {
		group: Group;
		people: Person[];
		/** Those still to be invited. */
		missing: Person[];
		/** How many were sent. */
		ondone: (count: number) => Promise<unknown>;
	}
	let { group, people, missing, ondone }: Props = $props();

	/** By person id. */
	let emails = $state<Record<string, string>>({});
	let tried = $state(false);
	let sending = $state(false);
	let failure = $state('');

	const filled = $derived(missing.filter((p) => emails[p.id]?.trim()));
	const errors = $derived(tried ? emailErrors(emails, people) : {});

	async function send(event: SubmitEvent) {
		event.preventDefault();
		if (sending) return;
		failure = '';
		tried = true;
		if (!filled.length) {
			failure = m.invite_missing();
			return focusField(`email-${missing[0].id}`);
		}
		const wrong = filled.find((p) => errors[p.id]);
		if (wrong) return focusField(`email-${wrong.id}`);
		sending = true;
		const count = filled.length;
		const rest = missing.filter((p) => !filled.includes(p)).map((p) => p.id);
		try {
			await inviteAll(group, filled.map((person) => ({ person, email: emails[person.id] })));
			// Anyone left blank needs no reminder.
			closeReminder(group.id, rest);
			await ondone(count);
		} catch (cause) {
			failure = m.invite_failed({ reason: reasonOf(cause) });
		} finally {
			sending = false;
		}
	}
</script>

<form novalidate onsubmit={send}>
	<ul class="list">
		{#each missing as person (person.id)}
			<li class="person">
				<Avatar {person} {people} />
				<div class="field">
					<label for="email-{person.id}">{person.name}</label>
					<input
						id="email-{person.id}"
						type="email"
						autocomplete="off"
						placeholder={m.field_email()}
						aria-invalid={Boolean(errors[person.id])}
						aria-describedby="email-{person.id}-error"
						bind:value={() => emails[person.id] ?? '', (value) => { emails[person.id] = value; failure = ''; }}
					/>
					<FieldError id="email-{person.id}-error" text={errors[person.id] ?? ''} />
				</div>
			</li>
		{/each}
	</ul>
	{#if failure}<p class="error" role="alert">{failure}</p>{/if}
	<button class="primary wide" disabled={sending}>{filled.length > 1 ? m.invite_send_many({ count: filled.length }) : m.invite_send()}</button>
</form>

<style>
	.person {
		display: flex;
		gap: 0.75rem;
		padding: 0.7rem 0.82rem;
	}
	.field {
		flex: 1;
		min-width: 0;
	}
	input {
		width: 100%;
	}
	p {
		margin: 0;
	}
</style>
