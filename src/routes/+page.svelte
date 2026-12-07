
<script lang="ts">
    import Canvas from '#lib/components/Canvas.svelte';
    import type { ArtworkSpec } from '#lib/types/artwork.ts';

    //temporary artwork specification
    const testArtwork: ArtworkSpec = {
        type: 'confluence',
        intensity: 0.9,
        openness: 0.1,
        flow: 0.1,
        fold: 0.42,
        complexity: 0.62,
        warmth: 0.72,
        seed: 38484
    };
</script>

<svelte:head>
    <title>Data Garden</title>
</svelte:head>

<main>
    <h1>Data Garden</h1>

    <Canvas spec={testArtwork} />
</main>

<style>
    main {
        width: min(100% - 40px, 850px);
        margin: 50px auto;
    }

    h1 {
        margin-bottom: 24px;
    }
</style>
