<script lang="ts">
    import { onMount } from 'svelte';
    import type p5 from 'p5'

    type BackgroundState = {
        progress?: number;
        response?: boolean;
        generating?: boolean;
        retreat?: boolean;
    }

    type BackgroundP5 = p5 & { setAmbientState?: (state: BackgroundState) => void }

    type BackgroundWindow = Window & {
        createAmbientBackgroundSketch?: (instance: p5) => void;
        _AMBIENT_BACKGROUND_EMBEDDED__?: boolean;
        updateBackground?: (state: BackgroundState) => void;
    }

    let canvasHost: HTMLDivElement;
    let p5Instance: BackgroundP5 | undefined;
    let sketchScriptPromise: Promise<void> | null = null;
    
    function loadSketchScript(sketchWindow: BackgroundWindow): Promise<void>{
        if(sketchWindow.createAmbientBackgroundSketch){
            return Promise.resolve()
        }

        if(!sketchScriptPromise){
            sketchWindow._AMBIENT_BACKGROUND_EMBEDDED__ = true
            sketchScriptPromise = new Promise((resolve, reject) => {
                const script = document.createElement('script')
                script.src = '/sketches/ambient.js'
                script.onload = () => resolve();
                script.onerror = () => {
                    sketchScriptPromise = null;
                    delete sketchWindow._AMBIENT_BACKGROUND_EMBEDDED__;
                    reject(new Error("Error loading background."))
                }

                document.head.appendChild(script);
            })
        }

        return sketchScriptPromise;
    }

    onMount(() => {
        let cancelled = false;
        const sketchWindow = window as BackgroundWindow;

        let pendingState: BackgroundState = {
            progress: 0
        }

        sketchWindow.updateBackground = (state) => {
            pendingState ={
                ...pendingState,
                ...state
            };

            p5Instance?.setAmbientState?.(state);
        }

        async function initialiseBackground(){
            try{
                const{ default: P5Constructor } = await import('p5');

                await loadSketchScript(sketchWindow);
                delete sketchWindow._AMBIENT_BACKGROUND_EMBEDDED__

                if(cancelled) return;

                const sketchCreator = sketchWindow.createAmbientBackgroundSketch;
                if(!sketchCreator){
                    throw new Error('Error with background sketch creator.')
                }

                p5Instance = new P5Constructor(sketchCreator, canvasHost) as BackgroundP5
                p5Instance.setAmbientState?.(pendingState)

                sketchWindow.updateBackground = (state) => {
                    p5Instance?.setAmbientState?.(state)
                }
            }
            catch(err){
                console.error('Error occured with background initialisation: ', err)
            }
        }

        void initialiseBackground();

        return() => {
            cancelled = true;
            delete sketchWindow.updateBackground;
            p5Instance?.remove()
            p5Instance = undefined;
        }
    })
    
</script>

<div
    class="ambient-background"
    bind:this={canvasHost}
    aria-hidden="true"
></div>


<style>
    .ambient-background {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;

        background: #202333;
        z-index: -1;
        pointer-events: none;
    }

    .ambient-background :global(canvas) {
        position: absolute;
        inset: 0;
        display: block;
        width: 100% !important;
        height: 100% !important;
    }

</style>