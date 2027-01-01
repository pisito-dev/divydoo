<!-- Button that shares the invitation link. Whoever uses it decides what it looks like. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Group } from '#lib/db.ts';
	import { shareInvite } from '#lib/people/share-invite.ts';
	import { shareOut } from '#lib/device/share-out.ts';
	import { m } from '#lib/paraglide/messages.js';

	let { group, class: kind, children }: { group: Group; class: string; children: Snippet } = $props();

	const share = () =>
		shareInvite(group, 'link', (url) => shareOut({ title: 'Divydoo', text: m.link_text({ group: group.name }), url }, m.link_copied()));
</script>

<button type="button" class={kind} onclick={share}>{@render children()}</button>
