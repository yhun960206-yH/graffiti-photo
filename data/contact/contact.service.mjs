/**
 * 数据层微服务 · 联系方式服务 (Contact Data Service)
 */
import { CONTACT_DATA } from './contact.mjs';

export function getContactConfig() {
  return {
    ...CONTACT_DATA,
    channels: CONTACT_DATA.channels.map(c => ({ ...c })),
  };
}

export function getVisibleChannels() {
  return CONTACT_DATA.channels
    .filter(c => c.visible && (c.value || c.href))
    .map(c => ({ ...c }));
}

export function getCopyrightText(year = new Date().getFullYear()) {
  return `© ${year} ${CONTACT_DATA.copyrightOwner}　${CONTACT_DATA.licenseNote}`;
}
