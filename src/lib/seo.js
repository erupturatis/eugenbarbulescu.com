import { SITE } from '../data/site.js';

// Keep one identity across separate documents and Home/About client navigation.
export function author(site) {
  return { '@type': 'Person', '@id': new URL('/#person', site).href, name: SITE.fullName, url: new URL('/', site).href };
}

export function workTrail(site, name, url) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Work', item: new URL('/work/', site).href },
      { '@type': 'ListItem', position: 2, name, item: url },
    ],
  };
}

// A literal closing script tag inside an article title must remain data.
export const scriptJSON = value => JSON.stringify(value).replaceAll('<', '\\u003c');
