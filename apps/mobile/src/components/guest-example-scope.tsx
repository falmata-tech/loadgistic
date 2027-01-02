import {createContext,useContext,useEffect,useState,type PropsWithChildren} from 'react';
import {isExampleDispatchGroup,type ExampleDispatchGroup} from '../../../../src/lib/dispatch-examples.js';

// Keep the visitor's selected vehicle group across guest tabs only.
type Choice={group:ExampleDispatchGroup;chooseGroup:(group:ExampleDispatchGroup)=>void};
const GuestExampleContext=createContext<Choice|null>(null);

// Explicit preview routes may render without the marketplace tab provider.
export function useGuestDispatchGroup(enabled:boolean,initial?:string){
 const guest=useContext(GuestExampleContext);
 const linked=enabled&&isExampleDispatchGroup(initial)?initial:undefined;
 const shared=guest?.group,remember=guest?.chooseGroup;
 // Apply a new URL before the first read. A retained screen follows later
 // choices on other tabs, and never writes its previous selection back.
 const [choice,setChoice]=useState(()=>({linked,shared,value:linked??shared??''}));
 const next=choice.linked!==linked?{linked,shared,value:linked??shared??''}:
  choice.shared!==shared?{linked,shared,value:shared??''}:choice;
 if(next!==choice)setChoice(next);
 useEffect(()=>{if(linked!==undefined)remember?.(linked);},[linked,remember]);
 const chooseGroup=(value:ExampleDispatchGroup)=>{
  if(remember)remember(value);else setChoice({linked,shared,value});
 };
 return [enabled?next.value:'',chooseGroup] as const;
}

export function GuestExampleScope({children}:PropsWithChildren){
 const [group,chooseGroup]=useState<ExampleDispatchGroup>('');
 return <GuestExampleContext.Provider value={{group,chooseGroup}}>{children}</GuestExampleContext.Provider>;
}
