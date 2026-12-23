# Sealbox · 封信匣

一只封着火漆的信匣：把想说的话写成几封信，封进网页里，交给某个人一封一封拆开。

收礼的人打开链接，先看到一只封了火漆的信封；按下火漆，匣子里躺着几封贴着编号火漆的信。挑一封拆开，信纸上有字、有照片、有点歌条；读完了放回匣中。其中几封可以封上未来的日期，到日子才启封，让这份礼物一直延续到下一个纪念日。

这是一个**纯静态的开源模板**：不需要后端和数据库，fork 之后只改 `content/` 就能变成你自己的礼物盒。

## 特性

- **手机优先**：按「在微信里收到链接、在微信内置浏览器打开」来设计。信封单列排布、信纸整宽、底部通栏操作按钮；锁定提示是底部悬浮气泡，滚到第六封也看得见；适配刘海安全区、旧版 WebView 的视口高度回退与 `touch-action`。
- 桌面端是同一套物件的宽屏双栏版：左边标题与导语，右边一只封了火漆的大信封。
- 封面、匣中、信纸三层体验：按下火漆、挑信拆封、读信放回
- 内容与代码分离：文字、日期、照片都在 `content/gift.ts` 和 `content/photos/`
- 日期锁：`unlockAt` 让某封信到指定日期才拆得开，显示暗紫墨色封蜡、锁标记与倒计时
- 拆封进度：拆过的信和进度存在浏览器 `localStorage`，回访时可以「直接进匣」
- 信纸内容块：正文、引语、胶带照片、点歌条、落款，可自由组合
- 无障碍与降级：对话框焦点管理、Esc 关闭、Tab 焦点圈定，尊重 `prefers-reduced-motion`
- 字体本地打包、按需分片加载：思源宋体、霞鹜文楷、EB Garamond
- 微信分享：`index.html` 里带 `og:title`、`og:description` 与 `description`，链接发进聊天窗口时能带出标题和一句说明

## 快速开始

```bash
npm install
npm run dev
```

## 把它变成你的礼物盒

1. 改 `content/gift.ts`：`id`、称呼、封面文案、信件与启封日期。字段说明见 [content/README.md](content/README.md)。
2. 把照片放进 `content/photos/`，在 `content/gift.ts` 里 `import` 引用；也可以直接写外部图片地址。
3. 可选但建议：改 `index.html` 里的 `<title>`、`description`、`og:title`、`og:description`（发到微信聊天里时，链接卡片读的是这里）。页面运行时的标签页标题会自动跟随 `gift.cover`。
4. `npm run build`，把 `dist/` 部署出去，把链接发给那个人。

## 部署

- **Vercel / Netlify / Cloudflare Pages**：构建命令 `npm run build`，输出目录 `dist`。
- **GitHub Pages**：上传构建产物即可。`vite.config.ts` 已设置 `base: './'`，放在仓库子路径下也能正常加载资源和照片。

## 隐私与限制（请先读）

- 「到日子才能拆」是**界面层的约定**：数据就在前端，改系统时间或翻看源码可以绕过。它约束的是仪式感，不是安全。
- 拆封进度只保存在收礼人当前浏览器的 `localStorage` 里；换设备或清缓存后会回到未拆状态，但信仍可重读，照片和文字不受影响。
- 模板仓库只放示例内容；真实的情话和照片请放在你自己的仓库或私有部署里。
- 示例里的照片来自 Unsplash（Unsplash License），人物为模特，与文字故事无关。
- 往公开仓库放照片前，确认你有权发布它。

## 目录结构

```text
content/
├─ gift.ts              礼物盒的全部内容
├─ photos/              信件里的照片
└─ README.md            内容字段说明
src/
├─ components/
│  ├─ CoverStage.tsx    封面：封了火漆的大信封
│  ├─ BoxStage.tsx      匣中：信封墙、进度、收尾
│  ├─ Envelope.tsx      单只信封（未拆 / 已拆 / 未到日子）
│  ├─ LetterDialog.tsx  信纸弹窗与键盘、焦点管理
│  ├─ LetterBlocks.tsx  信纸内容块渲染
│  └─ WaxSeal.tsx       火漆印
├─ lib/
│  ├─ gift.ts           类型、启封日期与下一封选择逻辑
│  ├─ motion.ts         缓动常量
│  └─ storage.ts        localStorage 读写
├─ styles/
│  ├─ tokens.css        颜色、字体、圆角等设计令牌
│  ├─ base.css          重置、舞台背景、共享控件与火漆印
│  ├─ cover.css         封面
│  ├─ box.css           匣中与信封
│  └─ letter.css        信纸与内容块
├─ App.tsx
└─ main.tsx
public/favicon.svg
```

## 素材与许可

- 示例照片（Unsplash License，经裁切与调色）：
  - `content/photos/tea-flowers.jpg`：Vee O
  - `content/photos/sparkler-woman.jpg`：Morgan Sessions
  - `content/photos/sparkler-hands.jpg`：Kelley Bozarth
  - `content/photos/bowl-hand.jpg`：Dominik Martin
  - `content/photos/sunset-sea.jpg`：Kelly Sikkema
- 字体：Noto Serif SC、LXGW WenKai（霞鹜文楷）、EB Garamond，均为 SIL Open Font License 1.1
- 图标：Phosphor Icons（MIT）
- 本项目代码：[MIT](LICENSE)
