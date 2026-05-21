# 纪念日网站 Anniversary Site

一个基于 `React + TypeScript + Vite` 构建的纪念日展示网站。

用户在首页输入生日后，页面会跳转到结果页，自动计算并展示最近的五个纪念日，例如下一场生日、整岁生日、出生第 `10000` 天等。整个项目以 `warm / soft` 的视觉语言为基础，强调沉浸式展示、动效反馈和完整的交互体验，而不是简单的信息罗列。

## 项目亮点

- 双页面结构：首页负责输入生日，结果页负责纪念日舞台展示
- 自动计算最近五个纪念日，并按距离今天的远近排序
- 支持下一场生日、整岁节点、千日/万日等里程碑计算
- 使用全局点击特效 `ClickSpark`，任意页面点击都有反馈
- 使用 React Bits 风格组件营造动态氛围，包括流动背景与文字动效
- 页面切换带有过渡动画，输入到结果的体验更完整
- 针对移动端做了单独布局优化，不是简单缩放桌面版
- 已处理连续点击导致文字误选的问题，同时保留输入框正常编辑

## 页面结构

### 首页

- 手动输入生日，格式为 `YYYY-MM-DD`
- 支持回填上一次输入的生日
- 输入校验包括空值、非法日期、晚于今天的日期
- 点击“获取纪念日”后跳转到结果页

### 结果页

- 顶部展示当前生日信息
- 主舞台突出显示最近的一个纪念日
- 下方以时间流的方式展示最近五个纪念日
- 包含倒计时、日期、进度、备注等辅助信息

## 纪念日规则

项目当前会从以下类型中挑选最近的节点，并取最近五个展示：

- 下一场生日
- 特殊整岁生日，如 `18` 岁、`20` 岁、`21` 岁，以及后续整 `5` 岁节点
- 出生后若干“第 N 天”纪念日
- 重点天数节点，如 `1000`、`1314`、`5000`、`7777`、`8888`、`9999`、`10000`、`11111`、`12345` 等

核心计算逻辑位于 [anniversary.ts](file:///d:/test/trae-test/temp/anniversary-site/src/lib/anniversary.ts)。

## 技术栈

- `React 19`
- `TypeScript`
- `Vite`
- `React Router`
- `Framer Motion`
- `OGL`
- `Lucide React`

## 视觉与动效

项目当前使用了以下几个关键动效模块：

- `Aurora`：基于 `OGL` 的流动背景
- `GradientText`：渐变文字效果
- `DecryptedText`：解密式文字显现
- `ClickSpark`：全局点击火花特效
- `AnimatePresence + motion`：路由切换与区块入场动画

相关组件位于 [reactbits](file:///d:/test/trae-test/temp/anniversary-site/src/components/reactbits)。

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 启动开发环境

```bash
npm run dev
```

### 3. 构建生产版本

```bash
npm run build
```

### 4. 本地预览生产构建

```bash
npm run preview
```

## 可用脚本

- `npm run dev`：启动 Vite 开发服务器
- `npm run build`：执行 TypeScript 构建并打包
- `npm run preview`：预览生产构建结果
- `npm run lint`：运行 ESLint

## 目录结构

```text
anniversary-site/
├─ public/
├─ src/
│  ├─ assets/
│  ├─ components/
│  │  └─ reactbits/
│  │     ├─ Aurora.tsx
│  │     ├─ ClickSpark.tsx
│  │     ├─ DecryptedText.tsx
│  │     └─ GradientText.tsx
│  ├─ lib/
│  │  └─ anniversary.ts
│  ├─ pages/
│  │  ├─ HomePage.tsx
│  │  └─ ResultPage.tsx
│  ├─ App.tsx
│  ├─ App.css
│  ├─ index.css
│  └─ main.tsx
├─ package.json
└─ vite.config.ts
```

## 关键文件说明

- [App.tsx](file:///d:/test/trae-test/temp/anniversary-site/src/App.tsx)：应用入口，负责全局点击特效与路由转场
- [HomePage.tsx](file:///d:/test/trae-test/temp/anniversary-site/src/pages/HomePage.tsx)：首页输入与跳转逻辑
- [ResultPage.tsx](file:///d:/test/trae-test/temp/anniversary-site/src/pages/ResultPage.tsx)：结果页展示与时间流编排
- [anniversary.ts](file:///d:/test/trae-test/temp/anniversary-site/src/lib/anniversary.ts)：纪念日计算、日期解析和格式化
- [App.css](file:///d:/test/trae-test/temp/anniversary-site/src/App.css)：主要布局、组件、动效和响应式样式
- [index.css](file:///d:/test/trae-test/temp/anniversary-site/src/index.css)：全局样式与基础行为控制

## 输入规则

- 日期输入格式：`YYYY-MM-DD`
- 生日必须早于或等于今天
- 非法日期不会进入结果页
- 生日会保存在 `localStorage` 中，键名为 `warm-soft-anniversary-birthday`

## 当前交互优化

- 页面禁止大部分文本被选中，避免连续点击特效时误选文字
- 输入框仍允许正常选中、复制和编辑
- 已修复生日输入时背景特效闪烁的问题
- 已针对手机端做过结果页信息重排与首屏压缩

## 适合继续扩展的方向

- 结果页滚动联动高亮
- 更强的时间轴点亮动画
- 分享海报导出
- 背景音乐开关
- 更多个性化纪念日规则

## 许可证

当前项目未单独声明许可证，如需开源或商用，请按实际需求补充。
