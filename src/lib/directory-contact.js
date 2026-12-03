// Only published callback numbers belong in a public contact action.
function phoneNumber(value){
 if(typeof value!=='string')return null;
 const text=value.trim(),digits=text.replace(/\D/g,'');
 return /^\+?[\d ().-]+$/.test(text)&&digits.length>=7&&digits.length<=15?{text,digits,dial:(text.startsWith('+')?'+':'')+digits}:null;
}
export function directoryContactLinks(contact){
 const phone=phoneNumber(contact?.phone),whatsapp=phoneNumber(contact?.whatsapp);
 const international=whatsapp?.digits.replace(/^00/,'');
 const chat=international&&/^[1-9]\d{6,14}$/.test(international)?international:null;
 return {phone:phone?.text??null,phoneHref:phone?'tel:'+phone.dial:null,
  whatsapp:chat?whatsapp.text:null,whatsappHref:chat?'https://wa.me/'+chat:null};
}

export function publishedProviderContacts(page,company,example){
 if(example||!page)return {phone:null,whatsapp:null};
 const links=directoryContactLinks({phone:page.show_contact_phone===true?page.contact_phone:null,
  whatsapp:company&&page.show_contact_whatsapp===true?page.contact_whatsapp:null});
 return {phone:links.phone,whatsapp:links.whatsapp};
}
