<script lang="ts">
	import favicon from '#lib/assets/favicon.png';
	import type { LayoutProps } from './$types';
	import Background from '#lib/components/Background.svelte';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<Background />

{@render children()}

<style>
    :global(html),
    :global(body) {
        width: 100%;
        height: 100%;
        margin: 0;

        overflow: hidden;
        overscroll-behavior: none;
    }
</style>