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
const quote = rows => "'" + JSON.stringify(rows).replaceAll("'", "''") + "'::jsonb";
const sql = readFileSync(fileURLToPath(new URL('./play-review-enterprise.sql', import.meta.url)), 'utf8');
process.stdout.write([
  'begin isolation level serializable;',
  "set local lock_timeout='5s';",
  "set local statement_timeout='45s';",
  sql,
  'select pg_temp.prepare_play_enterprise(' + quote(binding.members) + ',' + quote(binding.trucks) + ') as play_review_enterprise;',
  mode === '--apply' ? 'commit;' : 'rollback;',
  ''
].join('\n'));
