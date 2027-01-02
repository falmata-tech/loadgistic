import {trackingSessionHttp} from '@/lib/tracking-sessions/http';

export const runtime='nodejs';
export const GET=(request:Request)=>trackingSessionHttp(request,'STOPS');
export const DELETE=(request:Request)=>trackingSessionHttp(request,'STOPS');
