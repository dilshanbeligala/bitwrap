import {NextRequest,NextResponse} from 'next/server';
export const runtime='nodejs';
const query=`query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){login name avatarUrl contributionsCollection(from:$from,to:$to){totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}} commitContributionsByRepository(maxRepositories:100){repository{nameWithOwner primaryLanguage{name} stargazerCount} contributions{totalCount}}}}}`;
export async function GET(req:NextRequest){
 const login=req.nextUrl.searchParams.get('username')?.trim()||'';
 const year=Number(req.nextUrl.searchParams.get('year'));
 const current=new Date().getUTCFullYear();
 if(!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(login)||!Number.isInteger(year)||year<2008||year>current)return NextResponse.json({error:'Enter a valid GitHub username and year.'},{status:400});
 if(!process.env.GITHUB_TOKEN)return NextResponse.json({error:'Server configuration required: GITHUB_TOKEN.'},{status:503});
 try{
 const res=await fetch('https://api.github.com/graphql',{method:'POST',headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({query,variables:{login,from:year+'-01-01T00:00:00Z',to:year===current?new Date().toISOString():year+'-12-31T23:59:59Z'}}),next:{revalidate:300},signal:AbortSignal.timeout(15000)});
 if(!res.ok)return NextResponse.json({error:'GitHub is temporarily unavailable.'},{status:502});
 const result=await res.json();const u=result.data?.user;
 if(!u)return NextResponse.json({error:'GitHub user unavailable or API limit reached.'},{status:404});
 const c=u.contributionsCollection;
 if(!c||result.errors?.length)return NextResponse.json({error:'GitHub returned incomplete data. Try again later.'},{status:502});
 const days=c.contributionCalendar.weeks.flatMap((w:{contributionDays:{date:string;contributionCount:number}[]})=>w.contributionDays).filter((d:{date:string})=>d.date.startsWith(String(year))).sort((a:{date:string},b:{date:string})=>a.date.localeCompare(b.date));
 let streak=0,longest=0;const months=Array(12).fill(0);
 for(const d of days){streak=d.contributionCount?streak+1:0;longest=Math.max(streak,longest);months[Number(d.date.slice(5,7))-1]+=d.contributionCount;}
 const repos=c.commitContributionsByRepository.map((r:{repository:{nameWithOwner:string;primaryLanguage:{name:string}|null;stargazerCount:number};contributions:{totalCount:number}})=>({name:r.repository.nameWithOwner,language:r.repository.primaryLanguage?.name||'Unknown',commits:r.contributions.totalCount,stars:r.repository.stargazerCount})).sort((a:{commits:number},b:{commits:number})=>b.commits-a.commits);
 const langs:Record<string,number>=Object.create(null);for(const r of repos)langs[r.language]=(langs[r.language]||0)+r.commits;
 return NextResponse.json({login:u.login,name:u.name,avatar:u.avatarUrl,year,total:c.contributionCalendar.totalContributions,commits:c.totalCommitContributions,issues:c.totalIssueContributions,prs:c.totalPullRequestContributions,reviews:c.totalPullRequestReviewContributions,longest,months,days,repos,languages:Object.entries(langs).sort((a,b)=>b[1]-a[1])});
 }catch{return NextResponse.json({error:'Unable to reach GitHub. Please retry.'},{status:502});}
}