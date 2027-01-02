import {cookies,headers} from 'next/headers';
import {LanguageProvider} from '@/components/localization';
import {LOCALE_COOKIE,supportedLocale} from '@/lib/i18n/core.js';
import {MARKETING_LOCALE_HEADER} from '@/lib/i18n/marketing-routing.js';
import {loadMessages,type Locale} from '@/lib/i18n/catalogs';
import type { Metadata } from 'next';
import './globals.css';
import {PLATFORM_DESCRIPTION,PUBLIC_SITE_ORIGIN,searchRobots} from '@/lib/seo.js';
import {NavigationFeedback} from '@/components/navigation-link';
import {NativeFormFeedback} from '@/components/native-form-feedback';
import {SiteCopyright} from '@/components/site-copyright';

export const runtime = 'nodejs';

export const metadata: Metadata = {
  metadataBase:new URL(PUBLIC_SITE_ORIGIN),
  robots:searchRobots(),
  title: { default: 'Loadgistic', template: '%s | Loadgistic' },
  description: PLATFORM_DESCRIPTION,
  manifest: '/manifest.webmanifest',
  applicationName: 'Loadgistic',
  icons: {
    icon: [{ url: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }, { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
    shortcut: [{ url: '/favicon-32.png', sizes: '32x32', type: 'image/png' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }]
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Loadgistic'
  },
  formatDetection: { telephone: true }
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: '#0b1d3a'
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [requestHeaders,store]=await Promise.all([headers(),cookies()]);
  const embedded=requestHeaders.get('x-loadgistic-frame-layout')==='tracking';
  const locale=supportedLocale(requestHeaders.get(MARKETING_LOCALE_HEADER)??store.get(LOCALE_COOKIE)?.value) as Locale;
  const messages=await loadMessages(locale);
  return (
    <html lang={locale}>
      <body>
        <LanguageProvider locale={locale} messages={messages}>
          {embedded?children:<>
          <NavigationFeedback>{children}</NavigationFeedback>
          <SiteCopyright/>
          <NativeFormFeedback/>
          </>}
        </LanguageProvider>
        {!embedded&&<script src="/register-sw.js" defer />}
      </body>
    </html>
  );
}
