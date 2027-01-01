import type { ArtworkSpec } from "./artwork"; 

export type GalleryArtwork = {
    id: string;
    title: string;
    created_at: string;
    generator_version: number;
    spec: ArtworkSpec;
};