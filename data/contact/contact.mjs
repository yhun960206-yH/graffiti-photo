/**
 * 数据层 · 联系方式数据 (Contact Data)
 * 职责：独立管理对外联系方式、约拍/交流状态与版权声明。
 *
 * 使用方法：
 *   想公开某个渠道时，只需将对应项的 visible 改为 true 并填好 value / href，
 *   运行构建后首页结尾与个人信息页会自动渲染并支持一键复制或直达链接，无需改动任何页面代码。
 */

export const CONTACT_DATA = {
  status: '暂不公开私人联系方式，欢迎常来翻看新作。',
  copyrightOwner: '涂鸦',
  licenseNote: '图片未经许可请勿转载',
  channels: [
    {
      id: 'email',
      label: '邮箱',
      value: '',
      href: '',
      copyable: true,
      visible: false,
    },
    {
      id: 'wechat',
      label: '微信',
      value: '',
      href: '',
      copyable: true,
      visible: false,
    },
    {
      id: 'xiaohongshu',
      label: '小红书',
      value: '',
      href: '',
      copyable: false,
      visible: false,
    },
    {
      id: 'weibo',
      label: '微博',
      value: '',
      href: '',
      copyable: false,
      visible: false,
    },
    {
      id: 'bilibili',
      label: 'Bilibili',
      value: '',
      href: '',
      copyable: false,
      visible: false,
    },
    {
      id: 'github',
      label: 'GitHub',
      value: 'yhun960206-yH',
      href: 'https://github.com/yhun960206-yH/graffiti-photo',
      copyable: false,
      visible: false,
    },
  ],
};
