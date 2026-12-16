import {NextRequest,NextResponse} from 'next/server';
export const runtime='nodejs';
export const maxDuration=60;
type Repo={name:string;language:string;commits:number;stars:number;url:string};
type Entry={date:string;repo:string;language:string;url:string};
class ApiError extends Error{constructor(public status:number,message:string){super(message)}}
async function get(url:string,token?:string){
 const res=await fetch(url,{headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{})},signal:AbortSignal.timeout(10000),cache:'no-store'});
 if(!res.ok)throw new ApiError(res.status===429||res.status===403?429:res.status===404?404:502,res.status===429||res.status===403?'Provider rate limit or access restriction. Try again later.':res.status===404?'Public account or workspace not found.':'Provider unavailable.');
 return res.json();
}
const github='https://api.github.com',bb='https://api.bitbucket.org/2.0';
const query=`query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){login name avatarUrl contributionsCollection(from:$from,to:$to){restrictedContributionsCount totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}} commitContributionsByRepository(maxRepositories:100){repository{nameWithOwner isPrivate primaryLanguage{name} stargazerCount} contributions{totalCount}}}}}`;
function aggregate(year:number,entries:Entry[]){
 const counts=new Map<string,number>(),repositories=new Map<string,Repo>();
 for(const e of entries){const day=e.date.slice(0,10);if(!day.startsWith(String(year)))continue;counts.set(day,(counts.get(day)||0)+1);const r=repositories.get(e.repo)||{name:e.repo,language:e.language,commits:0,stars:0,url:e.url};r.commits++;repositories.set(e.repo,r)}
 const days=[];for(let t=Date.UTC(year,0,1);t<Math.min(Date.UTC(year+1,0,1),Date.now());t+=86400000){const date=new Date(t).toISOString().slice(0,10);days.push({date,contributionCount:counts.get(date)||0})}
 return {days,repos:[...repositories.values()].sort((a,b)=>b.commits-a.commits)};
}
function finish(days:{date:string;contributionCount:number}[],repos:Repo[]){
 let streak=0,longest=0;const months=Array<number>(12).fill(0);for(const d of days){streak=d.contributionCount?streak+1:0;longest=Math.max(streak,longest);months[Number(d.date.slice(5,7))-1]+=d.contributionCount}
 const langs=new Map<string,number>();for(const r of repos)if(r.language!=='Unknown')langs.set(r.language,(langs.get(r.language)||0)+r.commits);
 return {days,repos,longest,months,languages:[...langs].sort((a,b)=>b[1]-a[1])};
}
export async function GET(req:NextRequest){
 const login=req.nextUrl.searchParams.get('username')?.trim()||'',year=Number(req.nextUrl.searchParams.get('year')),provider=req.nextUrl.searchParams.get('provider')||'github',auth=req.nextUrl.searchParams.get('mode')==='authenticated';
 const current=new Date().getUTCFullYear();
 if(!['github','bitbucket'].includes(provider)||!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(login)||!Number.isInteger(year)||year<2008||year>current)return NextResponse.json({error:'Enter a valid account or workspace and year.'},{status:400});
 const headers={'Cache-Control':'private, no-store'};
 try{
 const token=auth?req.cookies.get('cw_'+provider)?.value:undefined;
 if(auth&&!token)throw new ApiError(401,'Connect your account first.');
 if(provider==='github'){
 const u=await get(github+(auth?'/user':'/users/'+encodeURIComponent(login)),token);
 if(auth&&u.login.toLowerCase()!==login.toLowerCase())throw new ApiError(403,'Authenticated reports must use your own GitHub username.');
 if(auth||process.env.GITHUB_TOKEN){
 const graphToken=auth?token:process.env.GITHUB_TOKEN;
 const res=await fetch(github+'/graphql',{method:'POST',headers:{Authorization:'Bearer '+graphToken,'Content-Type':'application/json'},body:JSON.stringify({query,variables:{login:u.login,from:year+'-01-01T00:00:00Z',to:year===current?new Date().toISOString():year+'-12-31T23:59:59Z'}}),cache:'no-store',signal:AbortSignal.timeout(15000)});
 const result=await res.json(),c=result.data?.user?.contributionsCollection;
 if(!res.ok||!c||result.errors?.length){if(auth)throw new ApiError(502,'Authorized contribution data unavailable.');}else{
 const days=c.contributionCalendar.weeks.flatMap((w:{contributionDays:{date:string;contributionCount:number}[]})=>w.contributionDays).filter((d:{date:string})=>d.date.startsWith(String(year))).sort((a:{date:string},b:{date:string})=>a.date.localeCompare(b.date));
 const repos:Repo[]=c.commitContributionsByRepository.filter((r:{repository:{isPrivate:boolean}})=>auth||!r.repository.isPrivate).map((r:{repository:{nameWithOwner:string;isPrivate:boolean;primaryLanguage:{name:string}|null;stargazerCount:number};contributions:{totalCount:number}})=>({name:r.repository.nameWithOwner,language:r.repository.primaryLanguage?.name||'Unknown',commits:r.contributions.totalCount,stars:r.repository.stargazerCount,url:'https://github.com/'+r.repository.nameWithOwner})).sort((a:Repo,b:Repo)=>b.commits-a.commits);
 return NextResponse.json({provider,mode:auth?'authenticated':'public',metric:'contributions',restricted:c.restrictedContributionsCount,login:u.login,name:u.name,avatar:u.avatar_url,year,total:c.contributionCalendar.totalContributions,commits:c.totalCommitContributions,issues:c.totalIssueContributions,prs:c.totalPullRequestContributions,reviews:c.totalPullRequestReviewContributions,...finish(days,repos),coverage:auth?'Authorized GitHub calendar; repository breakdown capped at 100.':'GitHub contribution calendar including visible anonymized restricted counts. Public repository breakdown only, capped at 100. Contributions are not all commits.'},{headers});
 }}
 const range=year+'-01-01..'+year+'-12-31';
 const q=new URLSearchParams({q:'author:'+u.login+' author-date:'+range,per_page:'100',sort:'author-date',order:'desc'});
 const search=await get(github+'/search/commits?'+q);
 const entries:Entry[]=[];const seen=new Set<string>();
 // Search is capped deliberately to keep anonymous API usage bounded.
 const pages=Math.min(3,Math.ceil(search.total_count/100));
 for(let page=1;page<=pages;page++){
 const result=page===1?search:await get(github+'/search/commits?'+q+'&page='+page);
 for(const item of result.items||[]){if(seen.has(item.sha))continue;seen.add(item.sha);entries.push({date:item.commit.author.date,repo:item.repository.full_name,language:item.repository.language||'Unknown',url:item.repository.html_url})}
 }
 const {days,repos}=aggregate(year,entries);
 // The search response does not reliably include repository language.
 await Promise.all(repos.slice(0,5).map(async r=>{try{const detail=await get(github+'/repos/'+r.name);r.language=detail.language||'Unknown'}catch{}}));
 return NextResponse.json({provider,mode:'public',metric:'sampled commits',restricted:null,login:u.login,name:u.name,avatar:u.avatar_url,year,total:entries.length,commits:entries.length,issues:null,prs:null,reviews:null,...finish(days,repos),coverage:'Public indexed commits only; up to 300 results. Not the full GitHub contribution calendar. Languages sampled from up to five repositories.'},{headers});
 }
 const workspace=encodeURIComponent(login);
 const profile=await get(bb+'/workspaces/'+workspace,token);
 const list=await get(bb+'/repositories/'+workspace+'?pagelen=10&sort=-updated_on',token);
 const entries:Entry[]=[];const seen=new Set<string>();
 let failures=0;
 await Promise.all((list.values||[]).slice(0,10).filter((r:{is_private:boolean})=>auth||!r.is_private).map(async (r:{full_name:string;slug:string;language:string})=>{
 try{const result=await get(bb+'/repositories/'+workspace+'/'+encodeURIComponent(r.slug)+'/commits?pagelen=100',token);
 for(const c of result.values||[]){if(!String(c.date).startsWith(String(year))||seen.has(c.hash))continue;seen.add(c.hash);entries.push({date:c.date,repo:r.full_name,language:r.language||'Unknown',url:'https://bitbucket.org/'+r.full_name})}
 }catch{failures++}
 }));
 if(failures&&entries.length===0)throw new ApiError(502,'Commit history unavailable for the sampled repositories.');
 const {days,repos}=aggregate(year,entries);
 return NextResponse.json({provider,mode:auth?'authenticated':'public',metric:'sampled commits',restricted:null,login:profile.slug||login,name:profile.name||login,avatar:profile.links?.avatar?.href||'',year,total:entries.length,commits:entries.length,issues:null,prs:null,reviews:null,...finish(days,repos),coverage:'Workspace activity, not individual author activity. Sample of up to 10 recently updated repositories and 100 default-branch commits each. '+(failures?failures+' repositories unavailable. ':'')+'Older or inaccessible activity is excluded.'},{headers});
 }catch(e){return NextResponse.json({error:e instanceof ApiError?e.message:'Unable to retrieve provider data. Try again later.'},{status:e instanceof ApiError?e.status:502,headers})}
}