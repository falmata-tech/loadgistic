export const LOCALE_COOKIE='loadgistic_language';
/** @type {ReadonlyArray<{code:'en'|'am'|'om'|'so',name:string}>} */
export const LANGUAGES=Object.freeze([
  {code:'en',name:'English'}, {code:'am',name:'አማርኛ'},
  {code:'om',name:'Afaan Oromo'}, {code:'so',name:'Soomaali'}
]);
/** @param {unknown} value */
export function supportedLocale(value){return LANGUAGES.find(language=>language.code===value)?.code??'en';}
/** Only call at an explicit application-owned copy boundary, never on record data. */
export function translateMessage(messages,message,values={}){
  const key=message.trim();
  const value=Object.hasOwn(messages,key)&&typeof messages[key]==='string'&&messages[key].trim()?messages[key]:key;
  const translated=message.slice(0,message.length-message.trimStart().length)+value+message.slice(message.trimEnd().length);
  return translated.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g,(token,key)=>Object.hasOwn(values,key)?String(values[key]):token);
}
/** Only for app feedback, never names, descriptions or other record content. */
const feedbackPatterns=Object.freeze([
  {expression:/^Too many code requests\. Try again in about ([1-9]\d{0,5}) minutes?\.$/,message:'Too many code requests. Try again in about {minutes} minutes.',parameter:'minutes'},
  {expression:/^Please wait ([1-9]\d{0,5}) seconds before trying again\.$/,message:'Please wait {seconds} seconds before trying again.',parameter:'seconds'},
  {expression:/^Too many attempts\. Try again in ([1-9]\d{0,5}) seconds\.$/,message:'Too many attempts. Try again in {seconds} seconds.',parameter:'seconds'},
]);
export const FEEDBACK_TEMPLATE_MESSAGES=Object.freeze(feedbackPatterns.map(pattern=>pattern.message));
export function translateFeedback(messages,locale,message,fallback){
  // Network and browser exceptions are implementation details in every locale.
  if(/^(?:REQUEST_TIMEOUT|CONNECTION_FAILED|INVALID_RESPONSE|signal timed out|The operation timed out\.?|Failed to fetch|Load failed|Network request failed)$/i.test(message.trim()))
    return translateMessage(messages,fallback);
  const known=locale==='en'||(Object.hasOwn(messages,message.trim())&&typeof messages[message.trim()]==='string'&&messages[message.trim()].trim());
  if(!known)for(const pattern of feedbackPatterns){
    const match=pattern.expression.exec(message.trim());
    if(match&&Object.hasOwn(messages,pattern.message)&&typeof messages[pattern.message]==='string'&&messages[pattern.message].trim()){
      return translateMessage(messages,pattern.message,{[pattern.parameter]:match[1]});
    }
  }
  return translateMessage(messages,known?message:fallback);
}
