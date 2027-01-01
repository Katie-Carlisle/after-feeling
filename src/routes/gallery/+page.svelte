<script lang="ts">
    import { onMount, tick } from 'svelte';
    import { gsap } from 'gsap';
    import Canvas from '#lib/components/Canvas.svelte';
    import type { GalleryArtwork } from '#lib/types/gallery.ts';
    import type { PageProps } from './$types';

    let { data }: PageProps = $props();

     let artworks = $state<GalleryArtwork[]>([...data.artworks]);

     $effect(() => {
        artworks = [...data.artworks];
    });

    let searchQuery = $state('');
    let selectedArtworkId = $state<string | null>(artworks[0]?.id ?? null);
    let filteredArtworks = $derived.by(() => {
        const query = searchQuery.trim().toLocaleLowerCase();
        if(!query){
            return artworks
        }
        return artworks.filter((artwork) => artwork.title.toLocaleLowerCase().includes(query));
    })

    let selectedArtwork = $derived(filteredArtworks.find((artwork) => artwork.id === selectedArtworkId) ?? filteredArtworks[0] ?? null);
    let selectedIndex = $derived(selectedArtwork ? filteredArtworks.findIndex((artwork) => artwork.id === selectedArtwork.id): -1);

    const MAX_TITLE_LENGTH = 80;

    let isRenaming = $state(false);
    let draftTitle = $state('');
    let isSavingTitle = $state(false);
    let renameInput: HTMLInputElement;

    const galleryHeadingWords = ['Your', 'gallery'];

    type RenameResponse = {
        artwork?: {
            id: string;
            title: string;
        };
        error?: string;
    }

    function beginRename(){
        if(!selectedArtwork) return;

        draftTitle = selectedArtwork.title;
        renameError = '';
        actionError = '';
        isConfirmingDelete = false;
        isRenaming = true;

        void focusRenameInput();
    }

    async function focusRenameInput(){
        await tick();
        renameInput?.focus();
        renameInput?.select();
    }

    function cancelRename() {
        isRenaming = false;
        draftTitle = '';
        renameError = '';
    }

    let renameError = $state('');

    async function saveRename(){
        if(!selectedArtwork || isSavingTitle) return;

        const newTitle = draftTitle.trim();
        if(!newTitle || newTitle.length > MAX_TITLE_LENGTH){
            renameError = `Please enter a title between 1 and ${MAX_TITLE_LENGTH} characters.`;
            return;
        }

        if(newTitle === selectedArtwork.title){
            cancelRename();
            return;
        }

        isSavingTitle = true;
        renameError = '';

        try{
            const response = await fetch(`/api/artworks/${encodeURIComponent(selectedArtwork.id)}`,
                {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ title: newTitle })
                }
            );

            const result = await response.json() as RenameResponse;

            if(!response.ok){
                throw new Error(result.error ?? 'Unable to rename this artwork.');
            }
            if(!result.artwork){
                throw new Error('The artwork was renamed, but no updated record was returned.');
            }

            artworks = artworks.map((artwork) => artwork.id === result.artwork!.id ? {
                ...artwork,
                title: result.artwork!.title
            }: artwork);

            isRenaming = false;
            draftTitle = '';
        } catch(err){
            renameError = err instanceof Error ? err.message : 'Something went wrong with renaming your artwork.';
        } finally {
            isSavingTitle = false;
        }
    }

    let isConfirmingDelete = $state(false);
    let isDeleting = $state(false);
    let actionError = $state('');

    function beginDelete(){
        isRenaming = false;
        isConfirmingDelete= true;
        actionError = '';
    }

    function cancelDelete() {
        isConfirmingDelete = false;
        actionError = '';
    }

    async function deleteArtwork(){
        if(!selectedArtwork || isDeleting) return;

        const artworkId = selectedArtwork.id;
        const artworkIndex = selectedIndex;

        isDeleting = true;
        actionError = '';

        try{
            const response = await fetch(`/api/artworks/${encodeURIComponent(artworkId)}`,
                {
                    method: 'DELETE'
                }
            );

            if(!response.ok){
                let errorMessage = 'Unable to delete artwork.';
            

                try{
                    const result = await response.json() as { error?: string; };
                    errorMessage = result.error ?? errorMessage;
                } catch{

                }

                throw new Error(errorMessage);
            }

            const remainingArtworks = artworks.filter((artwork) => artwork.id !== artworkId);
            const query = searchQuery.trim().toLocaleLowerCase();
            const remainingMatches = remainingArtworks.filter((artwork) => artwork.title.toLocaleLowerCase().includes(query));
            const nextArtwork = remainingMatches[Math.min(artworkIndex, remainingMatches.length - 1)] ?? null;

            artworks = remainingArtworks;
            selectedArtworkId = nextArtwork?.id ?? null;
            isConfirmingDelete = false;
            isRenaming = false;
        } catch (err){
            actionError = err instanceof Error ? err.message : 'Something went wrong with deleting your artwork.';
        } finally {
            isDeleting = false;
        }
    }

    async function showArtworkAt(index: number) {
        const nextArtwork = filteredArtworks[index];

        if(!nextArtwork || nextArtwork.id === selectedArtworkId || isChangingArtwork) return;

        if(prefersReducedMotion || !artworkStage){
            selectedArtworkId = nextArtwork.id;
            await tick();
            animateArtworkDetails();
            return;
        }

        isChangingArtwork = true;
        artworkTransition?.kill();

        gsap.killTweensOf([artworkStage, artworkDetails]);

        await new Promise<void>((resolve) => {
            gsap.to(artworkStage, {
                autoAlpha: 0,
                filter: 'blur(8px)',
                duration: 0.4,
                ease: 'power2.inOut',
                onComplete: resolve
            });
        });

        selectedArtworkId = nextArtwork.id;

        await tick();

        await new Promise<void>((resolve) => {
            artworkTransition = gsap.timeline({
                onComplete: () => {
                    isChangingArtwork = false;
                    artworkTransition = null;
                    resolve();
                }
            });

            artworkTransition.fromTo(
                artworkStage,
                {
                    autoAlpha: 0,
                    filter: 'blur(8px)'
                },
                {
                    autoAlpha: 1,
                    filter: 'blur(0px)',
                    duration: 1,
                    ease: 'power3.out',
                    clearProps: 'filter,opacity,visibility'
                },
                0
            );

            if (artworkDetails) {
                artworkTransition.fromTo(
                    artworkDetails,
                    {
                        autoAlpha: 0,
                        y: 8,
                        filter: 'blur(3px)'
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        filter: 'blur(0px)',
                        duration: 0.7,
                        ease: 'power2.out',
                        clearProps: 'filter,transform,opacity,visibility'
                    },
                    0.15
                );

            }

        });
    }

    function goPrevious(){
        if(selectedIndex <= 0) return;
        void showArtworkAt(selectedIndex - 1);
    }

    function goNext(){
        if(selectedIndex < 0) return;
        if(selectedIndex >= filteredArtworks.length - 1) return;

        void showArtworkAt(selectedIndex + 1);
    }

    async function updateSearch(value: string){
        searchQuery = value;
        await tick();
        animateArtworkDetails();
    }

    const dateFormatter = new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC'
    })

    function formatCreatedAt(value: string): string{
        const date = new Date(value);

        if(Number.isNaN(date.getTime())){
            return 'Unavailable date.'
        }

        return dateFormatter.format(date);
    }

    function paddedNumber(value: number): string{
        return String(value).padStart(2, '0');
    }

    let galleryRoot: HTMLElement;
    let artworkDetails: HTMLDivElement;
    let artworkStage: HTMLDivElement;
    let isChangingArtwork = $state(false);
    let artworkTransition: ReturnType<typeof gsap.timeline> | null = null;

    let prefersReducedMotion = false;
    let activeTimeline: ReturnType<typeof gsap.timeline> | null = null;

    function animateButtonShine(button: HTMLButtonElement) {
        if(prefersReducedMotion)return;

        const shine = button.querySelector<HTMLElement>('.button-shine');
        if(!shine) return;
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

    function animateArtworkDetails() {
        if(prefersReducedMotion || !artworkDetails) return;

        gsap.killTweensOf(artworkDetails);

        gsap.fromTo(
            artworkDetails,
            {
                autoAlpha: 0,
                y: 8,
                filter: 'blur(3px)'
            },
            {
                autoAlpha: 1,
                y: 0,
                filter: 'blur(0px)',
                duration: 0.65,
                ease: 'power2.out',
                clearProps: 'filter,transform,opacity,visibility'
            }
        );
    }

    onMount(() => {
        prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const headingLetters = galleryRoot.querySelectorAll('.gallery-letter');

        if(prefersReducedMotion){
            gsap.set(headingLetters, {
                autoAlpha: 1,
                clearProps: 'transform'
            });

        } else {

            activeTimeline = gsap.timeline();

            if(headingLetters.length){
                activeTimeline.fromTo(
                    headingLetters,
                    {
                        autoAlpha: 0,
                        y: 7
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.55,
                        stagger: 0.035,
                        ease: 'power2.out',
                        clearProps: 'transform'
                    },
                    0
                );

            }

            const topElements = galleryRoot.querySelectorAll('.gallery-introduction, .gallery-toolbar');
            if (topElements.length) {

                activeTimeline.fromTo(
                    topElements,
                    {
                        autoAlpha: 0,
                        y: 8
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.65,
                        stagger: 0.12,
                        ease: 'power2.out',
                        clearProps: 'transform'
                    },
                    0.2
                );

            }

            const artworkCanvas = galleryRoot.querySelector('.artwork-canvas');

            if(artworkCanvas){
                activeTimeline.fromTo(
                    artworkCanvas,
                    {
                        autoAlpha: 0
                    },
                    {
                        autoAlpha: 1,
                        duration: 1.1,
                        ease: 'power2.out',
                        clearProps: 'opacity,visibility'
                    },
                    0.3
                );
            }

            const artworkInterface = galleryRoot.querySelectorAll('.artwork-details, .artwork-actions');
            if(artworkInterface.length){
                activeTimeline.fromTo(
                    artworkInterface,
                    {
                        autoAlpha: 0,
                        y: 6
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.65,
                        stagger: 0.1,
                        ease: 'power2.out',
                        clearProps: 'transform'
                    },
                    0.55
                );
            }

            const bottomControls = galleryRoot.querySelectorAll('.carousel-controls, .create-link');
            if(bottomControls.length){
                activeTimeline.fromTo(
                    bottomControls,
                    {
                        autoAlpha: 0
                    },
                    {
                        autoAlpha: 1,
                        duration: 0.7,
                        stagger: 0.12,
                        ease: 'power2.out',
                        clearProps: 'opacity,visibility'
                    },
                    0.7
                );

            }

            const emptyElements = galleryRoot.querySelectorAll('.empty-state, .no-results');
            if(emptyElements.length){
                activeTimeline.fromTo(
                    emptyElements,
                    {
                        autoAlpha: 0,
                        y: 8
                    },
                    {
                        autoAlpha: 1,
                        y: 0,
                        duration: 0.7,
                        ease: 'power2.out',
                        clearProps: 'transform'
                    },
                    0.3
                );
            }
        }

        return () => {
            activeTimeline?.kill();
            artworkTransition?.kill();
            gsap.killTweensOf(galleryRoot.querySelectorAll('*'));
        };
    });

</script>

<svelte:head>
    <title>Your Gallery | AfterFeeling</title>
    <meta
        name="description"
        content="A collection of past experiences, given life."
    />
</svelte:head>


<main
    class="gallery-page"
    bind:this={galleryRoot}
>

    <div class="gallery-shell">

        <header class="gallery-header">

            <div class="gallery-heading">
                <h1 aria-label="Your gallery.">
                    {#each galleryHeadingWords as word, wordIndex (wordIndex)}

                        <span class="gallery-word" aria-hidden="true">

                            {#each Array.from(word) as character, characterIndex (`${wordIndex}-${characterIndex}`)}

                                <span
                                    class="gallery-letter"
                                    class:heading-period={character === '.'}
                                >
                                    {character}
                                </span>

                            {/each}

                        </span>

                        {#if wordIndex < galleryHeadingWords.length - 1}
                            {' '}
                        {/if}

                    {/each}
                </h1>

                <p class="gallery-introduction">
                    Past experiences, granted life...
                </p>

            </div>

        </header>

        <div class="gallery-toolbar">

            <div class="search-field">

                <svg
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
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.35-4.35" />
                </svg>


                <label
                    for="gallery-search"
                    class="visually-hidden"
                >
                    Search your gallery by artwork title
                </label>


                <input
                    id="gallery-search"
                    type="search"
                    placeholder="Find a manifestation by title..."
                    value={searchQuery}
                    oninput={(event) => updateSearch(event.currentTarget.value)}
                    autocomplete="off"
                    spellcheck="false"
                />


                {#if searchQuery}

                    <button
                        class="clear-search"
                        type="button"
                        aria-label="Clear search"
                        onclick={() => updateSearch('')}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="17"
                            height="17"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                            aria-hidden="true"
                        >
                            <path d="m18 6-12 12M6 6l12 12" />
                        </svg>
                    </button>

                {/if}

            </div>

        </div>

        <a
            href="/"
            class="create-link"
        >
            Create another
            <span aria-hidden="true">↗</span>
        </a>

        {#if artworks.length === 0}

            <section class="empty-state">
                <h2>
                    No manifestation...
                </h2>

                <p>
                    Your experiences will find their place here.
                    When you've got something to manifest, give it form.
                </p>

                <a
                    href="/"
                    class="empty-create-button"
                >
                    Begin again
                    <span aria-hidden="true">↗</span>
                </a>

            </section>


        {:else if filteredArtworks.length === 0}

            <section class="no-results">
                <h2>
                    This one seems elusive...
                </h2>

                <p>
                    No manifestations match the title "{searchQuery.trim()}".
                </p>

                <button
                    class="text-action"
                    type="button"
                    onclick={() => updateSearch('')}
                >
                    Clear search
                </button>

            </section>

        {:else if selectedArtwork}

            <section class="gallery-body">

                <div class="artwork-stage" bind:this={artworkStage}>

                    <div class="artwork-canvas">
                        <Canvas spec={selectedArtwork.spec} />
                    </div>

                </div>

                <div
                    class="artwork-details"
                    class:delete-active={isConfirmingDelete}
                    bind:this={artworkDetails}
                >

                    {#if isRenaming}

                        <div class="rename-editor">

                            <label for="rename-title">
                                Rename manifestation...
                            </label>

                            <input
                                id="rename-title"
                                bind:this={renameInput}
                                bind:value={draftTitle}
                                maxlength={MAX_TITLE_LENGTH}
                                onkeydown={(event) => {
                                    if (event.key === 'Enter') {
                                        void saveRename();
                                    }

                                    if (event.key === 'Escape') {
                                        cancelRename();
                                    }
                                }}
                            />

                            {#if renameError}
                                <p class="inline-error" role="alert">
                                    {renameError}
                                </p>
                            {/if}

                            <div class="editor-actions">

                                <button
                                    type="button"
                                    class="secondary-button"
                                    onclick={cancelRename}
                                    disabled={isSavingTitle}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="button"
                                    class="primary-button"
                                    onclick={saveRename}
                                    disabled={
                                        isSavingTitle ||
                                        !draftTitle.trim() ||
                                        draftTitle.trim().length > MAX_TITLE_LENGTH
                                    }
                                    onmouseenter={(event) => animateButtonShine(event.currentTarget)}
                                    onfocus={(event) => animateButtonShine(event.currentTarget)}
                                >
                                    <span class="button-shine" aria-hidden="true"></span>

                                    <span class="button-label">
                                        {isSavingTitle ? 'Saving...' : 'Save title'}
                                    </span>
                                </button>

                            </div>

                        </div>


                    {:else}

                        <h2 class="artwork-title">
                            {selectedArtwork.title}
                        </h2>
                        
                        <p
                            class="artwork-date"
                            class:date-hidden={isConfirmingDelete}
                        >
                            Created {formatCreatedAt(selectedArtwork.created_at)}
                        </p>

                    {/if}

                </div>

                <div class="carousel-controls">

                    <button
                        class="carousel-button"
                        type="button"
                        aria-label="Previous artwork"
                        onclick={goPrevious}
                        disabled={selectedIndex <= 0 || isChangingArtwork}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path d="m15 18-6-6 6-6" />
                        </svg>
                    </button>


                    <p
                        class="carousel-position"
                        aria-live="polite"
                    >
                        <span>{paddedNumber(selectedIndex + 1)}</span>

                        <span class="position-divider">/</span>

                        <span>{paddedNumber(filteredArtworks.length)}</span>
                    </p>


                    <button
                        class="carousel-button"
                        type="button"
                        aria-label="Next artwork"
                        onclick={goNext}
                        disabled={selectedIndex >= filteredArtworks.length - 1 || isChangingArtwork}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.5"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path d="m9 18 6-6-6-6" />
                        </svg>
                    </button>

                </div>

                <div class="artwork-actions">

                    {#if isConfirmingDelete}

                        <div class="delete-confirmation">

                            <p>
                                Release this manifestation?
                            </p>

                            <div class="editor-actions">

                                <button
                                    type="button"
                                    class="secondary-button"
                                    onclick={cancelDelete}
                                    disabled={isDeleting}
                                >
                                    Keep it
                                </button>

                                <button
                                    type="button"
                                    class="text-action"
                                    onclick={deleteArtwork}
                                    disabled={isDeleting}
                                >
                                    {isDeleting ? 'Releasing...' : 'Delete permanently'}
                                </button>

                            </div>

                        </div>


                    {:else if !isRenaming}

                        <button
                            type="button"
                            class="text-action"
                            onclick={beginRename}
                        >
                            Rename
                        </button>

                        <span class="action-divider" aria-hidden="true"></span>

                        <button
                            type="button"
                            class="text-action"
                            onclick={beginDelete}
                        >
                            Delete
                        </button>

                    {/if}

                </div>


                {#if actionError}
                    <p class="inline-error" role="alert">
                        {actionError}
                    </p>
                {/if}

            </section>

        {/if}

    </div>

</main>
<style>

    .gallery-page {
        box-sizing: border-box;
        position: relative;
        width: 100%;
        height: 100svh;
        min-height: 100svh;
        overflow: hidden;
        color: var(--tone-white);
        background: transparent;
        padding: 4%;
    }

    .gallery-shell {
        width: 100%;
        height: 100%;
        min-height: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
    }

    .gallery-header {
        display: flex;
        flex: 0 0 auto;
        justify-content: space-between;
        align-items: flex-end;
        gap: 30px;
    }

    .gallery-heading {
        min-width: 0;
    }

    .gallery-heading h1 {
        margin: 0;
        color: var(--tone-white);
        font-size: clamp(2.5rem, 5vw, 4.5rem);
        line-height: 1.1;
        letter-spacing: -0.035em;
        font-weight: 400;
        text-shadow: 0 0 20px rgba(255, 255, 255, 0.28);
    }

    .gallery-word {
        display: inline-block;
        white-space: nowrap;
    }

    .gallery-letter {
        display: inline-block;
        visibility: hidden;
        will-change: transform, opacity, filter;
    }

    .heading-period {
        color: var(--tone-mid);
    }

    .gallery-introduction {
        margin: 17px 0 0;
        color: var(--tone-mid);
        font-size: clamp(1rem, 1.5vw, 1.2rem);
    }

    .gallery-toolbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 25px;
        margin-top: 42px;
    }

    .search-field {
        width: min(100%, 390px);
        min-height: 44px;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 0 4px 8px;
        color: var(--tone-mid);
        border-bottom: 1px solid color-mix( in srgb, var(--tone-mid) 55%, transparent);
        transition: border-color 300ms ease, color 300ms ease;
    }

    .search-field:focus-within {
        color: var(--tone-light);
        border-color: var(--tone-light);
    }

    .search-field svg {
        flex-shrink: 0;
    }

    .search-field input {
        width: 100%;
        min-width: 0;
        padding: 5px 0;
        color: var(--tone-white);
        background: transparent;
        border: none;
        outline: none;
        font: inherit;
        font-size: 1rem;
    }

    .search-field input::placeholder {
        color: var(--tone-mid);
        opacity: 0.8;
    }

    .search-field input::-webkit-search-cancel-button {
        display: none;
    }

    .clear-search {
        width: 30px;
        height: 30px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        color: var(--tone-mid);
        background: transparent;
        border: none;
        cursor: pointer;
        transition: color 250ms ease;
    }

    .clear-search:hover {
        color: var(--tone-white);
    }

    .create-link {
        position: fixed;
        right: 2%;
        bottom: 24px;
        z-index: 32;
        display: inline-flex;
        align-items: center;
        gap: 9px;
        color: var(--tone-light);
        font-size: 0.95rem;
        text-decoration: none;
        white-space: nowrap;

        transition: color 250ms ease;
    }

    .create-link:hover {
        color: var(--tone-white);
    }

    .create-link span {
        font-size: 1.15rem;
        transition: transform 250ms ease;
    }

    .create-link:hover span {
        transform: translate(3px, -3px);
    }

    .gallery-body {
        position: relative;
        flex: 1 1 auto;
        min-height: 0;
        width: 100%;
        padding: 0;
        overflow: visible;
    }

    .artwork-stage {
        position: fixed;
        top: 50%;
        left: 50%;
        width: min(100vw, 100svh, 1200px);
        aspect-ratio: 1 / 1;
        display: grid;
        place-items: center;
        transform: translate(-50%, -50%);
        z-index: 0;
        pointer-events: none;
    }

    .artwork-canvas {
        width: 100%;
        height: 100%;
        aspect-ratio: 1 / 1;
    }

    .artwork-details {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 110px;
        width: 90%;
        min-height: 0;
        margin: 0 auto;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        z-index: 30;
        pointer-events: auto;
    }

    .artwork-details.delete-active {
        bottom: 120px;
    }

    .artwork-title {
        max-width: 90%;
        overflow-wrap: anywhere;
        margin: 0;
        color: var(--tone-white);
        font-size: clamp(1.5rem, 2.5vw, 2.1rem);
        line-height: 1.25;
        font-weight: 400;
        letter-spacing: -0.02em;
        text-shadow: 0 0 18px rgba(255, 255, 255, 0.35);
    }

    .artwork-date {
        margin: 9px 0 0;
        color: var(--tone-mid);
        font-size: 0.95rem;
    }
    
    .artwork-date.date-hidden {
        visibility: hidden;
    }

    .carousel-controls {
        position: fixed;
        left: 50%;
        bottom: 22px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 32px;
        margin: 0;
        transform: translateX(-50%);
        z-index: 31;
        pointer-events: auto;
    }

    .carousel-button {
        width: 40px;
        height: 40px;
        display: grid;
        place-items: center;
        padding: 0;
        color: var(--tone-light);
        background: transparent;
        border: 1px solid var(--tone-mid);
        border-radius: 50%;
        cursor: pointer;
        transition: color 250ms ease, background 250ms ease, border-color 250ms ease, opacity 250ms ease, box-shadow 250ms ease;
    }

    .carousel-button:hover:not(:disabled) {
        color: var(--tone-white);
        background: color-mix( in srgb, var(--tone-light) 9%, transparent);
        border-color: var(--tone-light);
        box-shadow: 0 0 15px color-mix( in srgb, var(--tone-white) 18%, transparent);
    }

    .carousel-button:disabled {
        opacity: 0.2;
        cursor: default;
    }

    .carousel-button:focus-visible {
        outline: 1px solid var(--tone-white);
        outline-offset: 5px;
    }

    .carousel-position {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 0;
        color: var(--tone-white);
        font-size: 1rem;
        letter-spacing: 0.1em;
        font-variant-numeric: tabular-nums;
    }

    .position-divider {
        color: var(--tone-mid);
    }

    .artwork-actions {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 70px;
        width: fit-content;
        max-width: calc(100vw - 32px);
        min-height: 0;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 18px;
        z-index: 31;
        pointer-events: auto;
    }

    .text-action {
        padding: 8px 5px;
        color: var(--tone-mid);
        background: transparent;
        border: none;
        cursor: pointer;
        font: inherit;
        font-size: 0.95rem;
        transition: color 250ms ease;
    }

    .text-action:hover {
        color: var(--tone-white);
    }

    .action-divider {
        width: 1px;
        height: 14px;
        background: var(--tone-dark);
    }

    .delete-confirmation {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
    }

    .delete-confirmation p {
        margin: 0;
        color: var(--tone-light);
        font-size: 0.95rem;
    }

    .editor-actions {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 13px;
    }

    .rename-editor {
        width: min(100%, 430px);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 12px;
    }

    .rename-editor label {
        color: var(--tone-mid);
        font-size: 0.85rem;
    }

    .rename-editor input {
        width: 100%;
        padding: 9px 4px;
        color: var(--tone-white);
        background: transparent;
        border: none;
        border-bottom: 1px solid var(--tone-mid);
        outline: none;
        font: inherit;
        font-size: 1.25rem;
        text-align: center;
        transition: border-color 250ms ease, box-shadow 250ms ease;
    }

    .rename-editor input:focus {
        border-color: var(--tone-white);
        box-shadow: 0 8px 16px -14px var(--tone-white);
    }

    .rename-editor input::selection {
        color: var(--tone-black);
        background: var(--tone-white);
    }

    .primary-button,
    .secondary-button{
        position: relative;
        min-height: 40px;
        padding: 9px 20px;
        border-radius: 30px;
        cursor: pointer;
        font: inherit;
        font-size: 0.9rem;
        transition: color 250ms ease, background 250ms ease, border-color 250ms ease, opacity 250ms ease;
    }

    .primary-button {
        isolation: isolate;
        overflow: hidden;
        color: var(--tone-black);
        background: var(--tone-white);
        border: 1px solid var(--tone-white);
    }

    .primary-button:hover:not(:disabled) {
        background: var(--tone-light);
        border-color: var(--tone-light);
    }

    .button-shine {
        position: absolute;
        top: -70%;
        bottom: -70%;
        left: -55%;
        width: 55%;
        background: linear-gradient( 110deg, transparent 0%, color-mix(in srgb, var(--tone-white) 8%, transparent) 35%, color-mix(in srgb, var(--tone-white) 55%, transparent) 50%, color-mix(in srgb, var(--tone-white) 8%, transparent) 65%,  transparent 100%);
        opacity: 0;
        pointer-events: none;
        z-index: 0;
    }

    .button-label {
        position: relative;
        z-index: 1;
    }

    .secondary-button {
        color: var(--tone-light);
        background: transparent;
        border: 1px solid var(--tone-mid);
    }

    .secondary-button:hover:not(:disabled) {
        color: var(--tone-white);
        background: color-mix( in srgb, var(--tone-light) 8%, transparent);
    }

    .primary-button:disabled,
    .secondary-button:disabled{
        opacity: 0.4;
        cursor: default;
    }

    .empty-state,
    .no-results {
        width: 100%;
        flex: 1;
        min-height: 350px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        padding: 50px 20px;
        text-align: center;
    }

    .empty-state h2,
    .no-results h2 {
        max-width: 700px;
        margin: 0;
        color: var(--tone-white);
        font-size: clamp(2rem, 4vw, 3rem);
        line-height: 1.2;
        font-weight: 400;
        text-shadow: 0 0 20px rgba(255, 255, 255, 0.35);
    }

    .empty-state > p:not(.empty-subheading),
    .no-results > p:not(.empty-subheading) {
        max-width: 450px;
        margin: 19px 0 0;
        color: var(--tone-mid);
        font-size: 1.05rem;
        line-height: 1.6;
    }

    .empty-create-button {
        min-height: 44px;
        display: inline-flex;
        align-items: center;
        gap: 12px;
        margin-top: 28px;
        padding: 9px 22px;
        color: var(--tone-black);
        background: var(--tone-white);
        border: 1px solid var(--tone-white);
        border-radius: 30px;
        font-size: 1rem;
        text-decoration: none;
        transition: background 250ms ease, border-color 250ms ease;
    }

    .empty-create-button:hover {
        background: var(--tone-light);
        border-color: var(--tone-light);
    }

    .no-results .text-action {
        margin-top: 22px;
    }

    .inline-error {
        margin: 10px 0;
        color: var(--tone-light);
        font-size: 0.9rem;
        text-align: center;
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

    @media (max-width: 650px) {

        .gallery-page {
            padding: 90px 22px 35px;
        }

        .gallery-header {
            align-items: flex-end;
            gap: 12px;
        }

        .gallery-heading h1 {
            font-size: clamp(2.2rem, 9vw, 3.2rem);
        }

        .gallery-introduction {
            max-width: 240px;
            margin-top: 12px;
            font-size: 0.95rem;
        }

        .gallery-toolbar {
            margin-top: 32px;
            gap: 12px;
            align-items: flex-end;
        }

        .search-field {
            flex: 1;
            width: auto;
        }

        .search-field input {
            font-size: 0.9rem;
        }

        .create-link {
            right: 16px;
            bottom: 16px;
            font-size: 0.7rem;
            gap: 4px;
        }

        .gallery-body {
            padding-top: 35px;
        }

        .artwork-stage {
            width: min(82vw, 47svh);
        }

        .artwork-details {
            min-height: 85px;
        }

        .artwork-title {
            font-size: 1.5rem;
        }

        .artwork-date {
            font-size: 0.85rem;
        }

        .carousel-controls {
            gap: 25px;
            margin-top: 12px;
        }

        .artwork-actions {
            margin-top: 10px;
        }

        .empty-state h2,
        .no-results h2 {
            font-size: 2rem;
        }

    }


    @media (max-height: 700px) and (min-width: 651px) {

        .gallery-page {
            padding-top: 85px;
        }

        .gallery-toolbar {
            margin-top: 24px;
        }

        .gallery-body {
            padding-top: 15px;
        }

        .artwork-stage {
            width: min(49vh, 570px);
        }

        .artwork-details {
            min-height: 65px;
        }

        .carousel-controls {
            margin-top: 8px;
        }

        .artwork-actions {
            margin-top: 5px;
        }

    }

    @media (prefers-reduced-motion: reduce) {

        .search-field,
        .create-link,
        .create-link span,
        .carousel-button,
        .text-action,
        .primary-button,
        .secondary-button,
        .empty-create-button {
            transition: none;
        }

    }

</style>