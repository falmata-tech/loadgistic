import {z} from 'zod';
import records from '../resources/fixtures/logistics-directory.json' with {type:'json'};

// Local sign-in aliases are derived only here. No address or verification file
// belongs to the reusable catalogue of fictional businesses.
const line=max=>z.string().trim().min(2).max(max).regex(/^[^\u0000-\u001f\u007f]+$/u);
const city=z.string().regex(/^builtin:[a-z ]+$/);
const schema=z.array(z.object({
  service:z.enum(['brokerage','forwarding','3pl']),
  name:line(100),
  handle:z.string().regex(/^[a-z][a-z0-9-]{2,42}$/),
  owner:line(80).regex(/^[A-Za-z]+ [A-Za-z]+$/),
  city,
  coverage:line(120),
  bio:line(280),
  vehicles:z.array(line(64)).min(1).max(15),
  areas:z.array(city).min(1).max(8),
  lanes:z.array(z.object({from:city,to:city}).strict().refine(pair=>pair.from!==pair.to)).min(1).max(8)
}).strict()).min(1).max(30);

export function localLogisticsDirectory(rows=records){
  const profiles=schema.parse(rows);
  for(const key of ['handle','owner','name']){
    const values=new Set(profiles.map(profile=>profile[key].toLowerCase()));
    if(values.size!==profiles.length)throw Error('DUPLICATE_LOGISTICS_FIXTURE_'+key.toUpperCase());
  }
  return Object.fromEntries(profiles.map(profile=>['directory-'+profile.handle,profile]));
}
