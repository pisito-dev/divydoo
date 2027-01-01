<!-- Picking people from your other groups for a new one. -->
<script lang="ts">
	import type { Contact } from '#lib/data.ts';
	import { MAX_PERSON_NAME } from '#lib/common/limits.ts';
	import { m } from '#lib/paraglide/messages.js';
	import TextField from '../ui/TextField.svelte';

	interface Props {
		contacts: Contact[];
		/** Their emails. */
		chosen: string[];
		/** Emails of those who need another name. */
		clashes: string[];
		/** That other name, by email. */
		aliases: Record<string, string>;
		errors: Record<string, string>;
	}
	let { contacts, chosen = $bindable(), clashes, aliases = $bindable(), errors }: Props = $props();
</script>

<fieldset>
	<legend>{m.group_known()}</legend>
	<p class="small muted">{m.group_known_text()}</p>
	<ul class="list">
		{#each contacts as { email, name } (email)}
			<li>
				<label class="row">
					<input type="checkbox" value={email} bind:group={chosen} />
					<span class="grow">{name}<br /><span class="small muted email">{email}</span></span>
				</label>
				{#if clashes.includes(email)}
					<div class="alias">
						<TextField
							id="alias-{email}"
							label={m.person_repeated()}
							maxlength={MAX_PERSON_NAME}
							error={errors[email]}
							bind:value={() => aliases[email] ?? name, (value) => (aliases[email] = value)}
						/>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
</fieldset>

<style>
	.alias {
		padding: 0 0.82rem 0.82rem;
	}
	.email {
		font-weight: 400;
	}
</style>
