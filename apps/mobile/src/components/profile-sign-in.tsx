import {createContext,useCallback,useContext,type Dispatch,type PropsWithChildren,type SetStateAction} from 'react';
import {useFocusEffect} from 'expo-router';

const ProfileSignInContext=createContext<Dispatch<SetStateAction<symbol|null>>|null>(null);
export const ProfileSignInProvider=ProfileSignInContext.Provider;

// Only the focused profile knows whether it needs a contextual sign-in.
// An example or a failed read still uses the normal guest navigation.
export function ProfileSignIn({children}:PropsWithChildren){
 const setOwner=useContext(ProfileSignInContext);
 useFocusEffect(useCallback(()=>{
  if(!setOwner)return;
  const owner=Symbol();
  setOwner(owner);
  return ()=>setOwner(current=>current===owner?null:current);
 },[setOwner]));
 return <>{children}</>;
}
