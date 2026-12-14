import {businessActor,businessBody,businessFailure,businessJson,businessLimit,BusinessHttpError} from '@/lib/business-workspaces/http';
import {ownPracticePreference} from '@/lib/practice-preference';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function GET(request:Request) {
 try {
  const actorId=await businessActor(request);
  return businessJson({hidden:await ownPracticePreference(actorId)});
 } catch(error) { return businessFailure(error); }
}

export async function POST(request:Request) {
 try {
  const actorId=await businessActor(request);
  await businessLimit(actorId,'practice-visibility',20);
  const input=await businessBody(request);
  if(Object.keys(input).length!==1||typeof input.hidden!=='boolean')throw new BusinessHttpError(400,'INVALID_BUSINESS_INPUT');
  return businessJson({hidden:await ownPracticePreference(actorId,input.hidden)});
 } catch(error) { return businessFailure(error); }
}
