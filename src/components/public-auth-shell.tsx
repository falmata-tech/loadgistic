
import {Text,Localized} from '@/components/localization';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {ArrowLeft, KeyRound, MapPinned, ShieldCheck} from 'lucide-react';
import styles from './public-auth-shell.module.css';

type PublicAuthShellProps={
  variant:'login'|'signup';
  illustrated?:boolean;
  signInStep?:'email'|'code';
  taskKicker:ReactNode;
  title:ReactNode;
  description:ReactNode;
  contextKicker?:ReactNode;
  contextTitle?:ReactNode;
  contextDescription?:ReactNode;
  contextNoteTitle?:ReactNode;
  contextNote?:ReactNode;
  footerNote?:ReactNode;
  feedback?:ReactNode;
  children:ReactNode;
};

export function PublicAuthShell({
  variant,illustrated=false,signInStep,taskKicker,title,description,contextKicker,contextTitle,
  contextDescription,contextNoteTitle,contextNote,footerNote,feedback,children
}:PublicAuthShellProps){
  const signIn=variant==='login'&&Boolean(signInStep);
  const SignInIcon=signInStep==='code'?KeyRound:ShieldCheck;
  return <main className={`public-app-page auth-page-workspace${variant==='login'?' auth-login-workspace':''}`}>
    <div className="container auth-page-container">
      <section className={`auth-access-shell auth-shell ${variant}`} data-testid="auth-access-shell">
        <div className={`auth-task-panel${illustrated?` ${styles.signupTask}`:''}${signIn?` ${styles.signInTask}`:''}`}>
          <header className="auth-task-header">
            {signIn?<span className={styles.signInMark} aria-hidden="true"><SignInIcon size={24}/></span>:null}
            {taskKicker?<span>{typeof taskKicker==='string'?<Text message={taskKicker}/>: taskKicker}</span>:null}
            <h1>{typeof title==='string'?<Text message={title}/>: title}</h1>
            <p>{typeof description==='string'?<Text message={description}/>: description}</p>
          </header>
          {feedback}
          <div className="auth-task-content">{children}</div>
          <footer className="auth-task-footer">
            {footerNote?<p>{typeof footerNote==='string'?<Text message={footerNote}/>: footerNote}</p>:null}
            <Link className="auth-market-link" href="/"><ArrowLeft aria-hidden="true"/><Text message="Discover Transporters"/></Link>
          </footer>
        </div>
        {variant!=='login'?<Localized as="aside" copy={["aria-label"]} className={illustrated?styles.signupStory:'auth-context-panel'} aria-label="About Loadgistic">
          <div>
            {contextKicker?<span>{typeof contextKicker==='string'?<Text message={contextKicker}/>: contextKicker}</span>:null}
            <h2>{typeof contextTitle==='string'?<Text message={contextTitle}/>: contextTitle}</h2>
            <p>{typeof contextDescription==='string'?<Text message={contextDescription}/>: contextDescription}</p>
          </div>
          {illustrated?<div className={styles.illustration} aria-hidden="true"/>:null}
          {contextNoteTitle&&contextNote?<div className="auth-context-note">
            <MapPinned aria-hidden="true"/>
            <span><strong>{typeof contextNoteTitle==='string'?<Text message={contextNoteTitle}/>: contextNoteTitle}</strong><small>{typeof contextNote==='string'?<Text message={contextNote}/>: contextNote}</small></span>
          </div>:null}
        </Localized>:null}
      </section>
    </div>
  </main>;
}
