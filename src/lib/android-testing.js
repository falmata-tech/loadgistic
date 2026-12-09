export const androidTestingView='android-testing';
export const androidTestingPath=`/install?view=${androidTestingView}`;
export const androidTestingEmailPattern=String.raw`(?=.{1,64}@)([a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)*)(?:\+[a-zA-Z0-9._+\-]+)?@[gG][mM][aA][iI][lL]\.[cC][oO][mM]`;
const gmailAddress=new RegExp(`^${androidTestingEmailPattern}$`,'v');

export function androidTestingEmail(value){
 const email=typeof value==='string'?value.trim().toLowerCase():'';
 const match=gmailAddress.exec(email);
 if(!match)return null;
 return {email,mailbox:match[1].replaceAll('.','')+'@gmail.com'};
}
