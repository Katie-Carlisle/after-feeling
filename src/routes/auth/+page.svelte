<script lang="ts">
    import type { PageProps } from "../$types";
    import { goto, invalidate } from '$app/navigation';

    let {data}: PageProps = $props();

    type AuthMode = 'signup' | 'signin';
    let mode = $state<AuthMode>('signup');

    let email = $state('');
    let password = $state('');
    let confirmPassword = $state('');
    let loading = $state(false);
    let errMsg = $state('');
    let succMsg = $state('');

    async function handleSubmit(event: SubmitEvent){
        event.preventDefault();

        errMsg = '';
        succMsg= '';

        if(mode === 'signup' && password!== confirmPassword){
            errMsg = 'Your passwords differ...';
            return;
        }

        loading = true;

        try{
            const washedEmail = email.trim().toLowerCase();
            if(mode === 'signup'){ //create acc
                const {data: signUpData, error} = await data.supabase.auth.signUp({
                    email: washedEmail,
                    password: password,
                    options: {
                        emailRedirectTo: `${window.location.origin}/auth/callback`
                    }
                })

                if(error) throw error;

                if(signUpData.session){ //if no confirmation email implementation yet
                    await invalidate('supabase:auth');
                    await goto('/gallery')
                }
                else{
                    succMsg= "Account initialised... Check your email to confirm your identity..."
                }
            }
            else{ //already got acc
                const { error } = await data.supabase.auth.signInWithPassword({
                    email: washedEmail,
                    password: password
                });

                if(error) throw error;

                await invalidate('supabase:auth');
                await goto('/gallery');
            }
        }
        catch (err){
            errMsg = err instanceof Error ? err.message : 'Something has gone wrong... Please try again.'
        }
        finally{
            loading = false;
        }
    }

</script>

<section class="auth-container">
    <h1>
        {mode === 'signup' ? 'Welcome...' : 'Welcome back...'}
    </h1>

    <p>
        {mode === 'signup'
            ? 'Begin your journey...'
            : 'Return to your past experiences...'}
    </p>

    <form onsubmit={handleSubmit}>

        <label for="email">Email address</label>

        <input
            id="email"
            type="email"
            bind:value={email}
            autocomplete="email"
            required
        />

        <label for="password">Password</label>

        <input
            id="password"
            type="password"
            bind:value={password}
            autocomplete={mode === 'signup'
                ? 'new-password'
                : 'current-password'}
            required
        />

        {#if mode === 'signup'}

            <label for="confirm-password">Confirm password</label>

            <input
                id="confirm-password"
                type="password"
                bind:value={confirmPassword}
                autocomplete="new-password"
                required
            />

        {/if}

        {#if errMsg}
            <p role="alert">{errMsg}</p>
        {/if}

        {#if succMsg}
            <p role="status">{succMsg}</p>
        {/if}

        <button type="submit" disabled={loading}>
            {#if loading}
                Please wait...
            {:else if mode === 'signup'}
                Create account...
            {:else}
                Sign in...
            {/if}
        </button>

    </form>

    <button
        type="button"
        onclick={() => {
            mode = mode === 'signup' ? 'signin' : 'signup';
            errMsg = '';
            succMsg = '';
            confirmPassword = '';
        }}
    >
        {mode === 'signup'
            ? 'Have you been here before? Sign in'
            : 'Are you new here? Create an account'}
    </button>

</section>
