// An ordinary local start refreshes populated development examples once for
// this source and UTC day. Other backends and unconfigured workspaces can boot.
import {createServer} from 'node:net';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';

function run(command,args,options={}) {
  return spawnSync(command,args,{encoding:'utf8',maxBuffer:8_000_000,...options});
}
// Do not lock the fixture workspace for a duplicate preview that Next
// cannot start. Probe the same loopback interface and port as npm run dev.
async function previewPortAvailable(port){
  if(!Number.isInteger(port)||port<1||port>65535)return false;
  return new Promise((resolve,reject)=>{
    const probe=createServer();
    probe.once('error',error=>error.code==='EADDRINUSE'?resolve(false):reject(error));
    probe.listen(port,'127.0.0.1',()=>probe.close(()=>resolve(true)));
  });
}
async function ensureExamples(){
  const port=Number(process.env.PORT||3100);
  if(process.env.CI || !existsSync('.env.local')) return;
  process.loadEnvFile('.env.local');
  const endpoint=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL||'http://localhost');
  if(!['localhost','127.0.0.1'].includes(endpoint.hostname) || endpoint.port!=='55321') return;
  if(!await previewPortAvailable(port)) throw Error(`Local preview port ${port} is unavailable. Existing examples were left untouched.`);
  const container='supabase_db_loadgistic-local';
  const project=run('docker',['inspect','--format','{{index .Config.Labels "com.supabase.cli.project"}}',container]);
  if(project.stdout?.trim()!=='loadgistic-local') return;

  const head=run('git',['rev-parse','HEAD']);
  const changes=run('git',['ls-files','-m','-o','--exclude-standard','-z','--','src','apps/mobile/src','scripts','supabase/migrations','resources/fixtures']);
  if(head.status!==0 || changes.status!==0) throw Error('Could not identify the local example source');
  const hash=createHash('sha256').update(head.stdout.trim());
  for(const file of changes.stdout.split('\0').filter(Boolean).sort()){
    hash.update('\0'+file+'\0');
    if(existsSync(file))hash.update(readFileSync(file));
  }
  const anchor=new Date().toISOString();
  const generation='dev-'+anchor.slice(0,10)+'-'+hash.digest('hex').slice(0,24);
  const inspect=run('docker',['exec',container,'psql','-XAtq','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',
    `select case when max(version)::int < 295 then 'setup' when not exists(
       select 1 from auth.users where raw_app_meta_data->>'fixture_source'='loadgistic' and raw_user_meta_data->>'fixture_key'='user-admin'
     ) then 'setup' when exists(select 1 from public.audit_logs where action='EXAMPLE_NETWORK_GENERATION'
       and details->>'generation'='${generation}') then 'current' else 'refresh' end from supabase_migrations.schema_migrations`]);
  if(inspect.status!==0 || inspect.stdout.trim()!=='refresh') return;
  const refreshed=run(process.execPath,['scripts/refresh-example-network-local.mjs','--apply-local'],{
    stdio:'inherit',env:{...process.env,LOADGISTIC_EXAMPLE_AS_OF:anchor,LOADGISTIC_EXAMPLE_GENERATION:generation}
  });
  if(refreshed.status!==0) throw Error('Local Loadgistic example refresh failed; see the reported vehicle or fixture above.');
}
await ensureExamples();
