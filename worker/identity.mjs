// No persistent token, scheduled job, API key fallback, or automatic retry.
export function configured(env){
 return typeof env.OPENAI_IDENTITY?.getToken==='function' &&
  !!env.OPENAI_PROVIDER_ID?.trim() && !!env.OPENAI_SERVICE_ACCOUNT_ID?.trim()
}
class SignInError extends Error {}
export function signInMessage(e){
 return 'Keyless sign-in failed. '+(e instanceof SignInError?e.message:'Unexpected authentication error.')
}
export async function exchange(env){
 if([env.OPENAI_PROVIDER_ID,env.OPENAI_SERVICE_ACCOUNT_ID].some(v=>/[\s"'…]|\.\.\./.test(v.trim())))throw new SignInError('Check both IDs for quotes, spaces or truncated text.')
 let jwt
 try{jwt=await env.OPENAI_IDENTITY.getToken()}catch{throw new SignInError('Cloudflare could not issue a Worker identity token.')}

 if(typeof jwt!=='string'||!jwt)throw new SignInError('Cloudflare returned an empty identity token.')
 let response
 try{response=await fetch('https://auth.openai.com/oauth/token',{
  method:'POST',redirect:'manual',signal:AbortSignal.timeout(7000),
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({
   grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',
   subject_token_type:'urn:ietf:params:oauth:token-type:jwt',
   subject_token:jwt,identity_provider_id:env.OPENAI_PROVIDER_ID.trim(),
   service_account_id:env.OPENAI_SERVICE_ACCOUNT_ID.trim()
  })
 })
 }catch(e){throw new SignInError(e?.name==='TimeoutError'?'OpenAI token exchange timed out.':'Could not reach the OpenAI token endpoint.')}
 if(response.status>=300&&response.status<400)throw new SignInError('OpenAI token endpoint returned a redirect. Request stopped.')
 if(!response.ok){
  let body={}
  try{body=await response.json()}catch{}
  const detail=[body?.error?.code,body?.error?.message,body?.error_description,body?.error].filter(v=>typeof v==='string').join(' ')
  const hint=[
   [/audience/i,'Check the provider audience including /v1.'],
   [/issuer|discovery|jwks/i,'Check the issuer and OIDC discovery settings.'],
   [/mapping|service.account/i,'Check the service account ID and mapping claims.'],
   [/identity.provider/i,'Check the provider ID and provider status.'],
   [/signature|algorithm/i,'Check the OIDC signing configuration.'],
   [/expired|not yet valid/i,'Check identity token timing.']
  ].find(([pattern])=>pattern.test(detail))
  throw new SignInError('OpenAI token endpoint returned HTTP '+response.status+'. '+(hint?.[1]||''))
 }
 let x
 try{x=await response.json()}catch{throw new SignInError('OpenAI returned an unreadable token response.')}
 if(typeof x.access_token!=='string'||!/^\S+$/.test(x.access_token)||
    x.token_type?.toLowerCase()!=='bearer'||!Number.isSafeInteger(x.expires_at)||
    x.expires_at<=Date.now()/1000+40)throw new SignInError('OpenAI returned an invalid or nearly expired access token.')
 return x.access_token
}
