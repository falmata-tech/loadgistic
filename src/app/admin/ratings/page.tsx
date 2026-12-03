export const metadata={"title":"Manage shipment reviews","description":"Review reported shipment feedback and moderation actions.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import { redirect } from 'next/navigation';

export default function LegacyRatingsPage(){
  redirect('/admin/reviews?tab=ratings');
}
