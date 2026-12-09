/**
 * 数据层网关 (Data Layer Gateway)
 * 统一聚合四大独立数据微服务：图片 (media)、文案 (copy)、个人介绍 (profile)、联系方式 (contact)
 * 供应用层只读消费，严格实现数据层与应用层解耦。
 */
import * as media from './media/media.service.mjs';
import * as copy from './copy/copy.service.mjs';
import * as profile from './profile/profile.service.mjs';
import * as contact from './contact/contact.service.mjs';

export { media, copy, profile, contact };

export function loadSiteDataset() {
  const volumes = media.listVolumes();
  const copyReport = copy.applyVolumeCopy(volumes);
  const stats = media.getCatalogStats(volumes);

  return {
    volumes,
    upcoming: media.getUpcoming(),
    heroCover: media.getHeroCover(),
    stats,
    copyReport,
    siteCopy: copy.getSiteCopy(),
    profile: profile.getProfile(),
    gearText: profile.getGearText(),
    personSchema: profile.getPersonSchema(),
    contact: contact.getContactConfig(),
    visibleContacts: contact.getVisibleChannels(),
  };
}
