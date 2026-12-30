# 心链 (Heart Link)

[![Electron](https://img.shields.io/badge/Electron-36.9.5-blue.svg)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18.2.0-61dafb.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.2.2-blue.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0.0-646cff.svg)](https://vitejs.dev/)
[![Version](https://img.shields.io/badge/version-1.5.0-blue.svg)](#)

**心链 (Heart Link)** 是一款《星塔旅人》聊天系统主题二创工具，仅用于同人创作与兴趣交流。它还原了《星塔旅人》的聊天交互界面，旨在为创作者提供直观、高效的剧情编写体验。

---

## ✨ 核心特性

- 📱 **沉浸式 UI 设计**：深度还原《星塔旅人》游戏界面。
- 🎭 **多维度剧情编辑**：
  - **对话管理**：支持多角色同时编辑，轻松切换发件人。
  - **消息类型**：支持普通对话、系统旁白、选项分支（多分支切换）、延迟显示、图片插入。
- ▶️ **自动播放与选项**：支持 0.5×～2× 倍速、暂停/继续/重播；选项可编辑、可调整顺序，并可设置自动选择及延迟；预览进度条可点击跳转，选项也能直接点按。
- 💌 **邀约工作台**：用游戏地点与角色立绘制作邀请卡，支持四种主题、接受/婉拒回执，并可把邀约与回应写入角色对话。
- 🧑‍🎨 **自定义角色**：只保留新建表单，从 147 个游戏头像中搜索选择或上传裁切头像，设置身份、简介与主题色；保存后自动清空，方便连续创建。
- 👥 **消息组创建**：创建消息组时同样使用 147 个游戏头像库（可搜索/上传），并可直接勾选初始成员。
- 🖼️ **图片发送**：支持选择本地图片、粘贴、拖拽到聊天区和图片链接；大图自动压缩，失效链接显示文字占位。
- 🤖 **AI 与角色卡**：顶部标题栏常驻「API 设置」「角色卡」入口，邀约侧栏也有快捷按钮；接入 OpenAI 兼容 API，可编辑多张用于提示词的角色卡并用分享码导入/导出；邀约中支持 AI 写邀约、AI 写接受/婉拒回复，以及接受或婉拒时自动生成角色回复并写入对话。
- 🎭 **角色资产库**：保留 48 个预设角色头像与 92 个企鹅表情，并新增 36 个游戏对话表情。
- 🖼️ **游戏背景库**：新增 9 个约会地点场景背景（2540×1800）和 20 张地标图；「设置 → 外观」中可缩略图选择，也可继续手动填写背景路径。
- 📢 **公告同步**：公告集中在 `src/announcements.ts`，桌面端与移动端共用；包含「欢迎使用」「近期更新」「联系我们」三条只读公告。
- 📱 **移动端界面**：手机竖屏使用底部导航，会话与聊天、邀约列表与编辑页按需切换；弹窗、角色卡、设置背景库与导出中心均适配触屏，支持刘海和底部安全区。
- 💾 **工程化管理**：
  - 导出/导入自定义 `.ssp` (Heart Link Project) 格式工程文件。
  - 自动处理中文字符路径，确保打包后资源（头像、背景、字体）完美加载。
- 📦 **项目导出**：支持导出 `.ssp` 完整工程、可离线播放的 HTML 网页、Markdown 剧本文本；桌面端使用原生保存对话框。
- 🖥️ **跨平台打包**：支持一键生成 Windows 安装包 (`NSIS`) 及免安装便携版。

> 资源解包结果、复现命令与三个新模块的详细说明见 [docs/game-assets-and-features.md](docs/game-assets-and-features.md)。

---

## 🛠️ 技术架构

项目基于现代化的桌面应用开发栈重构：

- **框架**: [React 18](https://reactjs.org/) (Hooks / Functional Components)
- **开发语言**: [TypeScript](https://www.typescriptlang.org/)
- **构建工具**: [Vite 5](https://vitejs.dev/) (提供极速热更新体验)
- **桌面端环境**: [Electron 36](https://www.electronjs.org/)
- **样式方案**: 原生 CSS (基于 Flexbox 与 Grid 布局)
- **通信协议**: 自定义 `app://` 协议（解决 Electron 环境下中文路径资源读取 Bug）

---

## 🚀 快速开始

### 1. 环境准备
确保您的计算机已安装 [Node.js](https://nodejs.org/) (建议 v18.0.0+)。

### 2. 安装依赖
```bash
npm install
```

### 3. 开发模式
启动 Vite 服务并联动唤起 Electron 客户端：
```bash
npm run dev
```

### 4. 项目打包
生成正式环境的可执行文件：
```bash
# 生成 Windows 安装程序和便携版
npm run dist
```
*注：打包脚本已配置国内镜像源，无需担心下载 Electron 依赖缓慢的问题。*

---

## 📂 项目结构

```text
├── electron/          # Electron 主进程与预加载脚本
├── src/               # React 源代码
│   ├── components/    # 组件库 (Toolbar, ChatArea, etc.)
│   ├── types.ts       # TypeScript 类型定义
│   └── index.css      # 全局样式配置
├── public/            # 静态资源文件 (头像、字体、背景)
│   ├── game/          # 解包资源：147 个头像、33 个 Q 版立绘、36 个表情与 catalog.json
│   └── background/    # 20 张地标图与 9 个约会场景背景（scenes/）
├── scripts/           # 定向解包、目录生成与端到端验证脚本
├── docs/              # 资源解包与功能升级说明
├── dist/              # 前端编译产物 (构建后生成)
├── release/           # 可执行文件产物 (打包后生成)
└── vite.config.ts     # Vite 构建配置
```

---

## 📜 使用公约

1. 文明交流，友善互动，尊重游戏原作与角色。
2. 禁止引战、人身攻击、恶意玩梗及违规内容。
3. 尊重原创，禁止抄袭、盗用他人二创成果。
4. 内容遵守平台规范，共同维护良好创作氛围。
5. 本软件为同人二创，非官方应用，仅供兴趣使用。

愿以心意相连，共创属于我们的星塔故事。

---

## 📝 许可证

本项目采用 [ISC License](LICENSE) 许可协议。
