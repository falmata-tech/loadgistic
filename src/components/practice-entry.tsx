import Link from 'next/link';
import {ownPracticePreference} from '@/lib/practice-preference';
import {Text} from './localization';

type PracticeSource='dispatch'|'driver'|'fleet'|'tracking';

export function PracticeLink({source}:{source?:PracticeSource}={}){
 return <Link href={source?`/app/practice?from=${source}`:'/app/practice'} className="button secondary small" prefetch={false}><Text message="Practice workspace"/></Link>;
}

// An unavailable onboarding aid must not fail a real operational workspace.
export async function PracticeEntry({actorId,source}:{actorId:string;source:PracticeSource}){
 const hidden=await ownPracticePreference(actorId).catch(()=>true);
 return hidden?null:<PracticeLink source={source}/>;
}
