/**
 * 数据层 · 个人介绍数据 (Personal Profile Data)
 * 职责：摄影师身份、印章落款、简介、拍摄故事、偏好标签与器材信息。
 * 修改个人信息只需改动本文件，不影响其他任何模块。
 */

export const PROFILE_DATA = {
  brand: '涂鸦',
  author: '涂鸦',
  siteUrl: 'https://yhun960206-yh.github.io/graffiti-photo/',
  ogImage: 'images/series/summer/01.jpg',
  seal: ['涂', '鸦'],
  sealAriaLabel: '涂鸦 · 个人信息',
  sealTitle: '查看个人信息',
  roleLabel: '摄影师 · 落款',
  motto: '为了记住，按下快门。',
  bio: '喜欢二次元、人像以及风景',
  summary: '个人摄影，人像为主，也拍人文风景与扫街',
  experienceLine: '拍摄三年 · 人像为主，也拍人文风景与扫街',
  about: {
    lede: '我的记性不太好。三年前拿起相机，只是想把自己的回忆留下来。',
    paragraphs: [
      '后来因为拍照，认识了很多人。原本只是为了记住，慢慢地，却真的喜欢上了摄影。',
      '所以这里拍得最多的是人，也有一些街道和风景——那些我怕自己会忘记的地方和时刻。',
    ],
  },
  tags: [
    { no: '01', label: '二次元' },
    { no: '02', label: '人像' },
    { no: '03', label: '风景' },
  ],
  gear: [
    { name: 'Nikon Z 8', nowrap: false },
    { name: 'Canon EOS R5 Mark II', nowrap: true },
  ],
  decor: ['mote', 'blossom', 'bokeh'],
  themeColor: '#121215',
  homeThemeColor: '#17171a',
};
