import {headers} from 'next/headers';
import {supportedLocale,translateMessage} from './core.js';
import {loadMessages} from './catalogs';
import {MARKETING_LOCALE_HEADER} from './marketing-routing.js';

export async function marketingMetadataCopy(title:string,description:string){
 const locale=supportedLocale((await headers()).get(MARKETING_LOCALE_HEADER));
 const messages=await loadMessages(locale);
 return {locale,title:translateMessage(messages,title),description:translateMessage(messages,description)};
}
