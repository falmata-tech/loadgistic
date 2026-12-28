import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import {
  MANAGED_AUTH_ERROR,
  MANAGED_AUTH_UNAVAILABLE,
  MANAGED_GOOGLE_LOGIN_ENABLED,
  isNumericEmailOtp,
  localFixturePasswordLoginEnabled,
  localAuthInboxUrl,
  managedAccountLoginDestination,
  managedAuthCallbackUrl,
  managedWorkspaceDestination,
  normalizeManagedAuthEmail
} from '../src/lib/auth-flow.js';
import {
  createManagedOAuthHandoff,
  managedOAuthCallbackIntent,
  readManagedOAuthHandoff
} from '../src/lib/managed-oauth-flow.js';
import {networkAuthContinuation,networkPostLoginTarget,networkWorkspaceHref} from '../src/lib/network-return-intent.js';
import {signupAudience,signupEntry} from '../src/lib/signup-audience.js';

function browserOtpVerification(replies,{expired=false}={}){
  const raw=readFileSync('src/app/api/applications/email-otp/verify/route.ts','utf8'),calls=[];
  const ast=ts.createSourceFile('verify/route.ts',raw,ts.ScriptTarget.Latest,true);
  const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(ast,ast.statements.filter(node=>!ts.isImportDeclaration(node))));
  const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
  const actor={id:'local-only',email:'local@example.invalid'};
  const ports={
    MANAGED_AUTH_ERROR,MANAGED_AUTH_UNAVAILABLE,isNumericEmailOtp,managedAccountLoginDestination,
    networkAuthContinuation,networkPostLoginTarget,networkWorkspaceHref,signupAudience,signupEntry,
    MANAGED_SIGNUP_COOKIE:'signup',MANAGED_OAUTH_COOKIE:'oauth',readProviderSignupHandoff:()=>expired?null:{email:actor.email},
    redirectUrl:(request,path)=>new URL(path,request.url),text:(form,key)=>String(form.get(key)||''),
    requestKey:()=> 'local-key',checkRateLimit:async()=>({allowed:true}),usesPersonalUsername:()=>false,
    getManagedCurrentUser:async()=>({id:actor.id,active:true,role:'CUSTOMER'}),
    NextResponse:{redirect:(location,status)=>({status,headers:new Headers({Location:location.href}),cookies:{set(){}}})},
    createSupabaseRouteClient:()=>({auth:{
      verifyOtp:async({type})=>{calls.push(type);const error=replies.shift();return{data:{user:error?null:actor},error};},
      signOut:async options=>calls.push('signOut:'+options?.scope),
    }}),
  };
  const exports={};new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
  const form=new FormData();form.set('audience','EXISTING');form.set('code','123456');
  form.set('from','shared-capacity');form.set('continue','/@shared-transporter?vehicle=LG-VEH-O01');
  const request={url:'http://127.0.0.1:3100/api/applications/email-otp/verify',cookies:{get:()=>null},formData:async()=>form};
  return {run:()=>exports.POST(request),calls};
}

test('expired browser handoffs restart email entry with the existing destination and no verification attempt',async()=>{
  const h=browserOtpVerification([],{expired:true});
  const response=await h.run(),location=new URL(response.headers.get('Location'));
  assert.equal(location.pathname,'/login');
  assert.equal(location.searchParams.has('step'),false);
  assert.equal(location.searchParams.get('error'),'The code is incorrect or expired. Request a fresh code if needed.');
  assert.equal(location.searchParams.get('continue'),'/@shared-transporter?vehicle=LG-VEH-O01');
  assert.deepEqual(h.calls,[]);
});

test('browser verification retains the code step and exact continuation on upstream retryable errors',async()=>{
  for(const [error,message] of [
    [{status:429},'Please wait before trying another code.'],[{status:502},MANAGED_AUTH_UNAVAILABLE],
    [{status:408},MANAGED_AUTH_UNAVAILABLE],[{name:'AuthRetryableFetchError'},MANAGED_AUTH_UNAVAILABLE],
  ]){
    const h=browserOtpVerification([{...error,message:'private upstream details'}]);
    const response=await h.run(),location=new URL(response.headers.get('Location'));
    assert.equal(response.status,303);assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal(location.pathname,'/login');assert.equal(location.searchParams.get('error'),message);
    assert.equal(location.searchParams.get('step'),'code');
    assert.equal(location.searchParams.get('continue'),'/@shared-transporter?vehicle=LG-VEH-O01');
    assert.deepEqual(h.calls,['signup']);
  }
});

