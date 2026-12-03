type Contact={phone?:unknown;whatsapp?:unknown};
export function directoryContactLinks(contact?:Contact|null):{phone:string|null;phoneHref:string|null;whatsapp:string|null;whatsappHref:string|null};
export function publishedProviderContacts(page:Record<string,unknown>|null,company:boolean,example:boolean):{phone:string|null;whatsapp:string|null};
