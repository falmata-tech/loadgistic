import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

// Compile an inspected private binding receipt to SQL. This operation is offline.
const [receiptPath, mode, ...extra] = process.argv.slice(2);
if (!receiptPath || !['--rehearse', '--apply'].includes(mode) || extra.length) {
  throw Error('Expected a private receipt path and --rehearse or --apply.');
}

const receipt = JSON.parse(readFileSync(receiptPath, 'utf8'));
const binding = receipt.rows?.[0];
if (!Array.isArray(receipt.rows) || receipt.rows.length !== 1 ||
    !Array.isArray(binding?.members) || binding.members.length !== 1 ||
    !Array.isArray(binding.trucks) || binding.trucks.length !== 2) {
  throw Error('Expected one registered reviewer owner and two trucks.');
}
const verification=binding.verification;
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const objectTime=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  &&Number.isFinite(Date.parse(value))&&new Date(value.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)===value.slice(0,10);
const assets={
  IDENTITY:'supabase://verification/verification/example-network/v1/owner-id.jpg',
  BUSINESS_LICENSE:'supabase://verification/verification/example-network/v1/enterprise-licence.jpg',
  BUSINESS_ADDRESS:'supabase://verification/verification/example-network/v1/business-location.jpg'
};
if(!exact(verification,['reviewerId','documents'])||!uuid(verification.reviewerId)||!Array.isArray(verification.documents)||verification.documents.length!==3)
  throw Error('Expected an explicit Trust reviewer and all three inspected business-document object bindings.');
const types=new Set();
for(const document of verification.documents){
  if(!exact(document,['type','storagePath','objectId','updatedAt','size','mimeType'])||!Object.hasOwn(assets,document.type)||types.has(document.type)
    ||document.storagePath!==assets[document.type]||!uuid(document.objectId)||document.mimeType!=='image/jpeg'
    ||!Number.isSafeInteger(document.size)||document.size<1||document.size>4*1024*1024
    ||!objectTime(document.updatedAt))
    throw Error('Business-document bindings must match the three inspected managed JPEG objects.');
  types.add(document.type);
}
const quote = rows => "'" + JSON.stringify(rows).replaceAll("'", "''") + "'::jsonb";
const sql = readFileSync(fileURLToPath(new URL('./play-review-enterprise.sql', import.meta.url)), 'utf8');
process.stdout.write([
  'begin isolation level serializable;',
  "set local lock_timeout='5s';",
  "set local statement_timeout='45s';",
  sql,
  'select pg_temp.prepare_play_enterprise(' + quote(binding.members) + ',' + quote(binding.trucks) + ',' + quote(verification) + ') as play_review_enterprise;',
  mode === '--apply' ? 'commit;' : 'rollback;',
  ''
].join('\n'));