test('browser verification uses the alternate email verifier only for an ordinary code mismatch',async()=>{
  const alternate=browserOtpVerification([{status:403,code:'otp_expired'},null]);
  assert.equal((await alternate.run()).headers.get('Location'),'/@shared-transporter?vehicle=LG-VEH-O01');
  assert.deepEqual(alternate.calls,['signup','email']);
  const revoked=browserOtpVerification([{status:403,code:'user_banned'}]);
  assert.equal(new URL((await revoked.run()).headers.get('Location')).searchParams.get('error'),MANAGED_AUTH_ERROR);
  assert.deepEqual(revoked.calls,['signup','signOut:local']);
  const unknownDenial=browserOtpVerification([{status:403,message:'Upstream denied access'}]);
  assert.equal(new URL((await unknownDenial.run()).headers.get('Location')).searchParams.get('error'),MANAGED_AUTH_ERROR);
  assert.deepEqual(unknownDenial.calls,['signup','signOut:local']);
  const unavailable=browserOtpVerification([{status:403,code:'otp_expired'},{status:503}]);
  assert.equal(new URL((await unavailable.run()).headers.get('Location')).searchParams.get('error'),MANAGED_AUTH_UNAVAILABLE);
  assert.deepEqual(unavailable.calls,['signup','email']);
  const wrongCode=browserOtpVerification([{status:403,code:'otp_expired'},{status:403,code:'otp_expired'}]);
  const restart=new URL((await wrongCode.run()).headers.get('Location'));
  assert.equal(restart.searchParams.get('error'),'The code is incorrect or expired. Request a fresh code if needed.');
  assert.equal(restart.searchParams.get('step'),'code');
  assert.deepEqual(wrongCode.calls,['signup','email','signOut:local']);
});

test('managed callback is fixed to the deployment-owned HTTPS origin',()=>{
  assert.equal(managedAuthCallbackUrl({
    environment:{NODE_ENV:'production',APP_URL:'https://loadgistic.netlify.app/ignored/path'},
    requestUrl:'https://attacker.example/callback'
  }),'https://loadgistic.netlify.app/api/auth/callback');
  assert.equal(managedAuthCallbackUrl({environment:{NODE_ENV:'production'},requestUrl:'https://loadgistic.netlify.app'}),null);
  assert.equal(managedAuthCallbackUrl({environment:{NODE_ENV:'production',APP_URL:'http://loadgistic.example'}}),null);
  assert.equal(managedAuthCallbackUrl({environment:{NODE_ENV:'production',APP_URL:'https://user:secret@loadgistic.example'}}),null);
  assert.equal(managedAuthCallbackUrl({environment:{NODE_ENV:'development',APP_URL:'http://127.0.0.1:3100'},requestUrl:'http://127.0.0.1:3001/login'}),'http://127.0.0.1:3001/api/auth/callback');
});

