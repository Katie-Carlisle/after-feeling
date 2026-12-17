
<script lang="ts">
    import '@fontsource/average-sans';
    import Questionnaire from '#lib/components/Questionnaire.svelte';
    import Canvas from '#lib/components/Canvas.svelte';
    import type { ArtworkSpec } from '#lib/types/artwork.ts';
    import type { UserAnswers } from '#lib/types/questionnaire.ts';

    let creation = $state<{
        answers: UserAnswers;
        spec: ArtworkSpec;
    } | null>(null);

    function handleComplete(result: {
        answers: UserAnswers;
        spec: ArtworkSpec;
    }) {
        creation = result;
    }

    function startAgain() {
        creation = null;
    }

</script>

<svelte:head>
    <title>AfterFeeling</title>
</svelte:head>

<main>
    {#if creation === null}
        <Questionnaire onCompletion={handleComplete} />
    {:else}

        <section class="result-screen">
            <header class="result-heading">
                <h1>
                    YOUR MANIFESTATION
                </h1>
            </header>

            <div class="artwork-container">
                <Canvas spec={creation.spec} />
            </div>

            <div class="result-actions">
                <button
                    type="button"
                    onclick={startAgain}
                >
                    Create another
                </button>
            </div>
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
        background: var(--tone-black);
    }

    :global(body) {
        margin: 0;
        min-width: 320px;
        min-height: 100vh;
        color: var(--tone-white);
        background: var(--tone-black);
        font-family: 'Average Sans', sans-serif;
    }

    :global(button),
    :global(input) {
        font-family: inherit;
    }

    main {
        width: 100%;
        min-height: 100svh;
        background: var(--tone-black);
    }

    .result-screen {
        min-height: 100svh;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 28px;
        padding: 50px 20px;
        color: var(--tone-white);
        background:
            radial-gradient(
                ellipse at 50% 45%,
                var(--tone-dark) 0%,
                var(--tone-black) 80%
            );
    }

    .result-heading {
        text-align: center;
    }

    .result-heading h1 {
        margin: 12px 0;
        font-size: clamp(2rem, 4vw, 3.5rem);
        font-weight: 400;
    }


    .artwork-container {
        width: min(100%, 1200px);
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

</style>
