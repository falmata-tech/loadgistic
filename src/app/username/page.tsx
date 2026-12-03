import {redirect} from 'next/navigation';
import {PublicHeader} from '@/components/public-header';
import {PublicAuthShell} from '@/components/public-auth-shell';
import {ChooseUsername} from '@/components/choose-username';
import {createSupabaseServerClient} from '@/lib/supabase/server';
import {getManagedCurrentUser} from '@/lib/identity/supabase';
import {usernameDestination} from '@/lib/account-username.js';

export const metadata={title:'Choose your username | Loadgistic',robots:{index:false,follow:false}};
export default async function UsernamePage({searchParams}:{searchParams:Promise<{next?:string}>}){
 const client=await createSupabaseServerClient(),{data,error}=await client.auth.getUser();
 if(error||!data.user?.email_confirmed_at)redirect('/login');
 const user=await getManagedCurrentUser(client,data.user);
 if(!user)redirect('/login');
 const next=usernameDestination((await searchParams).next);
 if(user.username_chosen)redirect(next);
 return <><PublicHeader/><PublicAuthShell variant="login" taskKicker="Your account" title="Choose your username" description="Your @username identifies you on Loadgistic. Your workspace has its own visibility settings.">
  <ChooseUsername next={next}/>
 </PublicAuthShell></>;
}
