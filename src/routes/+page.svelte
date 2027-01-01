
<script lang="ts">
    import '@fontsource/average-sans';
    import { gsap } from 'gsap';
    import Questionnaire from '#lib/components/Questionnaire.svelte';
    import Canvas from '#lib/components/Canvas.svelte';
    import Speech from '#lib/components/Speech.svelte';

    import type { ArtworkSpec } from '#lib/types/artwork.ts';
    import type { UserAnswers } from '#lib/types/questionnaire.ts';

    import { onMount, tick } from 'svelte';
    import { json } from '@sveltejs/kit';

    type Stage= 'introduction' | 'questionnaire' | 'artwork' | 'conclusion' | 'result';
    const ARTWORK_REVEAL_DURATION = 3000;
    const DEFAULT_ARTWORK_TITLE = 'Untitled manifestation';
    const MAX_ARTWORK_TITLE_LENGTH = 80;
    let artworkTitle = $state(DEFAULT_ARTWORK_TITLE);

    let stage = $state<Stage>('introduction');

    let creation = $state<{
        answers: UserAnswers;
        spec: ArtworkSpec;
    } | null>(null);

    let isSaving = $state(false);
    let saveError = $state('');
    let savedArtworkId = $state<string | null>(null);

    type SaveArtworkResponse = {
        artwork?: { id: string };
        error?: string;
    }

    let resultActions: HTMLDivElement;
    let prefersReducedMotion = false;
    let activeTimeline: ReturnType<typeof gsap.timeline> | null = null;

    let conclusionTimeout: ReturnType<typeof setTimeout> | null = null;

    function clearConclusionTimeout() {
        if(conclusionTimeout !== null){
            clearTimeout(conclusionTimeout);
            conclusionTimeout = null;
        }
    }

    function startQuestionnaire(){
        stage = 'questionnaire'
    }

    async function handleComplete(result: {
        answers: UserAnswers;
        spec: ArtworkSpec;
    }) {
        creation = result;

        artworkTitle = DEFAULT_ARTWORK_TITLE;
        saveError = '';
        savedArtworkId = null;

        stage = 'artwork'

        await tick();

        conclusionTimeout = setTimeout(() => {
            conclusionTimeout = null;

            if(stage === 'artwork'){
                stage = 'conclusion';
            }
        }, ARTWORK_REVEAL_DURATION);
    }
    

    async function finishConclusion(){
        stage = 'result'

        await tick();
        animateResultActionsIn();
    }

    function startAgain() {
        clearConclusionTimeout();
        creation = null;
        artworkTitle = DEFAULT_ARTWORK_TITLE;
        isSaving = false;
        saveError = '';
        savedArtworkId = null;
        stage = 'introduction'
    }

    async function saveArtwork(){
        if(!creation || isSaving || savedArtworkId !== null){
            return
        }
        isSaving = true;
        saveError = '';

        try{
            const title = artworkTitle.trim() || DEFAULT_ARTWORK_TITLE;
            artworkTitle = title;

            const response = await fetch('/api/artworks', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ spec: creation.spec, title })
            });

            const result = await response.json() as SaveArtworkResponse;

            if(!response.ok){
                throw new Error( result.error ?? 'Unable to save this artwork' );
            }

            if (!result.artwork?.id) {
                throw new Error('Artwork was saved, but no artwork ID was returned.');
            }

            savedArtworkId = result.artwork.id;

        } catch(err){
            saveError = err instanceof Error ? err.message : 'Something went wrong while saving your artwork.'
        } finally {
            isSaving = false;
        }
    }

    function animateResultActionsIn(): void {

        const buttons = resultActions.querySelectorAll('.result-name-field, .result-action-buttons');
        activeTimeline?.kill();

        if(prefersReducedMotion){
            gsap.set(buttons, {
                autoAlpha: 1,
                clearProps: 'transform,filter'
            });

            return;
        }

        const timeline = gsap.timeline({
            onComplete: () => {
                activeTimeline = null;
            }
        });

        activeTimeline = timeline;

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
                    stagger: 0.2,
                    ease: 'power2.out'
                }
            );
        }
    }

    //FOR TESTING PURPOSES - REMEMBER TO REMOVE

    onMount(() => {

        prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; //DONT REMOVE THIS

        function handleKeydown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                creation = {
                    answers: {
                        artworkType: 'bloom',
                        intensity: 0.5,
                        openness: 0.5,
                        flow: 0.5,
                        fold: 0.5,
                        complexity: 0.5,
                        warmth: 0.5,
                        timePeriod: 'present',
                        temperament: 'friendly',
                        words: ''
                    },
                    spec: {
                        type: 'undulation',
                        intensity: 0.9,
                        openness: 0.1,
                        flow: 0.1,
                        fold: 0.42,
                        complexity: 0.62,
                        warmth: 0.72,
                        seed: 38484
                    }
                };

                stage = 'conclusion'
            }
        }

        document.addEventListener('keydown', handleKeydown);

        return () => {
            document.removeEventListener('keydown', handleKeydown);
        };
    });

