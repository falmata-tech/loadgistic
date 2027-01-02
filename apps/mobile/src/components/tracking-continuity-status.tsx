import {useRef,useState} from 'react';
import {z} from 'zod';
import { activeGpsReporting, sessionContinuityCase } from '../../../../src/lib/tracking-sessions/continuity-view';
import {gpsAlertLabel} from '../../../../src/lib/telematics-copy.js';
import type { TrackingSessionView } from '../../../../src/lib/tracking-sessions/contracts';
import { useAccountQuery } from '../hooks/account-query';
import { useForegroundRefresh } from '../hooks/foreground-refresh';
import { formatDeviceDate } from '../localization/device-date';
import { useLanguage } from '../localization/provider';
import { useAccount } from '../session/provider';
import { AppLink } from './app-link';
import { Button, Card, Copy, ErrorText, Title } from './ui';

const reviewReceipt=z.object({
  ok:z.literal(true),data:z.object({caseId:z.string().uuid(),reportedAt:z.string().datetime({offset:true})}).strict(),
}).strict();

export function TrackingContinuityStatus({ session,compact=false }: { session: TrackingSessionView;compact?:boolean }) {
  const { t, locale } = useLanguage();
  const {request}=useAccount();
  const sessionId = session.id,path=`/api/tracking/sessions/${sessionId}/continuity`;
  const result = useAccountQuery<{ ok: boolean; data: unknown }>(path+'?v=2');
  const lock=useRef(false),[busy,setBusy]=useState(false),[failed,setFailed]=useState('');
  useForegroundRefresh(result.refresh, !busy, 60_000);
  const parsed = sessionContinuityCase.safeParse(result.data?.data);
  const review = !result.error && result.data?.ok && parsed.success ? parsed.data : null;
  const terms=session.continuityTerms;
  const phone=(terms?.accepted?.reportingSource??terms?.reportingSource)==='PHONE';
  const recorded=review?.reviewPolicy==='PARTNER_REPORT'&&!review.reportedAt&&review.reviewState==='NEEDS_REVIEW';
  async function report(){
    if(!recorded||!review?.canReport||lock.current||result.refreshing||failed===review.id)return;
    lock.current=true;setBusy(true);
    try{
      const reply=reviewReceipt.parse(await request(path,{caseId:review.id}));
      if(reply.data.caseId!==review.id)throw Error();
      result.replaceConfirmed({ok:true,data:{...review,reportedAt:reply.data.reportedAt,canReport:false}});
    }catch{
      // Resolve a conflict or lost receipt by reading the latest case, never
      // replaying an escalation or enabling it for a different shipment.
      setFailed(review.id);
    }finally{lock.current=false;setBusy(false);}
  }
  if (!review || review.reviewState === 'DISMISSED' || review.reviewState === 'RESTORED') {
    const reporting = activeGpsReporting(session);
    if (!reporting) return null;
    const content=<>
      {!compact&&<Title message={phone?'Phone reporting':'GPS reporting'}/>}
      {reporting.lastReport
        ? <Copy>{compact?t(phone?'Phone reporting':'GPS reporting')+' · ':''}{t('Last report')} · {formatDeviceDate(reporting.lastReport, locale)}</Copy>
        : <Copy message={phone?terms?.phoneReportingActive===false?'Phone reporting paused':'No phone report is available yet.':'No GPS report is available yet.'}/>}
      {!!result.error&&<><ErrorText message="Could not load shipment updates. Please try again."/><Button secondary compact message="Try again" busy={result.loading||result.refreshing} onPress={()=>void result.reload()}/></>}
      {!compact&&<AppLink href={{ pathname: '/support', params: { category: 'LOAD_TRACKING', trackingSession: sessionId } }} message="Contact Support" />}
    </>;
    return compact?content:<Card>{content}</Card>;
  }

  const alarm = gpsAlertLabel(review.deviceAlert);
  const hold = review.reviewState==='ON_HOLD';
  const phoneGap = (review.reportingSource??(phone?'PHONE':'GPS'))==='PHONE';
  // A device event has its own timestamp. A later fix does not prove the
  // reason for the alert or establish that the underlying issue was fixed.
  return <Card>
    {alarm?<Title>{t(alarm)}</Title>:
      <Title message={recorded?'Interruption recorded':hold?'New work for this vehicle is on hold':'Tracking interruption under review'}/>}
    {!!alarm&&!recorded&&<Copy message={hold?'New work for this vehicle is on hold':'Device alert under review'}/>}
    <Copy>{t(alarm?'Reported':'Reporting deadline')} · {formatDeviceDate(alarm?review.openedAt:review.deadlineAt, locale)}</Copy>
    {!!review.recoveredAt&&<Copy>{t(alarm?'GPS update received':phoneGap?'Phone reporting resumed':'GPS reporting resumed')} · {formatDeviceDate(review.recoveredAt, locale)}</Copy>}
    {recorded?<>{!review.canReport&&<Copy message="The shipment owner can request a review."/>}
      {failed===review.id?<><ErrorText message="Could not load shipment updates. Please try again."/>
        <Button secondary compact message="Refresh" disabled={result.refreshing} onPress={()=>{setFailed('');void result.reload();}}/>
      </>:review.canReport?<Button secondary compact message="Request review" busy={busy} disabled={result.refreshing} onPress={()=>void report()}/>:null}
    </>:<>
      <Copy>{t('Support case reference')} · {review.id}</Copy>
      <AppLink href={{ pathname: '/support', params: { category: 'LOAD_TRACKING', trackingSession: sessionId, trackingCase: review.id } }}
        message="Contact Support" />
    </>}
  </Card>;
}
