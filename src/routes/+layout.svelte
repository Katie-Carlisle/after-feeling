<script lang="ts">
	import favicon from '#lib/assets/favicon.png';
	import type { LayoutProps } from './$types';
	import Background from '#lib/components/Background.svelte';

    import { onMount } from 'svelte';
    import { invalidate } from '$app/navigation';

	let { data, children }: LayoutProps = $props();
    let { supabase, claims } = $derived(data);

    onMount(() => {
        const { data: { subscription }} = supabase.auth.onAuthStateChange((event, session) => {
            if(session?.expires_at !== claims?.exp){
                invalidate('supabase:auth');
            }
        })

        return () => subscription.unsubscribe();
    })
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