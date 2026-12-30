// Older Android releases still request this endpoint. Never return a stale roster.
export const dynamic='force-dynamic';

export function GET(){
  return Response.json(
    {error:{code:'GONE',message:'Update Loadgistic to use the latest version of the app.'}},
    {status:410,headers:{'Cache-Control':'private, no-store'}}
  );
}
