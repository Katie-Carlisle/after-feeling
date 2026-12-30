<script lang="ts">
    import { onMount, tick } from 'svelte';
    import {gsap} from 'gsap';
    import type { PageProps } from '../$types';
    import { goto, invalidate } from '$app/navigation';

    let { data }: PageProps = $props();

    type AuthMode = 'signup' | 'signin';
    type AuthView = 'choice' | 'form';

    let view = $state<AuthView>('choice');
    let mode = $state<AuthMode |null>(null);

    let email = $state('');
    let password = $state('');
    let confirmPassword = $state('');
    let loading = $state(false);
    let errMsg = $state('');
    let succMsg = $state('');

    const intro = "Have you been here before?";
    const introWords = intro.split(/\s+/);

    let headingText = $derived(mode === 'signin' ? 'Welcome back' : 'Welcome');
    let headingWords = $derived(headingText.trim().split(/\s+/));
    let subtitleText = $derived(mode === 'signin' ? 'Return to your past experiences...' : 'Begin your journey...');

    let authRoot: HTMLElement;
    let prefersReducedMotion = false;
    let isInteractive = $state(false);
    let activeTimeline: ReturnType<typeof gsap.timeline> | null = null;

    function animateIntroIn(): Promise<void> {
        const letters = authRoot.querySelectorAll('.intro-letter');
        const buttons = authRoot.querySelectorAll('.choice-button');

        activeTimeline?.kill();
        isInteractive = false;

        if(prefersReducedMotion){
            gsap.set([...letters, ...buttons], {
                autoAlpha: 1,
                clearProps: 'transform,filter'
            })

            isInteractive = true;
            return Promise.resolve();
        }

        return new Promise((resolve) => {
            const timeline = gsap.timeline({
                onComplete: () => {
                    isInteractive = true;
                    resolve();
                }
            })

            activeTimeline = timeline;

            if(letters.length){
                timeline.fromTo(
                    letters,
                    {
                        autoAlpha: 0,
                        y: 9,
                        filter: 'blur(2px)'
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        filter: 'blur(0px)',
                        duration: 0.70,
                        stagger: 0.05,
                        ease: 'power2.out'
                    },
                    0
                )

            }
            if(buttons.length){
                timeline.fromTo(
                    buttons,
                    {
                        autoAlpha: 0,
                        y: 12
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.80,
                        stagger: 0.5,
                        ease: 'power2.out'
                    },
                    '+=0.08'
                );
            }
        })
    }

    function animateButtonShine(button: HTMLButtonElement){
        if(prefersReducedMotion) return;

        const row = button.closest('.choice-row');
        if(!row) return;

        const allButtons = row.querySelectorAll<HTMLButtonElement>('.choice-button');
        const allShines = row.querySelectorAll<HTMLElement>('.button-shine');

        allShines.forEach((shine) => {
            gsap.killTweensOf(shine);
            gsap.set(shine, {
                xPercent: 0,
                autoAlpha: 0
            });
        })

        allButtons.forEach((choice) => {
            gsap.killTweensOf(choice, 'boxShadow');
            gsap.set(choice, {
                clearProps: 'boxShadow'
            });
        })

        const shine = button.querySelector<HTMLElement>('.button-shine');
        if (!shine) return;

        const timeline = gsap.timeline();

        timeline.fromTo(
            shine,
            {
                xPercent: 0,
                autoAlpha: 0
            },
            {
                xPercent: 320,
                autoAlpha: 0.85,
                duration: 0.62,
                ease: 'power2.inOut'
            }
        );

        timeline.to(
            shine,
            {
                autoAlpha: 0,
                duration: 0.18,
                ease: 'power1.out'
            },
            '-=0.12'
        );
    }

    function animateIntroOut(): Promise<void>{
        if(prefersReducedMotion){
            return Promise.resolve();
        }

        return new Promise((resolve) => {

            activeTimeline?.kill();

            const elements = authRoot.querySelectorAll('.intro-letter, .choice-button');

            const timeline = gsap.timeline({
                onComplete: resolve
            });

            activeTimeline = timeline;

            timeline.to(
                elements,
                {
                    autoAlpha: 0,
                    y: -7,
                    duration: 0.3,
                    stagger: 0.009,
                    ease: 'power1.in'
                }
            );
        });
    }

    function animateFormIn(): Promise<void> {

        const letters = authRoot.querySelectorAll('.form-letter');

        const subtitle = authRoot.querySelector('.auth-subtitle');

        const formElements = authRoot.querySelectorAll('.form-field, .auth-submit, .auth-back');

        activeTimeline?.kill();

        if(prefersReducedMotion){

            gsap.set(
                [...letters, subtitle, ...formElements].filter(Boolean),
                {
                    autoAlpha: 1,
                    clearProps: 'transform,filter'
                }
            );

            isInteractive = true;
            return Promise.resolve();
        }

        return new Promise((resolve) => {

            const timeline = gsap.timeline({
                onComplete: () => {
                    isInteractive = true;
                    resolve();
                }
            });

            activeTimeline = timeline;

            if(letters.length){
                timeline.fromTo(
                    letters,
                    {
                        autoAlpha: 0,
                        y: 9,
                        filter: 'blur(2px)'
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        filter: 'blur(0px)',
                        duration: 0.70,
                        stagger: 0.05,
                        ease: 'power2.out'
                    },
                    0
                );
            }

            if(subtitle){
                timeline.fromTo(
                    subtitle,
                    {
                        autoAlpha: 0,
                        y: 7
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.65,
                        ease: 'power2.out'
                    },
                    '-=0.3'
                );
            }

            if(formElements.length){
                timeline.fromTo(
                    formElements,
                    {
                        autoAlpha: 0,
                        y: 12
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.75,
                        stagger: 0.12,
                        ease: 'power2.out'
                    },
                    '-=0.15'
                );
            }
        });
    }

    function animateFormOut(): Promise<void> {

        if (prefersReducedMotion) {
            return Promise.resolve();
        }

        return new Promise((resolve) => {

            activeTimeline?.kill();

            const elements = authRoot.querySelectorAll('.form-letter, .auth-subtitle, .form-field, .auth-submit, .auth-back');

            const timeline = gsap.timeline({
                onComplete: resolve
            });

            activeTimeline = timeline;

            timeline.to(
                elements,
                {
                    autoAlpha: 0,
                    y: -7,
                    duration: 0.3,
                    stagger: 0.009,
                    ease: 'power1.in'
                }
            );
        });
    }

    async function chooseMode(
        selectedMode: AuthMode,
        button: HTMLButtonElement
    ){
        if(!isInteractive) return;
        isInteractive = false;

        animateButtonShine(button);
        await animateIntroOut();
        mode = selectedMode;
        view = 'form';
        errMsg = '';
        succMsg = '';
        await tick();
        await animateFormIn();
    }

    async function returnToChoices(){
        if(loading) return;
        isInteractive = false;

        await animateFormOut();
        mode = null;
        view = 'choice';
        password = '';
        confirmPassword = '';
        errMsg = '';
        succMsg = '';
        await tick();
        await animateIntroIn();
    }

    async function handleSubmit(event: SubmitEvent){
        event.preventDefault();
        if(!mode) return;

        errMsg = '';
        succMsg = '';

        if(mode === 'signup' && password !== confirmPassword){
            errMsg = 'Those passwords differ...';
            return;
        }

        loading = true;

        try{
            const washedEmail = email.trim().toLowerCase();

            if (mode === 'signup') {

                const { data: signUpData, error } =
                    await data.supabase.auth.signUp({
                        email: washedEmail,
                        password: password,
                        options: { emailRedirectTo: `${window.location.origin}/auth/callback` }
                    });

                if(error){
                    if(error.message.toLowerCase().includes('user already registered')){
                        errMsg = 'An account with this email may already exist. Try signing in instead.';
                        return;
                    }

                    throw error;
                }

                const identities = signUpData.user?.identities;

                if(Array.isArray(identities) && identities.length === 0) {
                    errMsg = 'An account with this email may already exist. Try signing in instead.';
                    return;
                }

                if(signUpData.session){
                    await invalidate('supabase:auth');
                    await goto('/');
                }else {
                    succMsg =
                        'Account initialised... Check your email to confirm your identity...';
                }
            }else{
                const { error } =
                    await data.supabase.auth.signInWithPassword({
                        email: washedEmail,
                        password: password
                    });

                if(error) throw error;

                await invalidate('supabase:auth');
                await goto('/');
            }
        } catch(err){
            errMsg = err instanceof Error ? err.message : 'Something has gone wrong... Please try again.';

        } finally{
            loading = false;
        }   

    }

     onMount(() => {
        const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
        prefersReducedMotion = motionPreference.matches;

        let cancelled = false;

        async function initialise() {
            await tick();
            if(cancelled) return;

            await animateIntroIn();
        }

        void initialise();

        return() => {

            cancelled = true;
            activeTimeline?.kill();

            if(authRoot){
                gsap.killTweensOf(authRoot.querySelectorAll('*'));
            }
        };
    });

