<script lang="ts">
    import { onMount, tick } from 'svelte';
    import { gsap } from 'gsap';
    import { buildArtworkSpec } from "#lib/utils/buildSpecs.ts";
    import type { ArtworkSpec, ArtworkType } from '#lib/types/artwork.ts'
    import type { UserAnswers, TimePeriod, Temperament } from "#lib/types/questionnaire.ts";

    //background artwork logic
    type BackgroundUpdate = {
        progress?: number;
        response?: boolean;
        generating?: boolean;
        retreat?: boolean;
    }

    type BackgroundWindow = Window & {
        updateBackground?: (state: BackgroundUpdate) => void;

    }

    function sendBackgroundUpdate(state: BackgroundUpdate){
        if(typeof window === 'undefined') return;

        (window as BackgroundWindow).updateBackground?.(state);
    }

    function getBackgroundProgress(index = currentQuestion){
        return index / (steps.length - 1);
    }

    //background artwork logic end

    type NumericAnswerKey = 'intensity' | 'openness' | 'flow' | 'fold' | 'complexity' | 'warmth';
    type StepKey = keyof UserAnswers

    type SliderRange = {
        min: number;
        max: number;
    }

    type Result = {
        answers: UserAnswers;
        spec: ArtworkSpec
    }

    let { onCompletion }: { onCompletion: (result: Result) => void } = $props();

     const steps: {
        key: StepKey;
        question: string;
    }[] = [
        {
            key: 'artworkType',
            question: 'What are you recalling?',
        },
        {
            key: 'intensity',
            question: 'How much focus does it occupy within your mind?',
        },
        {
            key: 'openness',
            question: 'Would you share it with another person?',
        },
        {
            key: 'flow',
            question: 'Where did it originate?',
        },
        {
            key: 'timePeriod',
            question: 'When is it rooted?'
        },
        {
            key: 'fold',
            question: '',
        },
        {
            key: 'complexity',
            question: 'Do you understand it?',
        },
        {
            key: 'temperament',
            question: "What is its temperament?"
        },
        {
            key: 'warmth',
            question: '',
        },
    ];

    const artworkOptions: {
        value: ArtworkType;
        label: string;
    }[] = [
        {
            value: 'confluence',
            label: 'An emotion...',
        },
        {
            value: 'undulation',
            label: 'A sensation...',
        },
        {
            value: 'orbit',
            label: 'A memory...',
        },
        {
            value: 'bloom',
            label: 'A dream or premonition...',
        },
    ];

    const timePeriodOptions: {
        value: TimePeriod;
        label: string;
    }[] = [
        {
            value: 'past',
            label: 'In the past...'
        },
        {
            value: 'present',
            label: 'In the present...'
        },
        {
            value: 'future',
            label: 'In the future...'
        },
    ]

    const temperamentOptions: {
        value: Temperament;
        label: string;
    }[] = [
        {
            value: 'friendly',
            label: 'Friendly...'
        },
        {
            value: 'unfriendly',
            label: 'Unfriendly...'
        }
    ]

     
    const numericPrompts: Record<
        'intensity' | 'openness' | 'flow' | 'complexity',
        { low: string; high: string }
    > = {
        intensity: {
            low: 'Only a little...',
            high: 'All of my focus...'
        },
        openness: {
            low: "It's a secret...",
            high: 'I could tell anybody...'
        },
        flow: {
            low: 'Within myself...',
            high: 'Outside of myself...'
        },
        complexity: {
            low: 'I understand it entirely...',
            high: "I don't understand it at all..."
        },
    };

    const foldRanges: Record<TimePeriod, SliderRange> = {
        past: {
            min: 0,
            max: 1 / 3
        },
        present: {
            min: 1 / 3,
            max: 2 / 3
        },
        future: {
            min: 2 / 3,
            max: 1
        }
    }

    const warmthRanges: Record<Temperament, SliderRange> = {
        friendly: {
            min: 0.5,
            max: 1
        },
        unfriendly: {
            min: 0,
            max: 0.5
        }
    }

    let currentQuestion = $state(0);

    let answers = $state<UserAnswers>({
        artworkType: null,
        intensity: 0.5,
        openness: 0.5,
        flow: 0.5,
        fold: null,
        complexity: 0.5,
        warmth: null,
        timePeriod: null,
        temperament: null,

        words: '', //unused currently
    })

    let errMsg = $state('');
    let isInteractive = $state(false);

    let questionnaireRoot: HTMLElement; //animation
    let questionContent: HTMLElement;
    let questionFooter: HTMLElement;

    let prefersReducedMotion = false;
    let activeTimeline: ReturnType<typeof gsap.timeline> | null = null;

    let currentQuestionKey = $derived(steps[currentQuestion].key);

    let currentQuestionTitle = $derived.by(() => {
        if(currentQuestionKey === 'flow'){
            if(answers.artworkType === 'orbit'){
                return 'What reminded you of it?'
            }
        }
        if(currentQuestionKey === 'fold'){
            if(answers.timePeriod === 'past'){
                return 'How far in the past?'
            }
            if(answers.timePeriod === 'present'){
                return 'How immediately in the present?'
            }
            if(answers.timePeriod === 'future'){
                return 'How far in the future?'
            }
            return 'How far is it rooted in time?'
        }
        if(currentQuestionKey === 'warmth'){
            if(answers.temperament === 'friendly'){
                return 'How friendly?'
            }
            if(answers.temperament === 'unfriendly'){
                return 'How unfriendly?'
            }
            return 'How strongly does it lean into that temperament?'
        }
        return steps[currentQuestion].question
    })

    let titleWords = $derived(currentQuestionTitle.split(/\s+/));

    let currentNumericKey = $derived(isNumericAnswerKey(currentQuestionKey) ? currentQuestionKey : null);

    let sliderPosition = $derived.by(() => {
        if(currentNumericKey === null){
            return 50;
        }

        const range = getSliderRange(currentNumericKey)
        const value = answers[currentNumericKey]

        if(value === null){
            return 50
        }

        return Math.min(
            100, Math.max(0, ((value - range.min) / (range.max - range.min)) * 100)
        )
    })

    let sliderLabels = $derived.by(() => {
        if(currentNumericKey === null){
            return null
        }
        return getSliderLabels(currentNumericKey)
    })

    let canContinue = $derived.by(() => {
        const key = currentQuestionKey;

        if(key === 'artworkType'){
            return answers.artworkType !== null;
        }

        if(key === 'timePeriod'){
            return answers.timePeriod !== null;
        }

        if(key === 'temperament'){
            return answers.temperament !== null;
        }

        if(isNumericAnswerKey(key)){
            const value = answers[key];
            return value !== null && Number.isFinite(value);
        }

        return false;
    })

    let sparkleLayer: HTMLSpanElement | undefined;
    let lastSparkleX: number | null = null;
    let lastSparkleAt = 0;
    let sparkleIndex = 0;
    const sparkles = [
        '✧',
        '✦',
        '⋆',
        '·'
    ];

    function isNumericAnswerKey( key: StepKey ): key is NumericAnswerKey {
        return [
            'intensity',
            'openness',
            'flow',
            'fold',
            'complexity',
            'warmth'
        ].includes(key as NumericAnswerKey);
    }

    function getSliderRange(
        key: NumericAnswerKey
    ): SliderRange {

        if(key === 'fold'){
            const period = answers.timePeriod;

            return period !== null ? foldRanges[period] : {min: 0, max : 1 / 3}
        }

        if(key === 'warmth'){
            const temperament = answers.temperament
            return temperament !== null ? warmthRanges[temperament] : { min: 0, max: 0.5 }
        }

        return{
            min: 0,
            max: 1
        }
    }

    function getSliderLabels(
        key: NumericAnswerKey
    ): { 
        low: string;
        high: string;
    }{
        if(key === 'flow' && answers.artworkType === 'orbit'){
            return{
                low: 'I remembered out of the blue...',
                high: 'An external stimulus...'
            }
        }

        if(key === 'fold'){
            switch(answers.timePeriod){
                case 'past':
                    return{
                        low: 'Very recently...',
                        high: 'Far in the past...'
                    }
                case 'present':
                    return{
                        low: 'Generally around this time...',
                        high: 'Right this second...'
                    }
                case 'future':
                    return{
                        low: 'In the immediate future...',
                        high: 'Way off in the distance...'
                    }
                default:
                    return{
                        low: 'More generally...',
                        high: 'Very strongly in this time period...'
                    }
            }
        }

        if(key === 'warmth'){
            if(answers.temperament === 'friendly'){
                return{
                    low: 'Like an acquaintance...',
                    high: 'Like a soulmate...'
                }
            }
            if(answers.temperament === 'unfriendly'){
                return{
                    low: 'Like a nemesis...',
                    high: 'Only slightly aloof...'
                }
            }
            return {
                low: 'More unfriendly...',
                high: 'More friendly...'
            };
        }

        return numericPrompts[key];

    }

    function selectArtwork(value: ArtworkType, button: HTMLButtonElement){

        const wasMemory = answers.artworkType === 'orbit'
        const isMemory = value === 'orbit';

        if(wasMemory !== isMemory){
            answers.flow = 0.5
        }
        
        answers.artworkType = value;
        animateButtonShine(button)
    }

    function selectTimePeriod(value: TimePeriod, button: HTMLButtonElement){
        if(answers.timePeriod !== value || answers.fold === null){
            const range = foldRanges[value];

            answers.fold = (range.min + range.max) / 2;
        }

        answers.timePeriod = value;
        animateButtonShine(button);
    }

    function selectTemperament(value: Temperament, button: HTMLButtonElement){
        if(answers.temperament !== value || answers.warmth === null){
            const range = warmthRanges[value]
            answers.warmth = (range.min + range.max) / 2;
        }

        answers.temperament = value;
        animateButtonShine(button);
    }

    function updateSlider(event: Event){
        const key = currentNumericKey;

        if(key === null) return;

        const input = event.currentTarget as HTMLInputElement;
        const position = Number(input.value) / 100;
        const range = getSliderRange(key);

        answers[key] = range.min + position * (range.max - range.min);

        EmitSliderSparkles(Number(input.value))
    }


    function beginSliderTrail(event: Event){
        const input = event.currentTarget as HTMLInputElement;

        if(!sparkleLayer) return;
        const width = sparkleLayer.clientWidth;
        
        lastSparkleX = (Number(input.value) / 100) * width;
        lastSparkleAt = performance.now();
    }

    function EmitSliderSparkles(position: number){
        if (prefersReducedMotion || !sparkleLayer) return;

        const width = sparkleLayer.clientWidth;
        if(width === 0) return;

        const currentX = (position / 100) * width;
        const now = performance.now();

        if(lastSparkleX === null){
            lastSparkleX = currentX;
            lastSparkleAt = now;
            return
        }

        const distance = currentX - lastSparkleX;
        const absoluteDistance = Math.abs(distance);

        if(absoluteDistance < 7 || now - lastSparkleAt < 18 && absoluteDistance < 14){
            return
        }

        const direction = Math.sign(distance);
        const previousX = lastSparkleX;

        const particleCount = Math.min(3, Math.max(1, Math.floor(absoluteDistance / 18)));

        for(let i = 0; i < particleCount; i ++){
            const progress = (i + 1) / particleCount;

            const x = gsap.utils.interpolate(previousX, currentX, progress)

            const y = gsap.utils.random(-4, 4);
            const driftX = x - direction * gsap.utils.random(8, 18)
            const driftY = y + gsap.utils.random(-12, 12)

            const particle = document.createElement('span');
            particle.className = 'slider-sparkle';
            particle.textContent = sparkles[sparkleIndex % sparkles.length];
            particle.setAttribute('aria-hidden', 'true');
            particle.style.fontSize = `${gsap.utils.random(9, 14)}px`;
            sparkleIndex++;

            sparkleLayer.appendChild(particle);

            while(sparkleLayer.childElementCount > 36){
                sparkleLayer.firstElementChild?.remove();
            }

            gsap.set(particle, {
                x,
                y,
                xPercent: -50,
                yPercent: -50,
                scale: 0.25,
                rotation: gsap.utils.random(-25, 25),
                autoAlpha: 0
            });

            const particleTimeline = gsap.timeline({
                onComplete: () => {
                    particle.remove();
                }
            })

            particleTimeline.to(particle, {
                autoAlpha: 0.9,
                scale: 0.9,
                duration: 0.08,
                ease: 'none'
            });

            particleTimeline.to(particle, {
                x: driftX,
                y: driftY,
                scale: 0.15,
                rotation: gsap.utils.random(-90, 90),
                autoAlpha: 0,
                duration: gsap.utils.random(0.35, 0.55),
                ease: 'power2.out'
            });

            lastSparkleX = currentX;
            lastSparkleAt = now;

        }
    }

    function animateQuestionIn(): Promise<void> {
        if(prefersReducedMotion){
            isInteractive = true;
            return Promise.resolve()
        }

        return new Promise((resolve) => {
            activeTimeline?.kill();
            isInteractive = false;

            const letters = questionContent.querySelectorAll('.question-letter')
            const options = questionContent.querySelectorAll('.choice-button')
            const slider = questionContent.querySelectorAll('.slider-container')
            const sliderLabels = questionContent.querySelectorAll('.slider-labels span')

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

            if(options.length){
                timeline.fromTo(
                    options,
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
            if(slider){
                timeline.fromTo(
                    slider,
                    {
                        autoAlpha: 0,
                        y: 12,
                        scale: 0.985
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        scale: 1,
                        duration: 0.85,
                        ease: 'power2.out'
                    },
                    '-=0.1'
                );

            }
            if (sliderLabels.length) {
                timeline.fromTo(
                    sliderLabels,
                    {
                        autoAlpha: 0,
                        y: 5
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.80,
                        stagger: 0.6,
                        ease: 'power2.out'
                    },
                    '-=0.15'
                );
            }

            timeline.fromTo(
                questionFooter,
                {
                    autoAlpha: 0,
                    y: 8
                },
                {
                    autoAlpha: 1,
                    y: 0,
                    duration: 0.8,
                    ease: 'power2.out'
                },
                '-=0.1'
            );
        })
    }

    function animateQuestionOut(): Promise<void>{
        if(prefersReducedMotion){
            return Promise.resolve();
        }

        return new Promise((resolve) => {
            activeTimeline?.kill();

            const elements = questionContent.querySelectorAll('.question-letter, .choice-button, .slider-container');
            const timeline = gsap.timeline({
                onComplete: resolve
            })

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

            timeline.to(
                questionFooter,
                {
                    autoAlpha: 0,
                    y: 5,
                    duration: 0.24,
                    ease: 'power1.in'
                },
                0
            );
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
            })
        })

        allButtons.forEach((choice) => {
            gsap.killTweensOf(choice, 'boxShadow');
            gsap.set(choice, {
                clearProps: 'boxShadow'
            });
        });

        const shine = button.querySelector<HTMLElement>('.button-shine')
        if(!shine) return;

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

    async function goBack(){
        if(currentQuestion <= 0 || !isInteractive){
            return;
        }

        isInteractive = false;

        sendBackgroundUpdate({
            progress: getBackgroundProgress(currentQuestion - 1),
            retreat: true
        })

        await animateQuestionOut();
        currentQuestion--;


        errMsg = '';

        await tick();
        await animateQuestionIn();
    }

    async function goForward(){
        if (!canContinue || !isInteractive) {
            return;
        }

        isInteractive = false;
        errMsg = '';

        if(currentQuestion < steps.length - 1){
            await animateQuestionOut();
            currentQuestion++;

            sendBackgroundUpdate({
                progress: getBackgroundProgress(),
                response: true
            })

            await tick();
            await animateQuestionIn();

            return;
        }

        try{
            const spec = buildArtworkSpec(answers);
            const completedAnswers: UserAnswers = {
                ...answers
            }

            sendBackgroundUpdate({
                progress: 1,
                response: true,
                generating: true
            })

            await animateQuestionOut();

            onCompletion({
                answers: completedAnswers,
                spec
            })

        }
        catch(err){
            errMsg = err instanceof Error ? err.message : "Something went wrong.";
            isInteractive = true;
        }
    }

    onMount(() => {
        const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
        prefersReducedMotion = motionPreference.matches;

        let cancelled = false;

        sendBackgroundUpdate({
            progress: 0
        });

        async function initialiseAnimation(){
            await tick();
            if(cancelled) return;
            await animateQuestionIn();
        }

        void initialiseAnimation();

        return () => {
            cancelled = true;
            activeTimeline?.kill();
            gsap.killTweensOf(questionnaireRoot.querySelectorAll('*'))
        }

    })
    

</script>

<section
    class="questionnaire-screen"
    bind:this={questionnaireRoot}
>

    <div class="question-card">

        <div
            class="question-content"
            bind:this={questionContent}
        >
            <h1 aria-label={currentQuestionTitle}>
                {#each titleWords as word, wordIndex (wordIndex)}
                    <span
                        class="question-word"
                        aria-hidden="true"
                    >
                       {#each Array.from(word) as character, characterIndex (`${wordIndex}=${characterIndex}`)}
                       <span class="question-letter">{character}</span>
                       {/each}
                    </span>

                    {#if wordIndex < titleWords.length - 1}
                        {''}
                    {/if}
                {/each}
            </h1>

            {#if currentQuestionKey === 'artworkType'}
                <div class="choice-row">
                    {#each artworkOptions as option (option.value)}
                        <button
                            type="button"
                            class="choice-button"
                            class:selected={answers.artworkType === option.value}
                            aria-pressed={answers.artworkType === option.value}
                            disabled={!isInteractive}
                            onclick={(event) => selectArtwork(option.value, event.currentTarget)}
                        >
                            <span class="button-shine" aria-hidden="true"></span>
                            <span class="choice-question">
                                {option.label}
                            </span>
                        </button>
                    {/each}
                </div>

            {:else if currentQuestionKey === 'timePeriod'}
                <div class="choice-row">
                    {#each timePeriodOptions as option (option.value)}
                        <button
                            type="button"
                            class="choice-button"
                            class:selected={answers.timePeriod === option.value}
                            aria-pressed={answers.timePeriod === option.value}
                            disabled={!isInteractive}
                            onclick={(event) => selectTimePeriod(option.value, event.currentTarget)}
                        >
                            <span class="button-shine" aria-hidden="true"></span>
                            <span class="choice-question">
                                {option.label}
                            </span>
                        </button>
                    {/each}
                </div>

            {:else if currentQuestionKey === 'temperament'}
                <div class="choice-row">
                    {#each temperamentOptions as option (option.value)}
                        <button
                            type="button"
                            class="choice-button"
                            class:selected={answers.temperament === option.value}
                            aria-pressed={answers.temperament === option.value}
                            disabled={!isInteractive}
                            onclick={(event) => selectTemperament(option.value, event.currentTarget)}
                        >
                            <span class="button-shine" aria-hidden="true"></span>
                            <span class="choice-question">
                                {option.label}
                            </span>
                        </button>
                    {/each}
                </div>

            {:else if currentNumericKey !== null}

                <div class="slider-container">
                    <label
                        for="answer-slider"
                        class="visually-hidden"
                    >
                        {currentQuestionTitle}
                    </label>
                    <div class="slider-control">
                        <div class="slider-track" aria-hidden="true">
                            <span class="slider-rail"></span>
                            <span
                                class="slider-fill"
                                style={`width: ${sliderPosition}%`}
                            ></span>
                            <span
                                class="slider-thumb"
                                style={`left: ${sliderPosition}%`}
                            >
                                <span class="slider-thumb-core"></span>
                            </span>
                            <span
                                class="slider-sparkle-layer"
                                bind:this={sparkleLayer}
                            ></span>
                        </div>
                        <input
                            id="answer-slider"
                            class="answer-slider"
                            type="range"
                            min="0"
                            max="100"
                            step="any"
                            value={sliderPosition}
                            disabled={!isInteractive}
                            onpointerdown={beginSliderTrail}
                            onkeydown={beginSliderTrail}
                            oninput={updateSlider}
                        />
                    </div>

                    {#if sliderLabels}

                        <div class="slider-labels">
                            <span>
                                {sliderLabels.low}
                            </span>
                            <span>
                                {sliderLabels.high}
                            </span>
                        </div>
                    {/if}
                </div>
            {/if}


            {#if errMsg}
                <p class="error-message" role="alert">
                    {errMsg}
                </p>
            {/if}

        </div>

        <footer
            class="question-footer"
            bind:this={questionFooter}
        >
            <button
                type="button"
                class="back-button"
                onclick={goBack}
                disabled={currentQuestion === 0 || !isInteractive}
            >
                Previous
            </button>

            <button
                type="button"
                class="continue-button"
                onclick={goForward}
                disabled={!canContinue || !isInteractive}
            >
                {#if currentQuestion === steps.length - 1}
                    Generate artwork
                {:else}
                    Continue
                {/if}
            </button>
        </footer>

    </div>

</section>


<style>
    .questionnaire-screen {
        display: grid;
        place-items: center;
        color: var(--tone-white);
        background: transparent;
        transform: translateY(-5%)
    }

    .question-card {
        width: 85%;
        box-sizing: border-box;
        padding: clamp(10%, 5vw, 20%);
        background: transparent;
        border: none;
        border-radius: 18px;
    }

    .question-content {
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: 10% 0;
        text-align: center;
    }


    .question-content h1 {
        max-width: 90%;
        margin: 0 auto 5%;
        color: var(--tone-white);
        font-size: clamp(2.5rem, 5vw, 4.5rem);
        font-weight: 400;
        line-height: 1.2;
        letter-spacing: -0.025em;
        white-space: pre-wrap;
        text-shadow: 0px 0px 20px rgba(255, 255, 255, 0.5);
        margin-bottom: 5%;
    }


    .question-letter {
        display: inline-block;
        will-change: transform, opacity, filter;
    }

    .choice-row {
        width: 100%;
        max-width: 1100px;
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
        padding: 12px 12px;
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
        background: linear-gradient(
            110deg,
            transparent 0%,
            color-mix(in srgb, var(--tone-white) 8%, transparent) 35%,
            color-mix(in srgb, var(--tone-white) 55%, transparent) 50%,
            color-mix(in srgb, var(--tone-white) 8%, transparent) 65%,
            transparent 100%
        );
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
        border-color: var(--tone-light);
        box-shadow: 0 0 15px 1px rgba(245, 245, 245, 0.43), 0 0 42px 5px color-mix(in srgb, var(--tone-white) 10%, transparent);
    }

    .choice-button:disabled {
        opacity: 1;
        cursor: default;
    }

    .choice-question {
        font-size: clamp(1rem, 2vw, 1.65rem);
        line-height: 1.35;
    }

    .question-word {
        display: inline-block;
        white-space: nowrap;
    }

    .question-letter {
        display: inline-block;
        will-change: transform, opacity, filter;
    }

    .slider-control {
        position: relative;
        width: 100%;
        height: 48px;
        display: flex;
        align-items: center;
        overflow: visible;
    }

    .slider-track {
        position: relative;
        width: 100%;
        height: 2px;
    }

    .slider-rail {
        position: absolute;
        inset: 0;
        height: 2px;
        background: var(--tone-mid);
    }

    .slider-fill {
        position: absolute;
        top: 0;
        left: 0;
        height: 2px;
        background: var(--tone-white);
    }

    .slider-thumb {
        position: absolute;
        top: 50%;
        width: 30px;
        height: 30px;
        display: flex;
        align-items: center;
        justify-content: center;
        transform: translate(-50%, -50%);
        pointer-events: none;
        z-index: 2;
    }

    .slider-thumb-core {
        width: 20px;
        height: 20px;
        background: var(--tone-white);
        border-radius: 50%;
        box-shadow: 0 0 7px var(--tone-light);
    }

    .slider-sparkle-layer {
        position: absolute;
        inset: 0;
        overflow: visible;
        pointer-events: none;
        z-index: 4;
    }

    :global(.slider-sparkle) {
        position: absolute;
        top: 50%;
        left: 0;
        display: block;
        color: var(--tone-white);
        line-height: 1;
        pointer-events: none;
        user-select: none;
        will-change: transform, opacity;
        text-shadow: 0 0 7px var(--tone-light);
    }

    .answer-slider {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 48px;
        margin: 0;
        opacity: 0;
        cursor: pointer;
        z-index: 5;
        touch-action: pan-y;
    }

    .answer-slider:disabled {
        cursor: default;
    }

    .slider-control:focus-within .slider-thumb-core {
        filter: drop-shadow(0 0 6px var(--tone-white));
    }

    .slider-labels {
        display: flex;
        justify-content: space-between;
        gap: 30px;
        margin-top: 22px;
        color: var(--tone-mid);
        font-size: clamp(1rem, 1.8vw, 1.5rem);
        line-height: 1.5;
    }

    .slider-labels span {
        max-width: 48%;
    }

    .slider-labels span:last-child {
        text-align: right;
    }

    .question-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding-top: 20px;
    }

    .back-button,
    .continue-button {
        min-height: 44px;
        padding: 8px 22px;
        border-radius: 30px;
        box-shadow: 0px 0px 20px rgba(255, 255, 255, 0.5);
        cursor: pointer;
        font: inherit;
        font-size: 1.2rem;
        transition: color 200ms ease, background 200ms ease, opacity 200ms ease;
    }

    .back-button {
        color: var(--tone-light);
        background: transparent;
        border: 1px solid var(--tone-mid);
    }

    .continue-button {
        color: var(--tone-black);
        background: var(--tone-white);
        border: 1px solid var(--tone-white);
    }

    .back-button:hover:not(:disabled) {
        color: var(--tone-white);
        background: color-mix(
            in srgb,
            var(--tone-light) 12%,
            transparent
        );
    }

    .continue-button:hover:not(:disabled) {
        background: var(--tone-light);
        border-color: var(--tone-light);
    }

    .back-button:disabled,
    .continue-button:disabled {
        opacity: 0.3;
        cursor: not-allowed;
    }

    .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
    }

    .error-message {
        color: var(--tone-light);
        font-size: 1rem;
        margin-top: 20px;
    }

    @media (max-width: 650px) {
        .questionnaire-screen {
            width: 100%;
            padding: 10% 10%;
        }

        .question-card {
            padding: 10% 8%;
            min-width: 400px;
        }

        .question-content {
            min-height: 60%;
            padding: 10% 0;
        }

        .question-content h1 {
            margin-bottom: 10%;
        }

        .choice-row {
            gap: 10%;
        }

        .choice-button {
            min-height: 5%;
            padding: 5% 8%;
            border-radius: 30%;
        }

        .choice-question {
            font-size: 0.6rem;
        }

        .slider-container {
            width: 90%;
        }

        .slider-labels {
            gap: 12%;
            font-size: 1rem;
        }

        .back-button,
        .continue-button {
            padding: 2% 5%;
            font-size: 1.05rem;
        }

    }

    @media (prefers-reduced-motion: reduce) {
        .choice-button,
        .back-button,
        .continue-button,
        .slider-fill {
            transition: none;
        }
    }

</style>