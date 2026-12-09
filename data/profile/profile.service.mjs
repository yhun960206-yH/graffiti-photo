/**
 * 数据层微服务 · 个人介绍服务 (Profile Data Service)
 */
import { PROFILE_DATA } from './profile.mjs';

export function getProfile() {
  return {
    ...PROFILE_DATA,
    seal: [...PROFILE_DATA.seal],
    tags: PROFILE_DATA.tags.map(t => ({ ...t })),
    gear: PROFILE_DATA.gear.map(g => ({ ...g })),
    about: {
      ...PROFILE_DATA.about,
      paragraphs: [...PROFILE_DATA.about.paragraphs],
    },
    decor: [...PROFILE_DATA.decor],
  };
}

export function getGearText() {
  return PROFILE_DATA.gear.map(g => g.name).join(' · ');
}

export function getProfileFacts(totalText) {
  return [
    { term: '署名', value: PROFILE_DATA.author },
    { term: '初衷', value: PROFILE_DATA.motto },
    { term: '收录', value: totalText, isTotal: true },
    { term: '器材', gear: PROFILE_DATA.gear },
  ];
}

export function getPersonSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: PROFILE_DATA.author,
      description: PROFILE_DATA.summary,
    },
  };
}
