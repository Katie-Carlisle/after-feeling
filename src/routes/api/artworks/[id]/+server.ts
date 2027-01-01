import type { RequestHandler } from "./$types";

const MAX_TITLE_LENGTH = 80;

function isUuid(value: string): boolean{
    return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value); //uuid format
}

function isRecord(value: unknown): value is Record<string,unknown>{
    return(
        typeof value === 'object' && value !== null && !Array.isArray(value)
    )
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

export const PATCH: RequestHandler = async ({ request, locals, params }) => {
    if (!isUuid(params.id)) {
        return jsonResponse({ error: 'Invalid artwork ID.'}, 400)
    }

    const { data: { user }, error: authError } = await locals.supabase.auth.getUser();
    if(authError || !user){
        return jsonResponse({ error: 'Sign in to rename artwork.' }, 401);
    }

    let body: unknown;

    try{
        body = await request.json();
    } catch {
        return jsonResponse({ error: 'Invalid request data.'}, 400);
    }

    if(!isRecord(body) || typeof body.title !== 'string'){
        return jsonResponse( { error: 'Artworks require a valid title.' }, 400);
    }

    const title = body.title.trim();

    if(!title || title.length > MAX_TITLE_LENGTH){
        return jsonResponse({ error: `Artwork titles must contain between 1 and ${MAX_TITLE_LENGTH} characters.` }, 400);
    }

    const { data, error: updateError } = await locals.supabase
    .from('artworks')
    .update({ title })
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select('id, title')
    .maybeSingle();

    if(updateError){
        console.error('Error renaming artwork: ', updateError);
        return jsonResponse({ error: 'Unable to rename artwork. Please try again.' }, 500);
    }

    if(!data){
        return jsonResponse({ error: 'Artwork not found.' }, 404);
    }

    return jsonResponse({ artwork: data });
}

export const DELETE: RequestHandler = async ({ locals, params }) => {
    if(!isUuid(params.id)){
        return jsonResponse({ error: 'Invalid artwork ID.' }, 400);
    }

    const { data: { user }, error: authError } = await locals.supabase.auth.getUser();
    if(authError || !user){
        return jsonResponse({ error: 'Sign in to delete artwork.' }, 401);
    }

    const { error: deleteError } = await locals.supabase
    .from('artworks')
    .delete()
    .eq('id', params.id)
    .eq('user_id', user.id);

    if(deleteError){
        console.error("Error while attempting to delete artwork: ", deleteError);
        return jsonResponse({ error: 'Unable to delete artwork. Please try again.' }, 500);
    }

    return new Response(null, {
        status: 204,
        headers: { 'Cache-Control': 'no-store' }
    })
}