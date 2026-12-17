import type { ArtworkType } from '#lib/types/artwork.ts';

export type TimePeriod = 'past' | 'present' | 'future'
export type Temperament = 'friendly' | 'unfriendly'

export interface UserAnswers {
    artworkType: ArtworkType | null;

    intensity: number | null;
    openness: number | null;
    flow: number | null;
    fold: number | null;
    complexity: number | null;
    warmth: number | null;

    timePeriod: TimePeriod | null;
    temperament: Temperament | null;

    words: string; //unused currently - free text option
}