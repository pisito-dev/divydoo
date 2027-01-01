<!-- Your circle, at the top of the home screen: it leads to your account. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { m } from '#lib/paraglide/messages.js';
	import MyFace from './MyFace.svelte';
</script>

<a href={resolve('/account')} aria-label={m.account_title()}><MyFace /></a>

<style>
	a {
		flex: none;
		width: 2.75rem;
		border-radius: 50%;
		text-decoration: none;
	}
</style>
