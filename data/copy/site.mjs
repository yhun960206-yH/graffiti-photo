/**
 * 数据层 · 全站公共文案 (Site Copy Data)
 * 职责：集中管理导航、首页、关于、结尾、灯箱与 404 的所有文案，改文案只改这里。
 */

export const SITE_COPY = {
  lang: 'zh-CN',
  edition: '第一号',
  nav: {
    skipToDirectory: '跳到目录',
    skipToPlates: '跳到作品',
    works: '作品',
    about: '关于',
    profile: '名片',
    backTop: '回到顶部 ↑',
    backHome: '← 返回首页',
    browseAll: '翻看全部作品 →',
    allWorksDirectory: '全部作品目录',
  },
  home: {
    heroAriaLabel: '封面与目录',
    directoryTitle: '目录',
    directoryAriaLabel: '作品目录',
    openVolumeCta: '翻开这一卷',
    aboutHeading: '关于',
    closingAriaLabel: '结尾',
    closingNote: '谢谢你看到这里。',
    metaDescription: '涂鸦的个人摄影作品。为了记住，按下快门——人像为主，也拍人文风景与扫街。',
  },
  volume: {
    zoomAriaLabel: '放大',
    prevLabel: '上一卷',
    nextLabel: '下一卷',
    endTagSuffix: '终',
    endCaptionPrefix: '卷尾 · ',
    otherWorksAriaLabel: '其他作品',
    lightboxAriaLabel: '大图',
    lightboxPrev: '上一张',
    lightboxNext: '下一张',
    lightboxClose: '关闭',
  },
  profile: {
    pageTitleSuffix: '个人信息',
    eyebrow: 'PROFILE',
    contactEyebrow: 'CONTACT',
    contactHeading: '联系方式',
    metaDescription: '涂鸦 · 喜欢二次元、人像以及风景。个人摄影作品站名片页。',
    ogDescription: '涂鸦 · 喜欢二次元、人像以及风景。',
  },
  notFound: {
    title: '这一页不见了',
    code: '404',
    heading: '这一页，我也忘记放在哪里了。',
    cta: '回到首页 →',
  },
};
