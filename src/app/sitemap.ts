import {publicSitemap} from '@/lib/seo.js';

// Keep the index limited to public marketing pages and demo entry points.
// No profile URLs, even for examples, belong in a search engine feed.
export default function sitemap():Array<{url:string}>{
 return publicSitemap();
}
