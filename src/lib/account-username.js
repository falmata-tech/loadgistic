const reserved=new Set(['admin','api','app','login','logout','support','track','tracking','featured','privacy','terms','loadgistic']);
export function normalizeUsername(value){
 const name=typeof value==='string'?value.trim().replace(/^@/,'').toLowerCase():'';
 if(!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(name)||/^member-[a-f0-9]{32}$/.test(name)||reserved.has(name))throw Error('INVALID_USERNAME');
 return name;
}

// Only application-owned destinations can follow a completed username claim.
const onward=new Set(['/?view=private','/workspaces','/workspaces?start=business','/apply','/join-fleet','/signup?verified=1','/app/home','/app/tracking','/app/business/capacity','/app/business/tracking','/app/business/account','/admin','/support','/admin/support','/app/support']);
export function usernameDestination(value){return onward.has(value)?value:'/app/home';}
export function usernameOnboardingUrl(value){return '/username?'+new URLSearchParams({next:usernameDestination(value)});}
