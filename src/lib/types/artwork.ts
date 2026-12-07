export type ArtworkType =
  | 'confluence'
  | 'undulation'
  | 'orbit'
  | 'bloom';

export interface ArtworkSpec {
  type: ArtworkType;
  intensity: number;
  openness: number;
  flow: number;
  fold: number;
  complexity: number;
  warmth: number;
  seed: number;
}

export const DEFAULT_ARTWORK_SPEC: ArtworkSpec = { //initial values defined in sketch
  type: 'confluence',
  intensity: 0.9,
  openness: 0.1,
  flow: 0.1,
  fold: 0.42,
  complexity: 0.62,
  warmth: 0.72,
  seed: 38484
};
