
<script lang="ts">
    import '@fontsource/average-sans';

    import Questionnaire from '#lib/components/Questionnaire.svelte';
    import Canvas from '#lib/components/Canvas.svelte';
    import Speech from '#lib/components/Speech.svelte';

    import type { ArtworkSpec } from '#lib/types/artwork.ts';
    import type { UserAnswers } from '#lib/types/questionnaire.ts';

    import { onMount, tick } from 'svelte';

    type Stage= 'introduction' | 'questionnaire' | 'artwork' | 'conclusion' | 'result';
    const ARTWORK_REVEAL_DURATION = 3000;
    let stage = $state<Stage>('introduction');

    let creation = $state<{
        answers: UserAnswers;
        spec: ArtworkSpec;
    } | null>(null);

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
        stage = 'artwork'

        await tick();

        conclusionTimeout = setTimeout(() => {
            conclusionTimeout = null;

            if(stage === 'artwork'){
                stage = 'conclusion';
            }
        }, ARTWORK_REVEAL_DURATION);
    }
    

    function finishConclusion(){
        stage = 'result'
    }

    function startAgain() {
        clearConclusionTimeout();
        creation = null;
        stage = 'introduction'
    }

    //FOR TESTING PURPOSES - REMEMBER TO REMOVE

    onMount(() => {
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
                <div class="result-actions">
                    <button
                        type="button"
                        onclick={startAgain}
                    >
                        Create another
                    </button>
                </div>

            {/if}

        </section>

    {/if}

</main>



<style>

    :global(:root) {
        --tone-white: #F5F5F5;
        --tone-light: #D0D0D0;
        --tone-mid: #858585;
        --tone-dark: #292929;
        --tone-black: #080808;
    }

    :global(*) {
        box-sizing: border-box;
    }

    :global(html) {
        margin: 0;
        min-height: 100%;
        background: transparent;
    }

    :global(body) {
        margin: 0;
        min-width: 320px;
        min-height: 100vh;
        color: var(--tone-white);
        background: transparent;
        font-family: 'Average Sans', sans-serif;
    }

    :global(button),
    :global(input) {
        font-family: inherit;
    }

    main {
        width: 100%;
        min-height: 100svh;
        background: transparent;
    }

    .result-screen {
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
        margin-top: 10px;
    }

    .result-actions button {
        padding: 12px 24px;
        color: var(--tone-white);
        background: transparent;
        border: 1px solid var(--tone-mid);
        border-radius: 30px;
        cursor: pointer;
        font-size: 1.2rem;
        transition:
            color 200ms ease,
            background 200ms ease,
            border-color 200ms ease;
    }

    .result-actions button:hover {
        color: var(--tone-black);
        background: var(--tone-white);
        border-color: var(--tone-white);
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
