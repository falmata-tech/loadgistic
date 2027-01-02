type Permission={granted:boolean;canAskAgain?:boolean};

export class ForegroundPermissionRequired extends Error {
 constructor(canAskAgain=false) {
  super(canAskAgain?'Allow location access to update from this phone.':'Allow location for Loadgistic in your phone settings, then try again.');
 }
}
type PermissionCapture<T>={read:()=>Promise<Permission>;request:()=>Promise<Permission>;capture:()=>Promise<T>};
// Permission UI can temporarily background Android. Capture begins only after
// consent returns and the caller confirms its screen is still active.
export async function authorizedForegroundCapture<T>(port:PermissionCapture<T>,mayRequest:boolean,ready:()=>void|Promise<void> = ()=>{}){
 const existing=await port.read();
 const permission=existing.granted||!mayRequest?existing:await port.request();
 if(!permission.granted)throw new ForegroundPermissionRequired(permission.canAskAgain);
 await ready();
 return port.capture();
}