</script>

<svelte:head>
    <title>AfterFeeling</title>
</svelte:head>


<main>
    {#if stage === 'introduction'}
        <Speech
            mode="introduction"
            onComplete={startQuestionnaire}
        />

    {:else if stage === 'questionnaire'}
        <Questionnaire
            onCompletion={handleComplete}
        />

    {:else if creation !== null}
        <section class="result-screen">
            <div class="artwork-container">
                <Canvas spec={creation.spec} />
            </div>

            {#if stage === 'conclusion'}
                <Speech
                    mode="conclusion"
                    onComplete={finishConclusion}
                />

            {:else if stage === 'result'}

                <div
                    class="result-actions"
                    bind:this={resultActions}
                >

                    <div class="result-name-field">

                        <label for="manifestation-title">
                            Give it a name...
                        </label>

                        <input
                            id="manifestation-title"
                            type="text"
                            bind:value={artworkTitle}
                            maxlength={MAX_ARTWORK_TITLE_LENGTH}
                            autocomplete="off"
                            spellcheck="false"
                            disabled={isSaving || savedArtworkId !== null}
                        />
                    </div>

                    <div class="result-action-buttons">

                        {#if savedArtworkId !== null}

                            <button
                                class="result-action-button"
                                type="button"
                                disabled
                            >
                                Saved to gallery
                            </button>

                        {:else}

                            <button
                                class="result-action-button"
                                type="button"
                                onclick={saveArtwork}
                                disabled={isSaving}
                            >
                                {isSaving ? 'Saving...' : 'Save to gallery'}
                            </button>

                        {/if}

                        <button
                            class="result-action-button"
                            type="button"
                            onclick={startAgain}
                            disabled={isSaving}
                        >
                            Create another
                        </button>

                    </div>

                    {#if saveError}
                        <p class="save-error" role="alert">
                            {saveError}
                        </p>
                    {/if}

                </div>

            {/if}

        </section>

    {/if}

</main>



<style>

    main {
        width: 100%;
        min-height: 100svh;
        background: transparent;
    }

    .result-screen {
        box-sizing: border-box;
        width: 100%;
        min-height: 100svh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 5%;
        padding: 10%;
        color: var(--tone-white);
        background: transparent;
    }

    .artwork-container {
        width: 90%;
        max-width: 100%;
        aspect-ratio: 1 / 1;
        flex: 0 1 auto;
        transform: translateY(-28%)
    }

    .result-actions {
        position: fixed;
        z-index: 1000;
        left: 50%;
        bottom: calc(24px + env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%);
        width: min(90vw, 680px);
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 16px;
        margin: 0;
    }

    .result-name-field {
        width: min(100%, 460px);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
    }

    .result-name-field label {
        color: var(--tone-mid);
        font-size: 0.95rem;
        letter-spacing: 0.02em;
        text-align: center;
    }

    .result-name-field input {
        box-sizing: border-box;
        width: 100%;
        min-height: 46px;
        padding: 10px 18px;
        color: var(--tone-white);
        background: color-mix( in srgb, var(--tone-black) 25%, transparent);
        border: 1px solid color-mix( in srgb, var(--tone-mid) 65%, transparent);
        border-radius: 30px;
        outline: none;
        font: inherit;
        font-size: 1rem;
        text-align: center;
        transition: border-color 250ms ease, background 250ms ease, box-shadow 250ms ease;
    }

    .result-name-field input:focus {
        border-color: var(--tone-light);
        background: color-mix( in srgb, var(--tone-black) 45%, transparent);
        box-shadow: 0 0 18px color-mix( in srgb, var(--tone-white) 10%, transparent);
    }

    .result-name-field input:disabled {
        opacity: 0.65;
        cursor: default;
    }

    .result-action-buttons {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 16px;
    }

    .result-actions button {
        min-height: 44px;
        padding: 12px 24px;
        color: var(--tone-white);
        background: transparent;
        border: 1px solid var(--tone-mid);
        border-radius: 30px;
        cursor: pointer;
        font-size: 1.2rem;
        transition: color 200ms ease, background 200ms ease, border-color 200ms ease, opacity 200ms ease;
    }

    .result-actions button:hover:not(:disabled) {
        color: var(--tone-black);
        background: var(--tone-white);
        border-color: var(--tone-white);
    }

    .result-actions button:disabled {
        opacity: 0.6;
        cursor: default;
    }

    .save-error {
        flex-basis: 100%;
        text-align: center;
        color: var(--tone-light);
        font-size: 0.95rem;
    }

    @media (max-width: 650px){
        .artwork-container {
            width: 100%;
            
        }
    }

    @media (min-width: 1921px){
        .artwork-container {
            width: 50%
        }
    }

</style>
