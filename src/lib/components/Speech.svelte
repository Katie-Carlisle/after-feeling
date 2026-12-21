<script lang="ts">
    import {onMount, tick} from 'svelte'
    import {gsap} from 'gsap';

    type Props = {
        mode: 'introduction' | 'conclusion';
        onComplete: () => void
    }

    let {mode, onComplete}: Props = $props();

    const introductionSpeeches = [
        'Welcome...',
        'There is something you are carrying now...',
        'Something etched into you...',
        'A lived experience with significance...',
        'Take a moment to visualise it...',
        'It is time to breathe life into this experience...',
        'There is no right answer, no wrong...',
        'Yet it is essential that you are honest.',
        'Let us begin...'
    ]

    const conclusionSpeeches = [
        'What you see in front of you is a manifestation...',
        'A body for your experience...',
        'As you look at it...',
        'It looks back at you...',
        'What would you like to do with it?'
    ]

    const speeches = $derived(mode === 'introduction' ? introductionSpeeches : conclusionSpeeches);

    const INTRO_PAUSE = 'Take a moment to visualise it...';
    const INTRO_PAUSE_DURATION = 2000;

    const speechPauseDuration = 2000;

    let currentIndex = $state(0);
    let currentSpeech = $derived(speeches[currentIndex] ?? '');
    let speechWords = $derived(currentSpeech.trim() ? currentSpeech.trim().split(/\s+/) : []);

    let isInteractive = $state(false);
    let prefersReducedMotion = false;

    let speechRoot: HTMLElement;
    let speechContent: HTMLElement;

    let activeTimeline: ReturnType<typeof gsap.timeline> | null = null;
    let pauseTimeout: ReturnType<typeof setTimeout> | null = null;

    function animateSpeechIn(): Promise<void> {
        const letters = speechContent.querySelectorAll('.speech-letter');

        if(prefersReducedMotion){
            gsap.set(letters, {
                autoAlpha: 1,
                clearProps: 'transform,filter'
            });

            isInteractive = true

            return Promise.resolve();
        }

        return new Promise((resolve) => {
            activeTimeline?.kill();
            isInteractive = false;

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
                );
            }
        })
    }

    function animateSpeechOut(): Promise<void>{

        const letters = speechContent.querySelectorAll('.speech-letter');

        if(prefersReducedMotion){
            return Promise.resolve();
        }

        return new Promise((resolve) => {
            activeTimeline?.kill();

            const timeline = gsap.timeline({
                onComplete: resolve
            })

            activeTimeline = timeline;

            timeline.to(
                letters,
                {
                    autoAlpha: 0,
                    y: -7,
                    duration: 0.3,
                    stagger: 0.009,
                    ease: 'power1.in'
                }
            );
        })
    }

    function waitForPause(duration: number): Promise<void>{
        return new Promise((resolve) => {
            pauseTimeout = setTimeout(() => {
                pauseTimeout = null;
                resolve();
            }, duration)
        })
    }

    async function advanceSpeech(){
        if(!isInteractive) return;
        isInteractive = false;
        await animateSpeechOut()

        if(currentIndex < speeches.length - 1){

            if(mode === 'introduction' && currentSpeech === INTRO_PAUSE){
                await waitForPause(INTRO_PAUSE_DURATION);
            }

            currentIndex ++;
            await tick();
            await animateSpeechIn();
            return;
        }

        onComplete()
    }

    onMount(() => {
        const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
        prefersReducedMotion = motionPreference.matches;

        let cancelled = false

        async function initialiseAnimation(){
            await tick()

            if(cancelled) return;

            await animateSpeechIn();
        }

        void initialiseAnimation();

        return() => {
            cancelled = true;

            if(pauseTimeout !== null){
                clearTimeout(pauseTimeout);
                pauseTimeout = null;
            }

            activeTimeline?.kill();
            gsap.killTweensOf(speechRoot.querySelectorAll('*'))
        }
    })

</script>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (intentional mouse-only interaction) -->
<section
    class="speeches-screen"
    class:can-advance={isInteractive}
    class:conclusion={mode === 'conclusion'}
    bind:this={speechRoot}
    aria-label={mode === 'introduction' ? 'Introduction' : 'Conclusion'}
    onclick={advanceSpeech}
>
    <div class="speeches-card">
        <div
            class="speech-content"
            bind:this={speechContent}
        >
            <h1 aria-label={currentSpeech} aria-live="polite">
                {#each speechWords as word, wordIndex (wordIndex)}
                    <span
                        class="speech-word"
                        aria-hidden="true"
                    >
                        {#each Array.from(word) as character, characterIndex (`${wordIndex}-${characterIndex}`)}

                            <span class="speech-letter">
                                {character}
                            </span>
                        {/each}
                    </span>
                    {#if wordIndex < speechWords.length - 1}
                        {' '}
                    {/if}
                {/each}
            </h1>
        </div>
    </div>
</section>


<style>

    .speeches-screen {
        position: fixed;
        inset: 0;
        z-index: 1000;
        display: grid;
        place-items: center;
        padding: clamp(24px, 8vw, 120px);
        color: var(--tone-white);
        background: transparent;
        cursor: default;
    }

    .speeches-screen.conclusion .speech-content h1 {
        text-shadow:
            0 2px 12px rgba(0, 0, 0, 0.9),
            0 0 28px rgba(0, 0, 0, 0.65);
    }

    .speeches-screen.can-advance {
        cursor: pointer;
    }

    .speeches-card {
        width: 100%;
        max-width: 1100px;
        display: flex;
        flex-direction: column;
        align-items: center;
        background: transparent;
    }


    .speech-content {
        width: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: 10% 0;
        text-align: center;
    }


    .speech-content h1 {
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


    .speech-letter {
        display: inline-block;
        visibility: hidden;
        will-change: transform, opacity, filter;
    }


    @media (max-width: 650px) {

        .speeches-screen {
            padding: 10% 8%;
        }

        .speech-content {
            padding: 10% 0;
        }

        .speech-content h1 {
            max-width: 100%;
            font-size: clamp(2rem, 8vw, 3rem);
        }

    }

</style>