test('local Auth code testing points only isolated Supabase at its local inbox',()=>{
  assert.equal(localAuthInboxUrl({NODE_ENV:'development',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:55321'}),'http://127.0.0.1:55324');
  assert.equal(localAuthInboxUrl({NODE_ENV:'development',NEXT_PUBLIC_SUPABASE_URL:'https://example.supabase.co'}),null);
  assert.equal(localAuthInboxUrl({NODE_ENV:'production',NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:55321'}),null);
});

test('managed OAuth callbacks require a signed intent bound to the exact PKCE flow',()=>{
  const previous=process.env.SESSION_SECRET;
  process.env.SESSION_SECRET='managed-oauth-flow-test-secret-longer-than-32-characters';
  try{
    const loginFlow='0123456789abcdef0123456789abcdef';
    const accessFlow='fedcba9876543210fedcba9876543210';
    const login=createManagedOAuthHandoff('LOGIN',loginFlow);
    const access=createManagedOAuthHandoff('ACCESS',accessFlow);
    assert.deepEqual(
      {...readManagedOAuthHandoff(login),expiresAt:'future'},
      {intent:'LOGIN',flowId:loginFlow,expiresAt:'future'}
    );
    assert.ok(readManagedOAuthHandoff(login).expiresAt>Date.now());
    assert.equal(managedOAuthCallbackIntent(login),'LOGIN');
    assert.equal(managedOAuthCallbackIntent(login,loginFlow),'LOGIN');
    assert.equal(managedOAuthCallbackIntent(login,accessFlow),null);
    assert.equal(managedOAuthCallbackIntent(access,accessFlow),'ACCESS');
    assert.equal(managedOAuthCallbackIntent(`${access}altered`,accessFlow),null);
    assert.throws(()=>createManagedOAuthHandoff('LOGIN','short'),/INVALID_MANAGED_OAUTH_FLOW/);
  }finally{
    if(previous===undefined)delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET=previous;
  }
});

test('fixture passwords are explicitly non-production only',()=>{
  assert.equal(localFixturePasswordLoginEnabled({NODE_ENV:'development',ENABLE_LOCAL_FIXTURE_PASSWORD_LOGIN:'true'}),true);
  assert.equal(localFixturePasswordLoginEnabled({NODE_ENV:'development'}),false);
  assert.equal(localFixturePasswordLoginEnabled({NODE_ENV:'production',ENABLE_LOCAL_FIXTURE_PASSWORD_LOGIN:'true'}),false);
});

test('email-code inputs are bounded and normalized without account disclosure',()=>{
  assert.equal(normalizeManagedAuthEmail(' Provider@Example.COM '),'provider@example.com');
  assert.equal(normalizeManagedAuthEmail(' Owner+Truck@Example.COM '),'owner+truck@example.com');
  assert.notEqual(normalizeManagedAuthEmail('owner+truck@example.com'),normalizeManagedAuthEmail('owner+driver@example.com'));
  assert.equal(normalizeManagedAuthEmail('not-an-email'),null);
  assert.equal(isNumericEmailOtp('123456'),true);
  assert.equal(isNumericEmailOtp('12345678'),false);
  assert.equal(isNumericEmailOtp('12345'),false);
  assert.equal(isNumericEmailOtp('123 456'),false);
});

test('completed provider access enters work Home while business and platform destinations remain role-specific',()=>{
  assert.equal(managedWorkspaceDestination('SUPPORT'),'/support');
  assert.equal(managedWorkspaceDestination('ADMIN'),'/admin');
  for(const role of ['DRIVER','TRANSPORTER'])assert.equal(managedWorkspaceDestination(role),'/app/home');
  for(const role of ['SHIPPER','RECEIVER'])assert.equal(managedWorkspaceDestination(role),'/app/tracking');
  assert.equal(managedWorkspaceDestination('CUSTOMER'),'/app/business/capacity');
  assert.equal(managedWorkspaceDestination('CUSTOMER',{permissions:{capacity:true,tracking:true}}),'/app/business/capacity');
  assert.equal(managedWorkspaceDestination('CUSTOMER',{permissions:{capacity:false,tracking:true}}),'/app/business/tracking');
  assert.equal(managedWorkspaceDestination('CUSTOMER',{permissions:{capacity:false,tracking:false}}),'/app/business/account');
  assert.equal(managedWorkspaceDestination('UNKNOWN'),'/app/home');
});

test('unified account access requests minimum Google scopes and creates only an inactive OTP identity',()=>{
  const google=readFileSync(new URL('../src/app/api/applications/google/route.ts',import.meta.url),'utf8');
  const otp=readFileSync(new URL('../src/app/api/applications/email-otp/request/route.ts',import.meta.url),'utf8');
  const legacyGoogle=readFileSync(new URL('../src/app/api/auth/google/route.ts',import.meta.url),'utf8');
  const legacyOtp=readFileSync(new URL('../src/app/api/auth/email-otp/request/route.ts',import.meta.url),'utf8');
  const callback=readFileSync(new URL('../src/app/api/auth/callback/route.ts',import.meta.url),'utf8');
  const supabaseClients=['route.ts','server.ts','browser.ts','session-middleware.ts']
    .map(file=>readFileSync(new URL(`../src/lib/supabase/${file}`,import.meta.url),'utf8')).join('\n');
  assert.match(google,/provider:'google'/);
  assert.match(google,/scopes:'openid email profile'/);
  assert.match(google,/redirectTo:callbackUrl/);
  assert.match(google,/createManagedOAuthHandoff\('ACCESS',data\.flowId\)/);
  assert.match(google,/\[MANAGED_OAUTH_COOKIE,MANAGED_SIGNUP_COOKIE\]/);
  assert.match(google,/maxAge:0/);
  assert.match(callback,/managedOAuthCallbackHandoff\(oauthToken,flowId\)/);
  assert.match(callback,/accountAccess&&!signupHandoff/);
  assert.match(callback,/clearOAuthCookie\(response\)/);
  assert.match(callback,/exchangeCodeForSession\(code,\{flowId:oauthHandoff\.flowId\}\)/);
  assert.doesNotMatch(supabaseClients,/appendPkceFlowIdToRedirects/);
  assert.match(google,/managedAuthCallbackUrl\(\{requestUrl:redirectUrl\(request,'\/'\)\.toString\(\)\}\)/);
  assert.match(otp,/managedAuthCallbackUrl\(\{requestUrl:redirectUrl\(request,'\/'\)\.toString\(\)\}\)/);
  assert.match(otp,/shouldCreateUser:true/);
  assert.match(otp,/createProviderSignupHandoff\(email\)/);
  assert.match(otp,/managed-account-email-request'\),10,10\*60_000/);
  assert.match(otp,/managed-account-email-request:\$\{email\}`,5,10\*60_000/);
  assert.match(otp,/Too many code requests\. Try again in about/);
  assert.doesNotMatch(otp,/if\(error\).*MANAGED_AUTH_UNAVAILABLE/s);
  assert.match(legacyGoogle,/applications\/google\/route/);
  assert.match(legacyOtp,/applications\/email-otp\/request\/route/);
  assert.doesNotMatch(callback,/searchParams\.get\(['"]next['"]\)/);
});

test('local Google OAuth uses an ignored environment boundary and a dedicated callback',()=>{
  const config=readFileSync(new URL('../supabase/config.toml',import.meta.url),'utf8');
  const starter=readFileSync(new URL('../scripts/start-local-supabase.mjs',import.meta.url),'utf8');
  const workflow=readFileSync(new URL('../.github/workflows/ci.yml',import.meta.url),'utf8');
  assert.match(config,/\[auth\.external\.google\][\s\S]*enabled = true/);
  assert.match(config,/client_id = "env\(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID\)"/);
  assert.match(config,/secret = "env\(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET\)"/);
  assert.match(config,/site_url = "http:\/\/127\.0\.0\.1:3100"/);
  assert.match(starter,/\.local','google-oauth\.env'/);
  assert.match(starter,/INSECURE_LOCAL_GOOGLE_OAUTH_FILE_PERMISSIONS/);
  assert.match(starter,/stdio:\['ignore','ignore','inherit'\]/);
  assert.match(starter,/local-google-not-configured\.apps\.googleusercontent\.com/);
  assert.doesNotMatch(starter,/console\.log\([^)]*clientSecret/);
  // Validation and browser shards
  // each start their own Supabase instance through the guarded local wrapper.
  assert.equal((workflow.match(/node scripts\/ci-start-local-supabase\.mjs/g)||[]).length,2);
});

test('sign-in is separate from account-type selection and explains the local inbox',()=>{
  const login=readFileSync(new URL('../src/app/login/page.tsx',import.meta.url),'utf8');
  const signup=readFileSync(new URL('../src/app/signup/page.tsx',import.meta.url),'utf8');
  const setup=readFileSync(new URL('../src/app/apply/page.tsx',import.meta.url),'utf8');
  assert.match(login,/title=\{codeStep\?'Enter your code':'Sign in'\}/);
  assert.doesNotMatch(login,/type="radio" name="audience"/);
  assert.match(login,/name="audience" value="EXISTING"/);
  assert.match(login,/signupIntent=continuation\.startsWith\('\/@'\)\?networkProviderIntent\(/);
  assert.match(login,/sharedEntry\?networkBusinessSignupHref\(signupIntent\):from==='partner-discovery'\?'\/signup\?audience=PROVIDER':'\/signup'/);
  assert.match(signup,/audienceOptions\.map\([\s\S]*?type="radio" name="audience" value=\{value\}/);
  assert.match(signup,/\{value:'BUSINESS',title:'Plan freight with your transporters'/);
  assert.match(signup,/\{value:'PROVIDER',title:'Manage vehicles and share capacity'/);
  assert.match(signup,/networkLoginHref\(continuation\):'\/login'/);
  assert.doesNotMatch(login,/Continue to Loadgistic/);
  assert.match(login,/Local testing: open the email inbox/);
  assert.match(login,/Open the local email inbox in a new tab/);
  assert.doesNotMatch(setup,/Continue with Google|Email me a code/);
});

test('signup uses the same managed identity choices but may create only an inactive Auth identity',()=>{
  const google=readFileSync(new URL('../src/app/api/applications/google/route.ts',import.meta.url),'utf8');
  const otp=readFileSync(new URL('../src/app/api/applications/email-otp/request/route.ts',import.meta.url),'utf8');
  const verify=readFileSync(new URL('../src/app/api/applications/email-otp/verify/route.ts',import.meta.url),'utf8');
  const setup=readFileSync(new URL('../src/app/apply/page.tsx',import.meta.url),'utf8');
  const config=readFileSync(new URL('../supabase/config.toml',import.meta.url),'utf8');
  const template=readFileSync(new URL('../supabase/templates/signup-code.html',import.meta.url),'utf8');
  assert.match(google,/provider:'google'/);
  assert.match(google,/scopes:'openid email profile'/);
  assert.match(google,/managedAuthCallbackUrl\(\{requestUrl:redirectUrl\(request,'\/'\)\.toString\(\)\}\)/);
  assert.match(google,/createManagedOAuthHandoff\('ACCESS',data\.flowId\)/);
  assert.match(otp,/managedAuthCallbackUrl\(\{requestUrl:redirectUrl\(request,'\/'\)\.toString\(\)\}\)/);
  assert.match(otp,/shouldCreateUser:true/);
  assert.match(otp,/MANAGED_OAUTH_COOKIE/);
  assert.match(otp,/maxAge:0/);
  assert.match(verify,/readProviderSignupHandoff/);
  assert.match(verify,/projection\.active/);
  assert.match(verify,/audience==='PROVIDER'\?'\/apply':businessEntry\?networkWorkspaceHref\(continuation,true\):'\/signup\?verified=1'/);
  assert.match(verify,/type:'signup'/);
  assert.match(verify,/MANAGED_AUTH_ERROR/);
  assert.match(verify,/clearOAuthCookie\(response\)/);
  assert.match(setup,/authenticatedEmail===handoff\.email/);
  assert.match(config,/\[auth\.email\.template\.confirmation\][\s\S]*signup-code\.html/);
  assert.match(template,/\{\{ \.Token \}\}/);
});


test('email-only policy blocks Google entry and callback before identity side effects',()=>{
  assert.equal(MANAGED_GOOGLE_LOGIN_ENABLED,false);
  const start=readFileSync(new URL('../src/app/api/applications/google/route.ts',import.meta.url),'utf8');
  const callback=readFileSync(new URL('../src/app/api/auth/callback/route.ts',import.meta.url),'utf8');
  assert.ok(start.indexOf('if(!MANAGED_GOOGLE_LOGIN_ENABLED)')<start.indexOf('client.auth.signInWithOAuth'));
  assert.ok(callback.indexOf('if(!MANAGED_GOOGLE_LOGIN_ENABLED)')<callback.indexOf('client.auth.exchangeCodeForSession'));
  const login=readFileSync(new URL('../src/app/login/page.tsx',import.meta.url),'utf8');
  assert.doesNotMatch(login,/Continue with Google|auth-divider/);
});
