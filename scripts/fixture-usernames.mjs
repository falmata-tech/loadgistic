const authored=/^user-(?:admin|support|transporter|driver|company-driver(?:-2)?|public-(?:fleet-[0-9]{2}|fleet-driver-[0-9]{3}|owner-[0-9]{2}))$/;
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function requireFixtureUsernameSchema(schema){
 if(!schema?.paths?.['/rpc/seed_example_user_username']?.post||!schema?.paths?.['/rpc/user_username_state']?.post)throw Error('FIXTURE_USERNAME_MIGRATION_REQUIRED');
}

// Call after authored providers and fleet members exist. The DB independently
// verifies server-controlled fixture provenance and preserves a prior choice.
export async function seedAuthoredFixtureUsernames(client,sourceUsers,userIds){
 const bindings=sourceUsers.map(row=>({key:row.id,id:userIds.get(row.id)}));
 if(!bindings.length||bindings.some(binding=>!authored.test(binding.key)||!uuid.test(binding.id))
  ||new Set(bindings.map(binding=>binding.key)).size!==bindings.length||new Set(bindings.map(binding=>binding.id)).size!==bindings.length)throw Error('FIXTURE_USERNAME_BINDINGS_INVALID');
 for(const {id} of bindings){
  const {data:username,error}=await client.rpc('seed_example_user_username',{actor_user_id:id});
  if(error||typeof username!=='string'||!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(username))throw Error('FIXTURE_USERNAME_NOT_SAVED');
  const saved=await client.rpc('user_username_state',{actor_user_id:id});
  if(saved.error||saved.data?.username_chosen!==true||saved.data.username!==username)throw Error('FIXTURE_USERNAME_NOT_CONFIRMED');
 }
}
