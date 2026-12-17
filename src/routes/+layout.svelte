<script lang="ts">
	import favicon from '#lib/assets/favicon.png';
	import type { LayoutProps } from './$types';
	import Background from '#lib/components/Background.svelte';

	let { children }: LayoutProps = $props();
</script>

<Background />

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
