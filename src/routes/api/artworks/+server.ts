
import type { RequestHandler } from './$types';
import type { ArtworkSpec, ArtworkType } from '#lib/types/artwork.ts';

const artworkTypes: ArtworkType[] = [
    'confluence',
    'undulation',
    'orbit',
    'bloom'
];

const DEFAULT_ARTWORK_TITLE = 'Untitled manifestation';
const MAX_TITLE_LENGTH = 80;

//server side validation - data integrity :D
function isRecord(value: unknown): value is Record<string, unknown>{
    return (
        typeof value === 'object' && value !== null && !Array.isArray(value)
    );
}

function isArtworkType(value: unknown): value is ArtworkType {
    return (
        typeof value === 'string' && artworkTypes.includes(value as ArtworkType)
    );
}

function isUnitInterval(value: unknown): value is number {
    return (
        typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
    );
}

function isArtworkSpec(value: unknown): value is ArtworkSpec {
    if (!isRecord(value)) {
        return false;
    }

    return (
        isArtworkType(value.type) &&
        isUnitInterval(value.intensity) &&
        isUnitInterval(value.openness) &&
        isUnitInterval(value.flow) &&
        isUnitInterval(value.fold) &&
        isUnitInterval(value.complexity) &&
        isUnitInterval(value.warmth) &&
        typeof value.seed === 'number' &&
        Number.isInteger(value.seed) &&
        value.seed > 0 &&
        value.seed <= 2147483647
    ); //is it completely 100% valid?
}

function jsonResponse(data: unknown, status = 200): Response{
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store'
        }
    })
}

export const POST: RequestHandler = async({ request, locals }) => {
    const { data: { user }, error: authError } = await locals.supabase.auth.getUser(); //verify session and find user. Never ask for browser to provide ID

    if(authError || !user){
        return jsonResponse(
            { error: 'You must be signed into an account to save artwork.' }, 401
        )
    }

    let body: unknown;

    try{
        body = await request.json();
    } catch{
        return jsonResponse(
            { error: 'Invalid request data.' }, 400
        )
    }

    if(!isRecord(body) || !isArtworkSpec(body.spec)){
        return jsonResponse(
            { error: 'Invalid artwork specs.'}, 400 
        )
    }

    let title = DEFAULT_ARTWORK_TITLE;

    if(body.title !== undefined){

        if (typeof body.title !== 'string') {
            return jsonResponse({ error: 'Artwork title must be in plain text.' }, 400);
        }

        const submittedTitle = body.title.trim();

        if (submittedTitle.length > MAX_TITLE_LENGTH) {
            return jsonResponse({ error: `Artwork title cannot exceed ${MAX_TITLE_LENGTH} characters.` }, 400);
        }

        title = submittedTitle || DEFAULT_ARTWORK_TITLE;
    }

    const spec = body.spec;

    const { data, error } = await locals.supabase.from('artworks').insert({ //put into sb
        user_id: user.id,
        title: title,
        artwork_type: spec.type,
        intensity: spec.intensity,
        openness: spec.openness,
        flow: spec.flow,
        fold: spec.fold,
        complexity: spec.complexity,
        warmth: spec.warmth,
        seed: spec.seed
    }).select(`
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
    `).single();

    if(error){
        console.error('Failed to save artwork. Error: ', error);
        return jsonResponse(
            {error: 'Unable to save artwork. Please try again.'}, 500
        );
    }

    return jsonResponse(
        {artwork: data}, 201
    );
}