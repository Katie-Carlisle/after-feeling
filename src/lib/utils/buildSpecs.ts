import type { ArtworkSpec } from "#lib/types/artwork.ts";
import type { UserAnswers } from "#lib/types/questionnaire.ts";

function normalise(value: number | null, name: string): number{ //params are between 0-1
    if(value === null || !Number.isFinite(value)){
        throw new Error(`${name} hasn't been answered`)
    }
    return Math.min(1, Math.max(0, value));
}

function createSeed(spec: Omit<ArtworkSpec, 'seed'>): number{
    const signature = JSON.stringify({
        type: spec.type,
        intensity: spec.intensity,
        openness: spec.openness,
        flow: spec.flow,
        fold: spec.fold,
        complexity: spec.complexity,
        warmth: spec.warmth
    })

    let hash = 2166136261; //FNV-1a

    for(let i = 0; i < signature.length; i++){
        hash ^= signature.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }

    return (hash & 0x7fffffff) || 1;
}

export function buildArtworkSpec(answers: UserAnswers): ArtworkSpec{
    if(!answers.artworkType){
        throw new Error("Invalid artwork type")
    }

    const specWithoutSeed = {
        type: answers.artworkType,
        intensity: normalise(answers.intensity, 'Intensity'),
        openness: normalise(answers.openness, 'Openness'),
        flow: normalise(answers.flow, 'Flow'),
        fold: normalise(answers.fold, 'Fold'),
        complexity: normalise(answers.complexity, 'Complexity'),
        warmth: normalise(answers.warmth, 'Warmth')
    }

    return{
        ...specWithoutSeed,
        seed: createSeed(specWithoutSeed)
    };
}