# 涂鸦 — 个人摄影作品站（微服务三层架构）

纯静态个人摄影画册网站（零外部前端框架、零运行时第三方依赖），托管于 GitHub Pages。

- **线上地址**：https://yhun960206-yh.github.io/graffiti-photo/
- **仓库地址**：https://github.com/yhun960206-yH/graffiti-photo
- **当前收录**：**十七卷 · 215 张**（2024.02 – 2026.03，按时间倒序排列）

## 架构设计（微服务三层解耦）

从网站实际功能反推，将全站拆分为彼此解耦的三大层次与若干单职责微服务模块——新增或修改功能仅影响 1 个或极少数模块：

```text
data/                          # 【数据层】纯数据与只读数据服务（零 DOM / 零样式耦合）
├── media/                     #   图片服务：卷册编排 volumes.mjs、OKLab 光照 lighting.json、media.service.mjs
├── copy/                      #   文案服务：全站文案 site.mjs、各卷文案 volumes/*.md、copy.service.mjs
├── profile/                   #   个人介绍服务：profile.mjs、profile.service.mjs
├── contact/                   #   联系方式服务：contact.mjs、contact.service.mjs
└── index.mjs                  #   数据层统一网关

app/                           # 【应用层】业务逻辑、构建编排与运行时微内核
├── builder/                   #   构建期应用服务（编译静态页面、按页打包资源、完整性校验）
│   ├── build.mjs              #     构建编排器
│   └── services/              #     home/volume/profile/error/proof 装配 + CSS/JS 打包 + integrity 校验
├── pipeline/                  #   离线管线服务：light.py（光照）、fonts.py（字体子集）、publish.mjs（发布）
└── runtime/                   #   运行时应用微服务（零全局污染，按页按需装配）
    ├── kernel/                #     bus.js（故障隔离事件总线）、scheduler.js（统一 rAF 调度）、registry.js（熔断启动）
    ├── services/              #     navbar / directory / backdrop / media-loader / lightbox / contact
    └── entries/               #     home.entry.js / volume.entry.js / profile.entry.js

presentation/                  # 【外观层】设计 Token、组件样式与 GPU 合成动效
├── styles/                    #   原子样式模块（tokens / fonts / base / components/* / pages/*）
└── effects/                   #   视觉动效微服务（stack-motion / caption-reveal / cover-blur / ambient-light / text-fx / decor-engine / decor-motifs.registry）

assets/                        # 构建产物（每页仅 1 个压缩 CSS + 1 个压缩 JS，带 SHA-1 内容指纹）
tests/                         # 自动化测试与完整性校验套件（node --test tests/*.test.mjs）
```

## 核心性能与稳定性提升

- **单调度器零回流管线**：全站仅注册 1 个 passive scroll 监听、1 个 `ResizeObserver` 与 1 条 rAF 循环，严格分离 `layout:measure`（只读）与 `scroll:frame`（只写），彻底消除强制同步回流。
- **O(log N) 空间窗口 + 深埋卡片显存释放**：46 张长卷滚动时通过二分查找仅计算视口附近 3–4 张卡片，被压 2 层以上的卡片自动隐藏并释放 GPU 图层。
- **零全页重绘环境透光层**：交互期以固定视口大小的 `.ambient` 替代超长背景渐变，消除数万像素瓦片光栅化；长截图与打印模式自动切换为静态多段渐变。
- **按页摇树裁剪（Tree-Shaking）**：背景 SVG 插画按页面实际使用量单独注入（单卷仅下发 1–6 种矢量图，而非全站 27 种）；每页仅加载 1 个压缩 CSS + 1 个压缩 JS（Brotli 后约 4–11 KB）。
- **零等待交互体验**：`<script type="speculationrules">` + 悬停预取卷册页 + 灯箱相邻 ±1 张原图预解码 + 首页 `<head>` 同步防闪烁标记（零 CLS）。
- **单模块异常熔断 + 构建期完整性校验**：每个运行时服务均包裹在隔离错误边界内；构建期自动校验 215 张图片、光照数据、插画引用与 JS 语法，拦截断图与坏构建。

## 常见维护（单模块修改）

| 需求 | 只需修改的模块 |
|---|---|
| 修改某卷文案 / 标题 / 故事 | `data/copy/volumes/<slug>.md` |
| 修改个人介绍 / 器材 / 标签 | `data/profile/profile.mjs` |
| 公开或修改联系方式 / 版权 | `data/contact/contact.mjs`（将对应渠道 `visible` 改为 `true`） |
| 新增一卷照片 | 放入 `images/series/<slug>/` → 更新 `data/media/volumes.mjs` → 新增 `data/copy/volumes/<slug>.md` → `python app/pipeline/light.py <slug>` |
| 新增背景插画 | `presentation/effects/decor-motifs.registry.js` |
| 调整页面样式或动效 | `presentation/styles/...` 或 `presentation/effects/...` |

## 本地构建、测试与发布

```bash
# 构建静态站点与校对页 proof.html
node app/builder/build.mjs

# 运行自动化校验测试
node --test tests/*.test.mjs

# 本地预览（可追加 ?still 查看静止版）
python -m http.server 5191 --bind 127.0.0.1
```

发布方式：
- **电脑端**：双击 `publish.cmd`（或 `publish.cmd 说明`）。
- **手机 / 网页端**：直接在 GitHub 修改 `data/` 下任意文件并提交到 `main`，GitHub Actions 会自动运行测试、构建、增量收字并部署至 GitHub Pages。
