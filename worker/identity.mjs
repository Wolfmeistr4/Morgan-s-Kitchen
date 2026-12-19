// No persistent token, scheduled job, API key fallback, or automatic retry.
export function configured(env){
 return typeof env.OPENAI_IDENTITY?.getToken==='function' &&
  !!env.OPENAI_PROVIDER_ID?.trim() && !!env.OPENAI_SERVICE_ACCOUNT_ID?.trim()
}
export async function exchange(env){
 const jwt=await env.OPENAI_IDENTITY.getToken()
 if(typeof jwt!=='string'||!jwt)throw Error('Missing assertion')
 const response=await fetch('https://auth.openai.com/oauth/token',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({
   grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',
   subject_token_type:'urn:ietf:params:oauth:token-type:jwt',
   subject_token:jwt,identity_provider_id:env.OPENAI_PROVIDER_ID.trim(),
   service_account_id:env.OPENAI_SERVICE_ACCOUNT_ID.trim()
  })
 })
 if(!response.ok)throw Error('Exchange rejected')
 const x=await response.json()
 if(typeof x.access_token!=='string'||!/^\S+$/.test(x.access_token)||
    x.token_type?.toLowerCase()!=='bearer'||!Number.isSafeInteger(x.expires_at)||
    x.expires_at<=Date.now()/1000+40)throw Error('Invalid or expiring credential')
 return x.access_token
}
