<script lang="ts">
    import '../app.css'
    import '@fontsource/average-sans';
	import favicon from '#lib/assets/favicon.png';
	import type { LayoutProps } from './$types';
	import Background from '#lib/components/Background.svelte';

    import { onMount } from 'svelte';
    import { goto, invalidate } from '$app/navigation';
    import { gsap } from 'gsap';

	let { data, children }: LayoutProps = $props();
    let { supabase, claims } = $derived(data);

    let signingOut = $state(false);

    async function handleSignOut() {
        if(signingOut) return;
        signingOut = true;

        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;

            await invalidate('supabase:auth');
            await goto('/auth');

        } catch(err) {
            console.error('Sign out failed:', err);
            signingOut = false;
        }
    }

    function animateLogoutShine(button: HTMLButtonElement) {

        if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            return;
        }

        const shine = button.querySelector<HTMLElement>('.button-shine');
        if (!shine) return;
        gsap.killTweensOf(shine);

        gsap.fromTo(
            shine,
            {
                xPercent: 0,
                autoAlpha: 0
            },
            {
                xPercent: 320,
                autoAlpha: 0.85,
                duration: 0.62,
                ease: 'power2.inOut',
                onComplete: () => {
                    gsap.to(shine, {
                        autoAlpha: 0,
                        duration: 0.18,
                        ease: 'power1.out'
                    });
                }
            }
        );
    }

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

{#if claims?.sub}
    <a
        href="/gallery"
        class="gallery-nav-link"
    >
        Your gallery
    </a>

    <button
        class="logout-button"
        type="button"
        aria-label="Sign out"
        title="Sign out"
        disabled={signingOut}
        onclick={handleSignOut}
        onmouseenter={(event) => animateLogoutShine(event.currentTarget)}
        onfocus={(event) => animateLogoutShine(event.currentTarget)}
    >
        <span class="button-shine" aria-hidden="true"></span>

        <svg //logout icon
            xmlns="http://www.w3.org/2000/svg"
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
        >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="M16 17l5-5-5-5" />
            <path d="M21 12H9" />
        </svg>

    </button>

{/if}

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

    .gallery-nav-link {
        position: fixed;
        top: clamp(18px, 3vw, 30px);
        right: 88px;
        z-index: 2000;

        min-height: 46px;
        display: flex;
        align-items: center;
        padding: 0 12px;

        color: var(--tone-light);
        background: transparent;
        border: none;
        border-radius: 30px;

        font-size: 0.95rem;
        text-decoration: none;

        transition: color 300ms ease, background 300ms ease;
    }

    .gallery-nav-link:hover {
        color: var(--tone-white);
        background: color-mix(
            in srgb,
            var(--tone-light) 6%,
            transparent
        );
    }

    .gallery-nav-link:focus-visible {
        outline: 1px solid var(--tone-white);
        outline-offset: 4px;
    }

    .logout-button {
        position: fixed;
        top: clamp(18px, 3vw, 30px);
        right: clamp(18px, 3vw, 30px);
        z-index: 2000;
        width: 46px;
        height: 46px;
        display: grid;
        place-items: center;
        padding: 0;
        color: var(--tone-light);
        background: transparent;
        border: none;
        border-radius: 50%;
        isolation: isolate;
        overflow: hidden;
        cursor: pointer;
        transition: color 400ms ease, background 400ms ease, box-shadow 400ms ease;
    }

    .logout-button:hover:not(:disabled) {
        color: var(--tone-white);
        background: color-mix(
            in srgb,
            var(--tone-light) 6%,
            transparent
        );
    }

    .logout-button:focus-visible {
        outline: 1px solid var(--tone-white);
        outline-offset: 5px;
    }

    .logout-button:disabled {
        opacity: 0.5;
        cursor: wait;
    }

    .logout-button svg {
        position: relative;
        z-index: 1;
        display: block;
        flex-shrink: 0;
    }

    .logout-button .button-shine {
        position: absolute;
        top: -70%;
        bottom: -70%;
        left: -55%;
        width: 55%;
        background: linear-gradient( 110deg, transparent 0%, color-mix(in srgb, var(--tone-white) 8%, transparent) 35%, color-mix(in srgb, var(--tone-white) 55%, transparent) 50%, color-mix(in srgb, var(--tone-white) 8%, transparent) 65%, transparent 100%);
        opacity: 0;
        pointer-events: none;
        z-index: 0;
    }

    @media (prefers-reduced-motion: reduce) {
        .logout-button {
            transition: none;
        }
    }

</style>