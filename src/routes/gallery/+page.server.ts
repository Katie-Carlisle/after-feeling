import { error, redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "../$types";
import type { ArtworkSpec } from "#lib/types/artwork.ts";
import type { GalleryArtwork } from "#lib/types/gallery.ts";

export const load: PageServerLoad = async ({ locals, setHeaders }) => {
    setHeaders({ 'Cache-Control': 'private, no-store'});

    const { data: {user}, error: authError } = await locals.supabase.auth.getUser();

    if(authError){
        console.error("Gallery auth error: ", authError);
        error(500, "Unable to verify account.");
    }

    if(!user){
        redirect(303, '/auth');
    }

    const { data, error: queryError } = await locals.supabase.from('artworks').select(`
        id,
        title,
        artwork_type,
        intensity,
        openness,
        flow,
        fold,
        complexity,
        warmth,
        seed,
        generator_version,
        created_at
    `).eq('user_id', user.id).order('created_at', {ascending: false});

    if(queryError){
        console.error("Retrieval error: ", queryError);
        error(500, "Unable to load gallery.")
    }

    const artworks: GalleryArtwork[] = (data ?? []).map((row) => {
        const spec: ArtworkSpec = {
            type: row.artwork_type as ArtworkSpec['type'],
            intensity: row.intensity,
            openness: row.openness,
            flow: row.flow,
            fold: row.fold,
            complexity: row.complexity,
            warmth: row.warmth,
            seed: row.seed
        };

        return{
            id: row.id,
            title: row.title,
            created_at: row.created_at,
            generator_version: row.generator_version,
            spec
        }
    })

    return {
        artworks
    };

}