import { contentSecurityPolicy } from './src/lib/security-headers.js';
import {seoResponseHeaders} from './src/lib/seo.js';
import {marketingLocaleRewrites} from './src/lib/i18n/marketing-routing.js';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep metadata in the initial head so rapid navigation cannot strand old tags in the body.
  htmlLimitedBots: /.*/,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  turbopack: { root: process.cwd() },
  output: 'standalone',
  poweredByHeader: false,
  devIndicators: false,
  async redirects() {
    return [
      {source:'/app/loads/:path*',destination:'/',permanent:false},
      {source:'/app/shipments/:path*',destination:'/app/provider-shipments',permanent:false},
      {source:'/app/providers',destination:'/?view=directory',permanent:false},
      {source:'/app/providers/:handle',destination:'/@:handle',permanent:false},
      {source:'/companies',destination:'/?view=directory',permanent:false},
      {source:'/companies/:handle',destination:'/@:handle',permanent:false},
      {source:'/providers/:handle',destination:'/@:handle',permanent:false}
    ];
  },
  async rewrites() {
    return [
      {source:'/@:handle',destination:'/providers/:handle'},
      ...marketingLocaleRewrites(),
      // These aliases stay outside Android App Links. Redirects would reopen
      // Loadgistic behind the consent or location modal that opened the page.
      {source:'/legal/privacy',destination:'/privacy?via=mobile-policy'},
      {source:'/legal/delete-account',destination:'/delete-account'}
    ];
  },
  async headers() {
    return [
      ...seoResponseHeaders(process.env),
      {
        source: '/manifest.webmanifest',
        headers: [{key:'Content-Type',value:'application/manifest+json; charset=utf-8'}]
      },
      {
        source:'/.well-known/assetlinks.json',
        headers:[
          {key:'Content-Type',value:'application/json; charset=utf-8'},
          {key:'Cache-Control',value:'public, max-age=3600'},
          {key:'X-Robots-Tag',value:'noindex'}
        ]
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" }
        ]
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=(self)' },
          {
            key: 'Content-Security-Policy',
            value: contentSecurityPolicy(process.env)
          }
        ]
      },
      ...['/@:handle','/providers/:handle'].map(source=>({
        source,
        headers:[{key:'Content-Security-Policy',value:contentSecurityPolicy(process.env,{providerCover:true})}]
      }))
    ];
  }
};
export default nextConfig;
