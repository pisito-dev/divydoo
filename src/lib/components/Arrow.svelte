<!-- The arrow at the end of a row. Down unfolds right there; right, with `go`, leads to another screen or opens a dialog. -->
<script lang="ts">
	import Icon from './Icon.svelte';

	/** `open` isn't needed inside a <details>: the browser knows. */
	let { open = false, go = false, muted = true }: { open?: boolean; go?: boolean; muted?: boolean } = $props();
</script>

<span class={{ arrow: !go, open, muted }}><Icon name="chevron-right" /></span>
