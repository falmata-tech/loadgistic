export const metadata={"title":"Account applications","description":"Review transport account applications and their current status.","robots":{"index":false,"follow":false,"nosnippet":true,"noimageindex":true},"alternates":{"canonical":null},"openGraph":null,"twitter":null};

import { redirect } from 'next/navigation';

export default function LegacyApplicationsPage(){
  redirect('/admin/operations?view=WORKSPACES');
}
