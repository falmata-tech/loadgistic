import React from 'react';
import {offering} from './logistics-directory-links.ts';
import type {LogisticsOffering,LogisticsPlace} from './logistics-public-profile/contract.ts';

export type ChoiceProps={
  owner?:boolean;
  initial:LogisticsOffering;
  close:()=>void;
  apply:(next:LogisticsOffering)=>void;
};
const empty={placeRef:'',label:''};
const blank={from:empty,to:empty};

// An owner can serve many areas and routes. A search is for one city or one
// directed trip. Both clients stage all changes until the same explicit action.
export function useLogisticsChoices({owner=false,initial,apply}:ChoiceProps){
 const [draft,setDraft]:[LogisticsOffering,(value:LogisticsOffering)=>void]=React.useState(()=>owner?initial:offering({services:initial.services,vehicles:initial.vehicles}));
 const [route,setRoute]=React.useState(!owner&&!!initial.lanes.length);
 const [pending,setPending]:[typeof blank,(value:typeof blank|((current:typeof blank)=>typeof blank))=>void]=React.useState(()=>owner?blank:initial.lanes[0]??{from:initial.areas[0]??empty,to:empty});
 const [error,setError]=React.useState('');
 const [expanded,setExpanded]=React.useState(false);
 const started=!!(pending.from.label.trim()||pending.to.label.trim());
 const full=(route?draft.lanes:draft.areas).length>=8;

 function toggle(field:'services'|'vehicles',choice:string){
  const current=draft[field];
  setDraft({...draft,[field]:current.includes(choice)?current.filter(x=>x!==choice):[...current,choice]});
 }
 function choose(field:'from'|'to',place:LogisticsPlace){
  setError('');
  setPending(current=>({...current,[field]:{placeRef:place.placeRef,label:place.label}}));
 }
 function clearPlace(){setPending(blank);setError('');}
 function reset(){setDraft(offering());setRoute(false);setExpanded(false);clearPlace();}
 function add(){
  const {from,to}=pending;
  if(!started)return draft;
  if(!from.placeRef||route&&!to.placeRef){
   setError('Choose a suggested city for each place.');return;
  }
  if(route&&from.placeRef===to.placeRef){setError('Choose two different cities.');return;}
  const duplicate=route
   ?draft.lanes.some(lane=>lane.from.placeRef===from.placeRef&&lane.to.placeRef===to.placeRef)
   :draft.areas.some(area=>area.placeRef===from.placeRef);
  if(duplicate){setError('Already added.');return;}
  if(full){setError('Remove an entry to add another.');return;}
  const next=route?{...draft,lanes:[...draft.lanes,pending]}:{...draft,areas:[...draft.areas,from]};
  clearPlace();setDraft(next);return next;
 }
 function switchMode(next:boolean){
  if(next===route||owner&&!add())return;
  clearPlace();setRoute(next);
 }
 function remove(field:'areas'|'lanes',index:number){
  setDraft({...draft,[field]:draft[field].filter((_,i)=>i!==index)});setError('');
 }
 function finish(){
  const next=add();
  if(next)apply(next);
 }
 return {draft,toggle,expanded,setExpanded,pending,started,full,route,switchMode,choose,clearPlace,reset,remove,add,finish,error};
}
