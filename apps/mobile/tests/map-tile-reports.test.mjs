import test from 'node:test';
import assert from 'node:assert/strict';
import {tileReports} from '../src/map/tile-reports.ts';

test('OSM connectivity is reported only on mounted screens without hiding unrelated failures',()=>{
  const events=tileReports();
  const message='[Style]: Failed to load tile 6/39/30=>6 for source osm: Unable to resolve host "tile.openstreetmap.org"';
  const error={level:'error',message};
  assert.equal(events.handle(error),false);
  let first=0,second=0;
  const stop=events.listen(()=>first++);
  assert.equal(events.handle({...error,level:'warn'}),false);
  assert.equal(events.handle({...error,message:message.replace('osm:', 'routes:')}),false);
  assert.equal(events.handle({...error,message:message.replace('Unable to resolve host','HTTP 403')}),false);
  assert.equal(events.handle({...error,message:'Style invalid'}),false);
  assert.equal(events.handle(error),true);
  stop();
  const end=events.listen(()=>second++);
  assert.equal(events.handle({...error,message:message.replace('Unable to resolve host','Failed to connect')}),true);
  assert.deepEqual([first,second],[1,1]);
  end();
  assert.equal(events.handle(error),false);
});
