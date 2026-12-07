import {accountConnectionPageSchema,type AccountConnection} from '../../../../src/lib/account-connection-contract.ts';

export function parseConnectionsPage(value:unknown,requestedPage:number,pageSize:8|100){
 const result=accountConnectionPageSchema.safeParse(value);
 if(!result.success||result.data.pageSize!==pageSize||result.data.page!==Math.min(requestedPage,result.data.pageCount)){
  throw Error('Could not load connections. Try again.');
 }
 return result.data;
}

export async function loadAcceptedConnections(request:(path:string)=>Promise<unknown>,isCurrent:()=>boolean){
 const connections=new Map<string,AccountConnection>();
 let page=1;
 while(isCurrent()){
  const data=parseConnectionsPage(await request(`/api/account-connections?view=accepted&page=${page}`),page,100);
  for(const item of data.items)connections.set(item.id,item);
  if(data.page<page||data.page===data.pageCount)break;
  page++;
 }
 return [...connections.values()];
}
