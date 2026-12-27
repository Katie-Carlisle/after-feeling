import { PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY} from '$app/env/public';
import { createBrowserClient, createServerClient, isBrowser} from '@supabase/ssr';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async({ fetch, data, depends }) => { //available across app
    depends('supabase:auth'); //reload on auth change

    const supabase = isBrowser() ? createBrowserClient( //browser client if its on the browser
        PUBLIC_SUPABASE_URL, 
        PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            global: { fetch }
        }
    ) : createServerClient(
        PUBLIC_SUPABASE_URL, 
        PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            global: { fetch },
            cookies: {
                getAll(){
                    return data.cookies; //comes from +layout.server.ts
                }
            }
        }
    )

    const { data: claimsData, error } = await supabase.auth.getClaims(); //user authentication information
    const claims = error ? null : claimsData?.claims;

    return{
        supabase,
        claims
    }
}