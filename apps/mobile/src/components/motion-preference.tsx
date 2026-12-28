import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {AccessibilityInfo} from 'react-native';

const ReducedMotion=createContext(true);

// Subscribe once for the entire app, before a sheet opens. Default to
// static content while reading the system preference or if the read fails.
export function MotionPreference({children}:{children:ReactNode}){
 const [reduceMotion,setReduceMotion]=useState(true);
 useEffect(()=>{
  let active=true;
  let changed=false;
  const listener=AccessibilityInfo.addEventListener('reduceMotionChanged',value=>{
   changed=true;
   if(active)setReduceMotion(value);
  });
  void AccessibilityInfo.isReduceMotionEnabled().then(value=>{
   if(active&&!changed)setReduceMotion(value);
  }).catch(()=>{});
  return ()=>{
   active=false;
   listener.remove();
  };
 },[]);
 return <ReducedMotion.Provider value={reduceMotion}>{children}</ReducedMotion.Provider>;
}

export function useReducedMotion(){
 return useContext(ReducedMotion);
}
