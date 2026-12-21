
<script lang="ts">
    import { onMount } from 'svelte';
    import { gsap } from 'gsap';
    import type { ArtworkSpec } from '#lib/types/artwork.ts';

    let { spec }: { spec: ArtworkSpec } = $props(); //user artwork variables

    let canvasHost: HTMLDivElement;
    let ready = $state(false);
    let errMessage = "";
    let lastApplied = "";

    let sketchScriptPromise: Promise<void> | null = null; //is p5 script loaded

    type AfterFeelingWindow = Window & { //the original sketch was developed in 'global mode' so browser window definition is needed here
        setArtworkSpec?: (next: Partial<ArtworkSpec>) => void;
    };

    function sketchScript(): Promise<void> {
        const sketchWindow = window as AfterFeelingWindow;

        if(typeof sketchWindow.setArtworkSpec === 'function'){
            return Promise.resolve();
        }

        if(!sketchScriptPromise){
            sketchScriptPromise = new Promise ((resolve, reject) => {
                const script = document.createElement('script');

                script.src = '/sketches/manifestation.js'

                script.onload = () => resolve();

                script.onerror = () => {
                    sketchScriptPromise = null;
                    reject(new Error("Could not access the artwork sketch."));
                }
                document.head.appendChild(script);
            })
        }

        return sketchScriptPromise;
    }

    $effect(() => {
        if(!ready || !spec) return;

        const currentSpec = JSON.stringify(spec);

        if(currentSpec !== lastApplied){
            const sketchWindow = window as AfterFeelingWindow;

            sketchWindow.setArtworkSpec?.(spec);
            lastApplied = currentSpec
        }
    })

    onMount(() => {
        let p5Instance: { remove: () => void } | undefined;
        let observer: MutationObserver | undefined;
        let cancelled = false;

        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

        async function initialiseSketch(){
            try{
                const { default: P5Constructor } = await import('p5');
                await sketchScript();
                if(cancelled) return;

                if(!prefersReducedMotion){
                    gsap.set(canvasHost, {
                        autoAlpha: 0
                    })
                }

                observer = new MutationObserver(() => {
                    if(canvasHost.querySelector('canvas')){
                        observer?.disconnect();
                        ready = true;

                        if(!prefersReducedMotion){
                            gsap.fromTo(
                                canvasHost,
                                {
                                    autoAlpha: 0,
                                    scale: 0.965,
                                    filter: 'blur(8px)'
                                },
                                {
                                    autoAlpha: 1,
                                    scale: 1,
                                    filter: 'blur(0px)',
                                    duration: 1.8,
                                    ease: 'power3.out',
                                    clearProps: 'filter,transform,opacity,visibility'
                                }
                            );
                        }
                    }
                })

                observer.observe(canvasHost, {
                    childList: true,
                    subtree: true
                });

                p5Instance = new P5Constructor(
                    undefined,
                    canvasHost
                )
            }
            catch(err){
                console.error("Initialisation error: ", err);
            }
        }

        void initialiseSketch();

        return() => {
            cancelled = true;
            observer?.disconnect();
            gsap.killTweensOf(canvasHost);
            p5Instance?.remove();
            ready = false;
        }
    })
</script>

<div class="artwork-frame">
    <div class="canvas-host" bind:this={canvasHost}></div>
</div>

<style>
    .artwork-frame {
        width: 100%;
        aspect-ratio: 1 / 1;
        overflow: hidden;
        border-radius: 12px;
    }

    .canvas-host {
        width: 100%;
        height: 100%;
        transform-origin: center;
    }

    .canvas-host :global(canvas) {
        display: block;
        width: 100% !important;
        height: 100% !important;
    }
</style>
