import {trackingSessionHttp} from '@/lib/tracking-sessions/http';
export const runtime='nodejs';
export const GET=(request:Request)=>trackingSessionHttp(request,'ACTIVITY');
export const POST=(request:Request)=>trackingSessionHttp(request,'ACTIVITY');
