
/*
    DATA GARDEN — AMBIENT COSMOS
    PERFORMANCE-OPTIMISED REPLACEMENT

    Standalone:
    Paste into the p5.js Web Editor.

    Svelte:
    Loaded through Background.svelte.

    COMMUNICATION CONTRACT — UNCHANGED:
    window.createAmbientBackgroundSketch

    p.setAmbientState({
        progress,
        response,
        generating
    })

    Performance improvements:
    - Animated nebula rendered into a half-resolution buffer.
    - Glow textures reduced to 384px.
    - Frame rate reduced to 20 FPS.
    - Modestly reduced star, dust and filament counts.
    - Cached atmosphere and filament layers.
    - Batched star and dust drawing.
    - No repeated radial-gradient creation during animation.

    Retreat improvements:
    - Automatically detects decreasing questionnaire progress.
    - Activates a dedicated retreat animation.
    - Dims nebula, filaments, stars and dust together.
    - Adds a temporary atmospheric settling veil.
    - Preserves the lower-progress appearance afterwards.
*/

const AMBIENT_EMBEDDED =
    typeof window !== "undefined" &&
    !!window.__AMBIENT_BACKGROUND_EMBEDDED__;


const ambientBackgroundSketch = (p) => {

    // =================================================
    // CONFIGURATION
    // =================================================

    const STAR_SEED = 74031;

    const DUST_COUNT = 26;
    const FILAMENT_COUNT = 48;

    const GLOW_TEXTURE_SIZE = 384;

    const NEBULA_SCALE = 0.5;

    const STAR_BUCKET_COUNT = 10;
    const DUST_BUCKET_COUNT = 6;

    let atmosphere;
    let filamentLayer;
    let nebulaLayer;

    let stars = [];
    let dust = [];

    // Cached glow textures.
    let blueGlowTexture;
    let violetGlowTexture;
    let champagneGlowTexture;
    let silverGlowTexture;

    let coolStarHalo;
    let warmStarHalo;

    // Reused drawing buckets.
    const starBuckets = Array.from(
        { length: STAR_BUCKET_COUNT * 2 },
        () => []
    );

    const dustBuckets = Array.from(
        { length: DUST_BUCKET_COUNT },
        () => []
    );

    let elapsed = 0;

    // Questionnaire progression.
    let targetProgress = 0;
    let currentProgress = 0;

    // Individual response.
    let responseTarget = 0;
    let responseEnergy = 0;

    // Artwork generation.
    let generationTarget = 0;
    let generationCurrent = 0;
    let generationHold = 0;

    // Reverse / retreat transition.
    let retreatTarget = 0;
    let retreatEnergy = 0;
    let retreatHold = 0;

    let prefersReducedMotion = false;


    // =================================================
    // UTILITIES
    // =================================================

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }


    function approach(current, target, speed, dt) {

        const amount = 1 - Math.exp(-speed * dt);

        return current + (target - current) * amount;
    }


    // =================================================
    // STATIC RADIAL ATMOSPHERE
    // =================================================

    function drawRadialGlow(
        ctx,
        x,
        y,
        radius,
        r,
        g,
        b,
        opacity,
        stretch = 1
    ) {

        ctx.save();

        ctx.translate(x, y);
        ctx.scale(stretch, 1);

        const gradient = ctx.createRadialGradient(
            0, 0, 0,
            0, 0, radius
        );

        gradient.addColorStop(
            0,
            `rgba(${r}, ${g}, ${b}, ${opacity})`
        );

        gradient.addColorStop(
            0.32,
            `rgba(${r}, ${g}, ${b}, ${opacity * 0.62})`
        );

        gradient.addColorStop(
            0.68,
            `rgba(${r}, ${g}, ${b}, ${opacity * 0.16})`
        );

        gradient.addColorStop(
            1,
            `rgba(${r}, ${g}, ${b}, 0)`
        );

        ctx.fillStyle = gradient;

        ctx.fillRect(
            -radius,
            -radius,
            radius * 2,
            radius * 2
        );

        ctx.restore();
    }


    function createAtmosphere() {

        if (atmosphere) {
            atmosphere.remove();
        }

        atmosphere = p.createGraphics(
            p.width,
            p.height
        );

        atmosphere.pixelDensity(1);
        atmosphere.background(5, 6, 13);

        const ctx = atmosphere.drawingContext;

        const smallest = Math.min(
            p.width,
            p.height
        );

        const largest = Math.max(
            p.width,
            p.height
        );


        drawRadialGlow(
            ctx,
            p.width * 0.13,
            p.height * 0.25,
            largest * 0.78,
            65, 86, 139,
            0.22,
            1.2
        );


        drawRadialGlow(
            ctx,
            p.width * 0.88,
            p.height * 0.35,
            largest * 0.72,
            89, 70, 122,
            0.17,
            1.15
        );


        drawRadialGlow(
            ctx,
            p.width * 0.48,
            p.height * 0.94,
            largest * 0.79,
            133, 103, 77,
            0.12,
            1.35
        );


        drawRadialGlow(
            ctx,
            p.width * 0.51,
            p.height * 0.56,
            largest * 0.72,
            77, 95, 139,
            0.10,
            1.4
        );


        drawRadialGlow(
            ctx,
            p.width * 0.63,
            p.height * 0.12,
            smallest * 0.65,
            137, 130, 135,
            0.065,
            1.3
        );


        // Soft vignette.
        const vignette = ctx.createRadialGradient(
            p.width * 0.5,
            p.height * 0.47,
            smallest * 0.12,

            p.width * 0.5,
            p.height * 0.47,
            largest * 0.78
        );

        vignette.addColorStop(
            0,
            "rgba(0, 0, 0, 0)"
        );

        vignette.addColorStop(
            0.55,
            "rgba(1, 2, 8, 0.08)"
        );

        vignette.addColorStop(
            1,
            "rgba(1, 2, 9, 0.58)"
        );

        ctx.fillStyle = vignette;

        ctx.fillRect(
            0,
            0,
            p.width,
            p.height
        );
    }


    // =================================================
    // GLOW TEXTURES
    // =================================================

    function createGlowTexture(
        r,
        g,
        b,
        size = GLOW_TEXTURE_SIZE
    ) {

        const canvas = document.createElement("canvas");

        canvas.width = size;
        canvas.height = size;

        const ctx = canvas.getContext("2d");

        if (!ctx) return canvas;

        const radius = size * 0.5;

        const gradient = ctx.createRadialGradient(
            radius,
            radius,
            0,
            radius,
            radius,
            radius
        );

        gradient.addColorStop(
            0,
            `rgba(${r}, ${g}, ${b}, 1)`
        );

        gradient.addColorStop(
            0.32,
            `rgba(${r}, ${g}, ${b}, 0.62)`
        );

        gradient.addColorStop(
            0.68,
            `rgba(${r}, ${g}, ${b}, 0.16)`
        );

        gradient.addColorStop(
            1,
            `rgba(${r}, ${g}, ${b}, 0)`
        );

        ctx.fillStyle = gradient;

        ctx.fillRect(
            0,
            0,
            size,
            size
        );

        return canvas;
    }


    function createGlowTextures() {

        blueGlowTexture = createGlowTexture(
            73, 106, 168
        );

        violetGlowTexture = createGlowTexture(
            124, 91, 154
        );

        champagneGlowTexture = createGlowTexture(
            177, 139, 104
        );

        silverGlowTexture = createGlowTexture(
            100, 117, 160
        );

        coolStarHalo = createGlowTexture(
            166, 183, 213,
            96
        );

        warmStarHalo = createGlowTexture(
            202, 184, 157,
            96
        );
    }


    function createNebulaLayer() {

        if (nebulaLayer) {
            nebulaLayer.remove();
        }

        const width = Math.max(
            1,
            Math.ceil(p.width * NEBULA_SCALE)
        );

        const height = Math.max(
            1,
            Math.ceil(p.height * NEBULA_SCALE)
        );

        nebulaLayer = p.createGraphics(
            width,
            height
        );

        nebulaLayer.pixelDensity(1);
    }


    function drawGlowTexture(
        ctx,
        texture,
        x,
        y,
        radius,
        opacity,
        stretch = 1
    ) {

        if (!texture || opacity <= 0) return;

        const width = radius * 2 * stretch;
        const height = radius * 2;

        ctx.globalAlpha = clamp(
            opacity,
            0,
            1
        );

        ctx.drawImage(
            texture,
            x - width * 0.5,
            y - height * 0.5,
            width,
            height
        );
    }


    // =================================================
    // FLOWING FILAMENTS
    // =================================================

    function createFilaments() {

        if (filamentLayer) {
            filamentLayer.remove();
        }

        filamentLayer = p.createGraphics(
            p.width,
            p.height
        );

        filamentLayer.pixelDensity(1);

        const ctx = filamentLayer.drawingContext;

        ctx.clearRect(
            0,
            0,
            p.width,
            p.height
        );

        ctx.save();

        ctx.globalCompositeOperation = "screen";
        ctx.lineCap = "round";

        for (
            let i = 0;
            i < FILAMENT_COUNT;
            i++
        ) {

            const t = i / (FILAMENT_COUNT - 1);

            const startX = -p.width * 0.12;
            const endX = p.width * 1.12;

            const startY =
                p.height * (0.06 + t * 0.88);

            const endY =
                p.height * (
                    0.13 +
                    t * 0.73 +
                    Math.sin(t * Math.PI * 2) * 0.045
                );

            const curvature =
                Math.sin(t * Math.PI) * p.height * 0.20;

            const control1X = p.width * 0.28;
            const control1Y = startY - curvature;

            const control2X = p.width * 0.72;
            const control2Y = endY + curvature * 0.72;

            const gradient = ctx.createLinearGradient(
                startX,
                startY,
                endX,
                endY
            );

            const lineStrength =
                0.055 +
                Math.sin(t * Math.PI) * 0.055;

            gradient.addColorStop(
                0,
                "rgba(126, 145, 179, 0.025)"
            );

            gradient.addColorStop(
                0.34,
                `rgba(160, 166, 186, ${lineStrength * 0.7})`
            );

            gradient.addColorStop(
                0.56,
                `rgba(202, 180, 149, ${lineStrength})`
            );

            gradient.addColorStop(
                0.78,
                `rgba(139, 153, 183, ${lineStrength * 0.6})`
            );

            gradient.addColorStop(
                1,
                "rgba(125, 143, 175, 0.015)"
            );

            ctx.beginPath();

            ctx.moveTo(
                startX,
                startY
            );

            ctx.bezierCurveTo(
                control1X,
                control1Y,
                control2X,
                control2Y,
                endX,
                endY
            );

            ctx.strokeStyle = gradient;

            ctx.lineWidth =
                0.45 + Math.sin(t * Math.PI) * 0.38;

            ctx.stroke();
        }

        ctx.restore();
    }


    // =================================================
    // DYNAMIC NEBULA — HALF-RESOLUTION RENDERING
    // =================================================

    function drawDynamicNebula() {

        const layer = nebulaLayer;
        const ctx = layer.drawingContext;

        // Draw the animated glow composition into a smaller buffer.
        ctx.clearRect(
            0,
            0,
            layer.width,
            layer.height
        );

        const scaleX = layer.width / p.width;
        const scaleY = layer.height / p.height;

        const scale = (scaleX + scaleY) * 0.5;

        const largest = Math.max(
            p.width,
            p.height
        );

        const progress = currentProgress;
        const generation = generationCurrent;
        const response = responseEnergy;

        // Retreat reduces the opacity of every atmospheric layer.
        const retreatFactor =
            1 - retreatEnergy * 0.58;

        // Extremely slow cloud drift.
        const driftX = Math.sin(elapsed * 0.035);
        const driftY = Math.cos(elapsed * 0.027);

        ctx.save();

        ctx.globalCompositeOperation = "screen";


        const blueOpacity = (
            0.035 +
            progress * 0.075 +
            generation * 0.055 +
            response * 0.025
        ) * retreatFactor;

        drawGlowTexture(
            ctx,
            blueGlowTexture,
            p.width * (0.19 + driftX * 0.025) * scaleX,
            p.height * (0.34 + driftY * 0.018) * scaleY,
            largest * scale * 0.72,
            blueOpacity,
            1.45
        );


        const violetOpacity = (
            0.025 +
            progress * 0.075 +
            generation * 0.065 +
            response * 0.025
        ) * retreatFactor;

        drawGlowTexture(
            ctx,
            violetGlowTexture,
            p.width * (0.79 - driftX * 0.025) * scaleX,
            p.height * (0.46 + driftY * 0.02) * scaleY,
            largest * scale * 0.70,
            violetOpacity,
            1.25
        );


        const champagneOpacity = (
            0.015 +
            progress * 0.060 +
            generation * 0.10 +
            response * 0.025
        ) * retreatFactor;

        drawGlowTexture(
            ctx,
            champagneGlowTexture,
            p.width * (0.53 + driftY * 0.018) * scaleX,
            p.height * 0.85 * scaleY,
            largest * scale * 0.76,
            champagneOpacity,
            1.3
        );


        const silverOpacity = (
            0.012 +
            progress * 0.048 +
            generation * 0.055 +
            response * 0.015
        ) * retreatFactor;

        drawGlowTexture(
            ctx,
            silverGlowTexture,
            p.width * 0.49 * scaleX,
            p.height * 0.48 * scaleY,
            largest * scale * 0.82,
            silverOpacity,
            1.5
        );

        ctx.restore();


        // Composite the completed nebula onto the main canvas once.
        const mainCtx = p.drawingContext;

        mainCtx.save();

        mainCtx.globalCompositeOperation = "screen";
        mainCtx.globalAlpha = 1;

        mainCtx.drawImage(
            layer.elt,
            0,
            0,
            p.width,
            p.height
        );

        mainCtx.restore();
    }


    // =================================================
    // STAR FIELD — BATCHED CANVAS DRAWING
    // =================================================

    function createStarField() {

        p.randomSeed(STAR_SEED);

        const area = p.width * p.height;

        const starCount = clamp(
            Math.floor(area / 15000),
            90,
            160
        );

        stars = [];

        for (
            let i = 0;
            i < starCount;
            i++
        ) {

            const warm = p.random() < 0.19;
            const featured = p.random() < 0.045;

            stars.push({

                x: p.random(p.width),
                y: p.random(p.height),

                size: featured
                    ? p.random(1.7, 2.5)
                    : p.random(0.6, 1.45),

                brightness: featured
                    ? p.random(300, 570)
                    : p.random(100, 250),

                phase: p.random(p.TWO_PI),

                twinkleSpeed: p.random(0.18, 0.45),

                driftX: p.random(-1, 1),
                driftY: p.random(-0.6, 0.6),

                warm,
                featured,

                currentAlpha: 0,
                renderSize: 0
            });
        }
    }


    function drawStars(deltaTime) {

        for (const bucket of starBuckets) {
            bucket.length = 0;
        }

        const retreatFactor =
            1 - retreatEnergy * 0.48;

        const movement = (
            0.025 +
            currentProgress * 0.16 +
            generationCurrent * 0.10
        ) * (1 - retreatEnergy * 0.65);


        for (const star of stars) {

            if (!prefersReducedMotion) {

                star.x +=
                    star.driftX * movement * deltaTime;

                star.y +=
                    star.driftY * movement * deltaTime;

                if (star.x < -3) star.x = p.width + 3;
                if (star.x > p.width + 3) star.x = -3;

                if (star.y < -3) star.y = p.height + 3;
                if (star.y > p.height + 3) star.y = -3;
            }


            const twinkle = prefersReducedMotion
                ? 0.5
                : (
                    Math.sin(
                        elapsed * star.twinkleSpeed +
                        star.phase
                    ) + 1
                ) * 0.5;


            const twinkleDepth =
                (
                    0.13 +
                    currentProgress * 0.42 +
                    generationCurrent * 0.16
                ) * (1 - retreatEnergy * 0.5);


            const alpha = clamp(
                star.brightness * (
                    0.65 + twinkle * twinkleDepth
                ),
                0,
                155
            ) * retreatFactor;


            star.currentAlpha = alpha;

            star.renderSize =
                star.size * (
                    1 +
                    twinkle * currentProgress * 0.06
                );


            const alphaBucket = Math.min(
                STAR_BUCKET_COUNT - 1,
                Math.floor(alpha / 16)
            );

            const bucketIndex =
                (star.warm ? STAR_BUCKET_COUNT : 0) +
                alphaBucket;

            starBuckets[bucketIndex].push(star);
        }


        const ctx = p.drawingContext;

        ctx.save();


        // Featured-star halos.
        ctx.globalCompositeOperation = "screen";

        for (const star of stars) {

            if (!star.featured) continue;

            const halo = star.warm
                ? warmStarHalo
                : coolStarHalo;

            const haloSize = star.size * 11;

            ctx.globalAlpha =
                (star.currentAlpha / 155) * 0.20;

            ctx.drawImage(
                halo,
                star.x - haloSize * 0.5,
                star.y - haloSize * 0.5,
                haloSize,
                haloSize
            );
        }


        // Star cores, grouped into alpha and colour batches.
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";

        for (
            let i = 0;
            i < starBuckets.length;
            i++
        ) {

            const bucket = starBuckets[i];

            if (bucket.length === 0) continue;

            const warm = i >= STAR_BUCKET_COUNT;

            const alphaLevel =
                (i % STAR_BUCKET_COUNT) * 16 + 8;

            const opacity = clamp(
                alphaLevel / 255,
                0,
                1
            );

            ctx.fillStyle = warm
                ? `rgba(202, 184, 157, ${opacity})`
                : `rgba(166, 183, 213, ${opacity})`;

            ctx.beginPath();

            for (const star of bucket) {

                ctx.moveTo(
                    star.x + star.renderSize,
                    star.y
                );

                ctx.arc(
                    star.x,
                    star.y,
                    star.renderSize * 0.5,
                    0,
                    Math.PI * 2
                );
            }

            ctx.fill();
        }

        ctx.restore();
    }


    // =================================================
    // COSMIC DUST — BATCHED CANVAS DRAWING
    // =================================================

    function createDust() {

        p.randomSeed(STAR_SEED + 100);

        dust = [];

        for (
            let i = 0;
            i < DUST_COUNT;
            i++
        ) {

            dust.push({

                x: p.random(p.width),
                y: p.random(p.height),

                size: p.random(0.55, 1.35),

                brightness: p.random(12, 37),

                phase: p.random(p.TWO_PI),

                speed: p.random(0.12, 0.38),

                driftX: p.random(-0.7, 0.7),
                driftY: p.random(-0.5, 0.5)
            });
        }
    }


    function drawDust(deltaTime) {

        for (const bucket of dustBuckets) {
            bucket.length = 0;
        }

        const retreatFactor =
            1 - retreatEnergy * 0.48;

        const movement = (
            0.12 +
            currentProgress * 0.42 +
            generationCurrent * 0.25
        ) * (1 - retreatEnergy * 0.65);


        for (const particle of dust) {

            if (!prefersReducedMotion) {

                particle.x +=
                    particle.driftX * movement * deltaTime;

                particle.y +=
                    particle.driftY * movement * deltaTime;

                if (particle.x < -2) particle.x = p.width + 2;
                if (particle.x > p.width + 2) particle.x = -2;

                if (particle.y < -2) particle.y = p.height + 2;
                if (particle.y > p.height + 2) particle.y = -2;
            }


            const shimmer = prefersReducedMotion
                ? 0.5
                : (
                    Math.sin(
                        elapsed * particle.speed +
                        particle.phase
                    ) + 1
                ) * 0.5;


            const alpha = clamp(
                particle.brightness * (
                    0.55 +
                    shimmer * 0.30 +
                    currentProgress * 0.65 +
                    responseEnergy * 0.35 +
                    generationCurrent * 0.55
                ),
                0,
                75
            ) * retreatFactor;


            const bucketIndex = Math.min(
                DUST_BUCKET_COUNT - 1,
                Math.floor(alpha / 13)
            );

            dustBuckets[bucketIndex].push(particle);
        }


        const ctx = p.drawingContext;

        ctx.save();

        ctx.globalCompositeOperation = "source-over";


        for (
            let i = 0;
            i < dustBuckets.length;
            i++
        ) {

            const bucket = dustBuckets[i];

            if (bucket.length === 0) continue;

            const opacity = clamp(
                (i * 13 + 6.5) / 255,
                0,
                1
            );

            ctx.fillStyle =
                `rgba(190, 181, 174, ${opacity})`;

            ctx.beginPath();

            for (const particle of bucket) {

                const size =
                    particle.size * (
                        1 + generationCurrent * 0.2
                    );

                ctx.moveTo(
                    particle.x + size,
                    particle.y
                );

                ctx.arc(
                    particle.x,
                    particle.y,
                    size * 0.5,
                    0,
                    Math.PI * 2
                );
            }

            ctx.fill();
        }

        ctx.restore();
    }


    // =================================================
    // FLOWING FILAMENT RENDERING
    // =================================================

    function drawFilaments() {

        const retreatFactor =
            1 - retreatEnergy * 0.70;

        const alpha = clamp(
            (
                38 +
                currentProgress * 210 +
                generationCurrent * 45
            ) * retreatFactor,
            0,
            255
        );

        const ctx = p.drawingContext;

        ctx.save();

        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = alpha / 255;

        ctx.drawImage(
            filamentLayer.elt,
            0,
            0,
            p.width,
            p.height
        );

        ctx.restore();
    }


    // =================================================
    // STATE TRANSITIONS
    // =================================================

    function updateAmbientState(deltaTime) {

        const movingBack =
            targetProgress < currentProgress;


        // Progress returns towards its destination.
        // Backward movement is more decisive.
        currentProgress = approach(
            currentProgress,
            targetProgress,
            movingBack ? 2.4 : 0.72,
            deltaTime
        );


        // Response pulse.
        if (movingBack) {

            responseTarget = 0;

        } else {

            responseTarget = Math.max(
                0,
                responseTarget - deltaTime * 0.72
            );
        }

        responseEnergy = approach(
            responseEnergy,
            responseTarget,
            movingBack ? 4.2 : 2.4,
            deltaTime
        );


        // Retreat transition.
        if (retreatHold > 0) {

            retreatHold -= deltaTime;

        } else {

            retreatTarget = 0;
        }

        retreatEnergy = approach(
            retreatEnergy,
            retreatTarget,
            retreatTarget > retreatEnergy ? 3.8 : 0.75,
            deltaTime
        );


        // Generation crescendo.
        if (generationHold > 0) {

            generationHold -= deltaTime;

        } else {

            generationTarget = 0;
        }

        const generationSpeed =
            generationTarget > generationCurrent
                ? 0.55
                : 0.19;

        generationCurrent = approach(
            generationCurrent,
            generationTarget,
            generationSpeed,
            deltaTime
        );
    }


    // =================================================
    // P5 SETUP
    // =================================================

    p.setup = () => {

        p.pixelDensity(1);

        p.createCanvas(
            p.windowWidth,
            p.windowHeight
        );

        // Lower frame rate is appropriate for this
        // slow, atmospheric background.
        p.frameRate(20);

        prefersReducedMotion =
            typeof window !== "undefined" &&
            window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;


        createGlowTextures();

        createAtmosphere();
        createNebulaLayer();
        createFilaments();

        createStarField();
        createDust();


        if (prefersReducedMotion) {
            p.noLoop();
        }
    };


    // =================================================
    // MAIN DRAW LOOP
    // =================================================

    p.draw = () => {

        const deltaTime = Math.min(
            p.deltaTime / 1000,
            0.05
        );

        if (!prefersReducedMotion) {

            elapsed += deltaTime;

            updateAmbientState(deltaTime);
        }


        const ctx = p.drawingContext;


        // 1. Static atmospheric base.
        ctx.drawImage(
            atmosphere.elt,
            0,
            0,
            p.width,
            p.height
        );


        // 2. Cached, half-resolution animated nebula.
        drawDynamicNebula();


        // 3. Static flowing filaments.
        drawFilaments();


        // 4. Distant starlight.
        drawStars(deltaTime);


        // 5. Cosmic dust.
        drawDust(deltaTime);


        // 6. Retreat veil.
        // This softly darkens the entire environment while
        // the visual atmosphere returns to an earlier state.

        if (retreatEnergy > 0.001) {

            ctx.save();

            ctx.globalCompositeOperation = "source-over";

            ctx.fillStyle =
                `rgba(3, 5, 13, ${retreatEnergy * 0.18})`;

            ctx.fillRect(
                0,
                0,
                p.width,
                p.height
            );

            ctx.restore();
        }
    };


    // =================================================
    // RESPONSIVE RESIZE
    // =================================================

    p.windowResized = () => {

        p.resizeCanvas(
            p.windowWidth,
            p.windowHeight
        );

        createAtmosphere();
        createNebulaLayer();
        createFilaments();

        createStarField();
        createDust();

        if (prefersReducedMotion) {
            p.redraw();
        }
    };


    // =================================================
    // SVELTE COMMUNICATION — UNCHANGED
    // =================================================

    p.setAmbientState = (next = {}) => {

        // Detect backward progression BEFORE replacing
        // the existing target value.

        if (Number.isFinite(next.progress)) {

            const nextProgress = clamp(
                next.progress,
                0,
                1
            );

            const movingBack =
                nextProgress < targetProgress - 0.001;

            targetProgress = nextProgress;


            if (movingBack) {

                // Cancel forward response brightness.
                responseTarget = 0;

                // Start a distinct retreat transition.
                retreatTarget = 1;
                retreatHold = 0.65;

                // Cancel an incomplete generation effect.
                generationTarget = 0;
                generationHold = 0;

            } else if (nextProgress > currentProgress) {

                // A new forward interaction ends the retreat.
                retreatTarget = 0;
                retreatHold = 0;
            }
        }


        if (next.response) {

            responseTarget = 1;

            // New forward interaction.
            retreatTarget = 0;
            retreatHold = 0;
        }


        if (next.generating) {

            generationTarget = 1;
            generationHold = 4;

            responseTarget = 1;
        }


        // Static equivalent for reduced-motion users.
        if (prefersReducedMotion) {

            currentProgress = targetProgress;

            responseEnergy = 0;

            retreatEnergy = retreatTarget > 0
                ? 0.45
                : 0;

            generationCurrent = next.generating
                ? 0.65
                : generationTarget;

            p.redraw();
        }
    };

};


// =================================================
// INITIALISATION
// =================================================

window.createAmbientBackgroundSketch =
    ambientBackgroundSketch;


// Standalone p5 editor initialisation.
// Svelte handles its own p5 instance when embedded.

if (!AMBIENT_EMBEDDED) {

    new p5(ambientBackgroundSketch);

}