</script>

{#if view === 'choice'}

    <section
        class="auth-screen"
        bind:this={authRoot}
        aria-label="Authentication"
    >

        <div class="auth-card">

            <div class="auth-intro">

                <h1 aria-label={intro} aria-live="polite">

                    {#each introWords as word, wordIndex (wordIndex)}

                        <span
                            class="speech-word"
                            aria-hidden="true"
                        >
                            {#each Array.from(word) as character, characterIndex (`${wordIndex}-${characterIndex}`)}

                                <span class="intro-letter">
                                    {character}
                                </span>

                            {/each}
                        </span>

                        {#if wordIndex < introWords.length - 1}
                            {' '}
                        {/if}

                    {/each}

                </h1>

            </div>


            <div class="choice-row">

                <button
                    type="button"
                    class="choice-button"
                    class:selected={mode === 'signup'}
                    disabled={!isInteractive}
                    onclick={(event) => chooseMode('signup', event.currentTarget)}
                >
                    <span class="button-shine" aria-hidden="true"></span>

                    <span class="choice-question">
                        Sign up...
                    </span>
                </button>


                <button
                    type="button"
                    class="choice-button"
                    class:selected={mode === 'signin'}
                    disabled={!isInteractive}
                    onclick={(event) => chooseMode('signin', event.currentTarget)}
                >
                    <span class="button-shine" aria-hidden="true"></span>

                    <span class="choice-question">
                        Sign in...
                    </span>
                </button>

            </div>

        </div>

    </section>


<!-- ==================================================
     SIGN UP / SIGN IN FORM
=================================================== -->

{:else if view === 'form' && mode}

    <section
        class="auth-screen"
        bind:this={authRoot}
        aria-label={mode === 'signup' ? 'Create an account' : 'Sign in'}
    >

        <div class="auth-form-shell">

            <!-- Heading and subtitle -->

            <div class="auth-form-heading">

                <h1 aria-label={headingText}>

                    {#each headingWords as word, wordIndex (wordIndex)}

                        <span
                            class="speech-word"
                            aria-hidden="true"
                        >
                            {#each Array.from(word) as character, characterIndex (`${wordIndex}-${characterIndex}`)}

                                <span class="form-letter">
                                    {character}
                                </span>

                            {/each}
                        </span>

                        {#if wordIndex < headingWords.length - 1}
                            {' '}
                        {/if}

                    {/each}

                </h1>

                <p class="auth-subtitle">
                    {subtitleText}
                </p>

            </div>


            <!-- Authentication form -->

            <form
                class="auth-form"
                onsubmit={handleSubmit}
            >

                <div class="form-fields">

                    <div class="form-field">

                        <label for="email">
                            Email address
                        </label>

                        <input
                            id="email"
                            type="email"
                            bind:value={email}
                            autocomplete="email"
                            placeholder="Your email address..."
                            required
                        />

                    </div>


                    <div class="form-field">

                        <label for="password">
                            Password
                        </label>

                        <input
                            id="password"
                            type="password"
                            bind:value={password}
                            autocomplete={mode === 'signup'
                                ? 'new-password'
                                : 'current-password'}
                            placeholder="Your password..."
                            required
                        />

                    </div>


                    {#if mode === 'signup'}

                        <div class="form-field">

                            <label for="confirm-password">
                                Confirm password
                            </label>

                            <input
                                id="confirm-password"
                                type="password"
                                bind:value={confirmPassword}
                                autocomplete="new-password"
                                placeholder="Confirm your password..."
                                required
                            />

                        </div>

                    {/if}

                </div>


                <!-- Error and success messages -->

                {#if errMsg}

                    <p class="auth-feedback auth-error" role="alert">
                        {errMsg}
                    </p>

                {/if}


                {#if succMsg}

                    <p class="auth-feedback auth-success" role="status">
                        {succMsg}
                    </p>

                {/if}


                <button
                    class="auth-submit"
                    type="submit"
                    disabled={loading}
                >
                    {#if loading}
                        Please wait...
                    {:else if mode === 'signup'}
                        Create account...
                    {:else}
                        Sign in...
                    {/if}
                </button>

            </form>


            <button
                class="auth-back"
                type="button"
                disabled={loading}
                onclick={returnToChoices}
            >
                Choose another option
            </button>

        </div>

    </section>

{/if}


<style>

    .auth-screen {
        position: fixed;
        inset: 0;
        z-index: 1000;
        display: grid;
        place-items: center;
        padding: clamp(24px, 8vw, 120px);
        color: var(--tone-white);
        background: transparent;
        overflow-y: auto;
        overscroll-behavior: contain;
    }

    .auth-card {
        width: 100%;
        max-width: 1100px;
        display: flex;
        flex-direction: column;
        align-items: center;
        background: transparent;
    }


    .auth-intro {
        width: 100%;
        display: flex;
        justify-content: center;
        margin-bottom: clamp(35px, 6vh, 65px);
        text-align: center;
    }

    .auth-intro h1,
    .auth-form-heading h1 {
        max-width: 90%;
        margin: 0 auto;
        color: var(--tone-white);
        font-size: clamp(2.5rem, 5vw, 4.5rem);
        font-weight: 400;
        line-height: 1.2;
        letter-spacing: -0.025em;
        text-shadow: 0px 0px 20px rgba(255, 255, 255, 0.5);
    }

    .speech-word {
        display: inline-block;
        white-space: nowrap;
    }

    .intro-letter,
    .form-letter {
        display: inline-block;
        visibility: hidden;
        will-change: transform, opacity, filter;
    }

    .choice-row {
        width: 100%;
        max-width: 800px;
        display: flex;
        flex-wrap: nowrap;
        align-items: stretch;
        justify-content: center;
        gap: clamp(8px, 2vw, 22px);
        margin: 0 auto;
    }

    .choice-button {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        flex: 1 1 0;
        min-width: 0;
        min-height: 100px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 12px;
        color: var(--tone-light);
        background: transparent;
        border: none;
        border-radius: 50px;
        cursor: pointer;
        font: inherit;
        text-align: center;
        transition: color 400ms ease, background 400ms ease, border-color 400ms ease, box-shadow 400ms ease;
    }

    .button-shine {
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

    .choice-question {
        position: relative;
        z-index: 1;
        font-size: clamp(1rem, 2vw, 1.65rem);
        line-height: 1.35;
        text-shadow: 0px 0px 20px rgba(255, 255, 255, 0.5);
    }

    .choice-button:hover:not(:disabled) {
        color: var(--tone-white);
        background: color-mix( in srgb, var(--tone-light) 6%, transparent);
    }

    .choice-button.selected {
        color: var(--tone-white);
        background: color-mix( in srgb, var(--tone-light) 9%, transparent);
        box-shadow: 0 0 15px 1px rgba(245, 245, 245, 0.43), 0 0 42px 5px color-mix(in srgb, var(--tone-white) 10%, transparent);
    }

    .choice-button:disabled {
        opacity: 1;
        cursor: default;
    }

    .choice-button:focus-visible {
        outline: 1px solid var(--tone-white);
        outline-offset: 5px;
    }

    .auth-form-shell {
        width: 100%;
        max-width: 460px;
        display: flex;
        flex-direction: column;
        align-items: stretch;
    }

    .auth-form-heading {
        display: flex;
        flex-direction: column;
        align-items: center;
        margin-bottom: clamp(28px, 4vh, 42px);
        text-align: center;
    }

    .auth-form-heading h1 {
        max-width: 100%;
        font-size: clamp(2.5rem, 5vw, 5rem);
    }

    .auth-subtitle {
        margin: 8px 0 0;
        color: var(--tone-light);
        font-size: clamp(1.1rem, 2vw, 1.4rem);
        font-weight: 400;
        line-height: 1.4;
        text-shadow: 0px 0px 15px rgba(255, 255, 255, 0.35);
    }

    .auth-form {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 22px;
    }

    .form-fields {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 19px;
    }

    .form-field {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 9px;
    }

    .form-field label {
        color: var(--tone-light);
        font-size: 1rem;
        font-weight: 400;
        letter-spacing: 0.015em;
        text-shadow: 0px 0px 12px rgba(255, 255, 255, 0.3);
    }

    .form-field input {
        width: 100%;
        min-height: 50px;
        padding: 12px 16px;
        color: var(--tone-white);
        background: color-mix(in srgb, var(--tone-dark) 35%, transparent);
        border: 1px solid color-mix(in srgb, var(--tone-mid) 65%, transparent);
        border-radius: 12px;
        outline: none;
        font: inherit;
        font-size: 1rem;
        transition: border-color 250ms ease, box-shadow 250ms ease, background 250ms ease;
    }

    .form-field input::placeholder {
        color: color-mix( in srgb, var(--tone-mid) 85%, transparent);
    }

    .form-field input:focus {
        border-color: var(--tone-light);
        background: color-mix( in srgb, var(--tone-dark) 55%, transparent);
        box-shadow: 0 0 12px rgba(245, 245, 245, 0.12), 0 0 28px rgba(245, 245, 245, 0.05);
    }

    .form-field input:focus-visible {
        outline: 1px solid color-mix( in srgb, var(--tone-white) 45%, transparent);
        outline-offset: 3px;
    }

    .auth-submit {
        width: 100%;
        min-height: 50px;
        padding: 12px 22px;
        color: var(--tone-black);
        background: var(--tone-white);
        border: 1px solid var(--tone-white);
        border-radius: 30px;
        box-shadow: 0px 0px 20px rgba(255, 255, 255, 0.35);
        cursor: pointer;
        font: inherit;
        font-size: 1.1rem;
        transition: color 200ms ease, background 200ms ease, opacity 200ms ease, border-color 200ms ease;
    }

    .auth-submit:hover:not(:disabled) {
        background: var(--tone-light);
        border-color: var(--tone-light);
    }

    .auth-submit:disabled {
        opacity: 0.5;
        cursor: wait;
    }

    .auth-submit:focus-visible,
    .auth-back:focus-visible {
        outline: 1px solid var(--tone-white);
        outline-offset: 4px;
    }

    .auth-feedback {
        margin: -5px 0 0;
        font-size: 0.95rem;
        line-height: 1.5;
        text-align: center;
    }

    .auth-error {
        color: var(--tone-light);
    }

    .auth-success {
        color: var(--tone-white);
    }

    .auth-back {
        align-self: center;
        margin-top: 24px;
        padding: 8px 12px;
        color: var(--tone-mid);
        background: transparent;
        border: none;
        cursor: pointer;
        font: inherit;
        font-size: 0.95rem;
        transition: color 250ms ease, opacity 250ms ease;
    }

    .auth-back:hover:not(:disabled) {
        color: var(--tone-white);
    }

    .auth-back:disabled {
        opacity: 0.4;
        cursor: default;
    }

    @media (max-width: 650px) {

        .auth-screen {
            padding: 10% 8%;
        }

        .auth-intro {
            margin-bottom: 35px;
        }

        .auth-intro h1 {
            max-width: 100%;
            font-size: clamp(2rem, 8vw, 3rem);
        }

        .choice-row {
            flex-direction: column;
            gap: 8px;
        }

        .choice-button {
            flex: none;
            width: 100%;
            min-height: 75px;
            padding: 10px 20px;
            border-radius: 50px;
        }

        .choice-question {
            font-size: 1.2rem;
        }

        .auth-form-shell {
            max-width: 420px;
        }

        .auth-form-heading h1 {
            font-size: clamp(2.3rem, 9vw, 3.2rem);
        }

        .auth-subtitle {
            font-size: 1.1rem;
        }

    }

    @media (prefers-reduced-motion: reduce) {

        .choice-button,
        .form-field input,
        .auth-submit,
        .auth-back { transition: none; }

    }

</style>