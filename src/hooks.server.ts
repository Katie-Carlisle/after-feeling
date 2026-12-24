import{ PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_PUBLISHABLE_KEY } from '$app/env/public';
import { createServerClient } from '@supabase/ssr';
import type { Handle } from '@sveltejs/kit/hooks';

export const handle: Handle = async ({ event, resolve }) => { /*event contains cookies, url + local data
                                                                resolve continues processing request */
    event.locals.supabase = createServerClient( //request specific client
        PUBLIC_SUPABASE_URL,
        PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            cookies: {
                getAll: () => event.cookies.getAll(),
                setAll: (cookiesToSet, headers) => {

                    cookiesToSet.forEach(({ name, value, options }) => {
                    /*name = identifier, value = contained info, options = settings/attributes*/
                        event.cookies.set(name, value, {
                            ...options,
                            path: '/'
                        });
                    });

                    if(Object.keys(headers).length > 0){
                        event.setHeaders(headers);
                    }
                }
            }
        }
    )

    return resolve(event, {
        filterSerializedResponseHeaders(name: string){
            return name === 'content-range' || name === 'x-supabase-api-version';
        }
    })

}