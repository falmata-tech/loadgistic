export const metadata={"title":"Manage document reviews","description":"Review submitted account, driver and vehicle documents.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import { redirect } from 'next/navigation';

export default function LegacyVerificationsPage(){
  redirect('/admin/reviews?tab=documents');
}
