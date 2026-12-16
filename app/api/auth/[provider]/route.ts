import {NextRequest,NextResponse} from 'next/server';
import {randomBytes,timingSafeEqual} from 'node:crypto';
export const runtime='nodejs';
export async function GET(req:NextRequest,{params}:{params:Promise<{provider:string}>}){
 const {provider}=await params;if(!['github','bitbucket'].includes(provider))return new NextResponse('Unknown provider',{status:404});
 const gh=provider==='github',prefix=gh?'GITHUB':'BITBUCKET',id=process.env[prefix+'_CLIENT_ID'],secret=process.env[prefix+'_CLIENT_SECRET'];
 const origin=process.env.APP_ORIGIN||req.nextUrl.origin;
 const callback=origin+'/api/auth/'+provider;
 const action=req.nextUrl.searchParams.get('action'),key='cw_'+provider,stateKey=key+'_state';
 const options={httpOnly:true,secure:origin.startsWith('https:'),sameSite:'lax' as const,path:'/'};
 if(action==='logout'){const res=NextResponse.redirect(origin+'/?provider='+provider);res.cookies.set(key,'',{...options,maxAge:0});res.cookies.set(stateKey,'',{...options,maxAge:0});return res}
 if(!id||!secret)return new NextResponse('Optional account authorization is not configured. Public mode remains available.',{status:503});
 if(action==='start'){
 const state=randomBytes(32).toString('hex');const url=new URL(gh?'https://github.com/login/oauth/authorize':'https://bitbucket.org/site/oauth2/authorize');
 url.search=new URLSearchParams({client_id:id,response_type:'code',redirect_uri:callback,state,...(gh?{scope:'read:user repo'}:{})}).toString();
 const res=NextResponse.redirect(url);res.cookies.set(stateKey,state,{...options,maxAge:600});return res;
 }
 const state=req.nextUrl.searchParams.get('state')||'',expected=req.cookies.get(stateKey)?.value||'',code=req.nextUrl.searchParams.get('code');
 if(!code||!expected||state.length!==expected.length||!timingSafeEqual(Buffer.from(state),Buffer.from(expected)))return new NextResponse('Invalid or expired authorization request.',{status:400});
 try{
 const body=new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:callback,...(gh?{client_id:id,client_secret:secret}:{})});
 const response=await fetch(gh?'https://github.com/login/oauth/access_token':'https://bitbucket.org/site/oauth2/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded',...(!gh?{Authorization:'Basic '+Buffer.from(id+':'+secret).toString('base64')}:{})},body,signal:AbortSignal.timeout(10000),cache:'no-store'});
 const result=await response.json();if(!response.ok||typeof result.access_token!=='string')throw Error('Authorization failed');
 const res=NextResponse.redirect(origin+'/?provider='+provider+'&connected=1');res.cookies.set(key,result.access_token,{...options,maxAge:Math.min(3600,Number(result.expires_in)||3600)});res.cookies.set(stateKey,'',{...options,maxAge:0});return res;
 }catch{return new NextResponse('Authorization failed. Try again.',{status:502})}
}