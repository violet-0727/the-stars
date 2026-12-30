# Heart Link：游戏资源解包与功能升级说明

本文记录对 `E:\YostarGames\StellaSora_CN` 下 `xtlr_Data\StreamingAssets`、`Patch_Store\AssetBundles` 与 `Persistent_Store\AssetBundles` 的定向解包结果，以及 Heart Link 的自动播放、邀约、自定义角色、项目导出、AI 角色卡与游戏背景库功能。原始游戏目录只读，未做任何修改。

## 1. 已提取的游戏资源

| 类型 | 数量 | 游戏来源 | 输出位置 | 处理方式 |
| --- | ---: | --- | --- | --- |
| 角色圆形头像 | 147 | 最新 16 个 `icon-*` 包（`Patch_Store\AssetBundles`，2026-12-23）的 `head_*_S`（`9102` 取 `_L`）；旧 134 个来自 `StreamingAssets\InstallResource` | `public/game/avatars/head_<id>.png` | 裁掉圆形外透明留白，统一为 256×256 RGBA PNG |
| Q 版角色立绘 | 33 | 同一批 `icon-*` 包中的 `head_*_Q` | `public/game/chibis/chibi_<id>.png` | 裁掉透明留白、居中补方、最长边缩至 512px |
| 游戏对话表情 | 36 | `ui_avg.unity3d` 的 `avg_emoji_*` | `public/game/emojis/avg_emoji_*.png` | 保留原始透明通道与尺寸，名称转写为中文标签 |
| 邀约地点文案 | 9 | 公开 CN 数据表 `DatingLandmark` | `public/game/catalog.json` 的 `landmarks` | 用于邀约面板的地点选择与默认描述 |
| 约会场景背景 | 9 | `Persistent_Store` 或 `InstallResource` 的 `imageavg-*.unity3d`，按 `DatingLandmark.Bg` 定位 | `public/background/scenes/<bg>.jpg` | 2540×1800，最高质量 JPEG（q92，4:4:4） |
| 地标图 | 20 | `Patch_Store\AssetBundles\icon-*.unity3d` 的 `LandMark_001` ～ `LandMark_020` | `public/background/LandMark_*.png` | 376×288，保留原始透明通道 |

资源清单在 `public/game/catalog.json`，应用运行时一次性读取，供头像库、表情选择器、邀约模块和设置页背景库共用；`backgrounds` 字段列出 9 张场景背景和 20 张地标图。原始位置的映射保存在 `scripts/background_index.json`。

### 角色命名

- 现有 48 个 104×104 圆形头像全部保留；其中与游戏原始头像一致的 27 个用于校准裁切方式与验证匹配。
- 其余名称来自公开的 CN 角色表 [Hiro420/StellaSoraData](https://github.com/Hiro420/StellaSoraData)，按 `head_<基础角色ID><皮肤序号>` 映射。最终 **147 个头像中有 143 个带有名称**（`npc23001` 显示为「NPC 23001」）。
- 2026-12-23 的 16 个 `icon-*` 包共识别到 **13 个新标准头像**：`10803`、`12101`、`12102`、`13304`、`13404`、`14303`、`14404`、`16101`、`16102`、`16601`、`16602`、`17701`、`npc23001`；其中 `16601` 同时带有 Q 版立绘。其余新资源名只有 `SD`、`GD`、`XXL` 等特殊变体，不构成新的聊天头像。
- `13101`、`13611`、`13801`、`17701` 在名称表中没有对应条目，暂时显示为「旅人 <ID>」；可在「自定义角色」中对它们改名为任意角色。`17701` 是本次更新新增的角色，公开名称表尚未收录。
- 下载到 `scripts/data/` 的原始名称表与地点表仅作为构建资源目录的输入；应用本身不联网读取任何数据。

### 背景资源

9 个约会地点都补齐了对应的 `LandMark_*` 地标图与完整场景背景；场景背景按 `DatingLandmark.Bg` 名称从 `imageavg-*` 包中精确匹配：

| 地点 | 地标图 | 场景背景 |
| --- | --- | --- |
| 洞窟 | `LandMark_005.png` | `scenes/cavern.jpg` |
| 甜品屋 | `LandMark_006.png` | `scenes/dessert_house_inside.jpg` |
| 集市 | `LandMark_007.png` | `scenes/ttc_market_daylight.jpg` |
| 港口 | `LandMark_008.png` | `scenes/ttc_harbour_daylight.jpg` |
| 学院 | `LandMark_014.png` | `scenes/wog_academy_classroom.jpg` |
| 温泉度假村 | `LandMark_017.png` | `scenes/japanese_pond_daylight.jpg` |
| 菲兰尼斯大街 | `LandMark_018.png` | `scenes/phylanis_street_inside_daylight.jpg` |
| 菲兰尼斯浴场 | `LandMark_019.png` | `scenes/phylanis_bathing.jpg` |
| 因苏拉 | `LandMark_020.png` | `scenes/phylanis_alina_home_daylight.jpg` |

其中 7 个场景来自 `Persistent_Store` 的较新 `imageavg-*` 包；`phylanis_bathing` 与 `phylanis_street_inside_daylight` 只存在于 `InstallResource` 的 `imageavg-29` / `imageavg-59`。`LandMark_001` ～ `LandMark_020` 全部从最新 icon 包导出，`LandMark_001` 旧图已替换为最新 376×288 版本。

### 为什么只解包这些内容

游戏目录的 `Persistent_Store\AssetBundles` 约 14.3 GB、`Patch_Store\AssetBundles` 约 1.46 GB，`StreamingAssets` 约 20.6 GB，主要是 `char_*` 模型、`mons_*`、`env_*`、剧情场景与 Wwise 音频。当前工具是聊天/剧情创作器，直接需要的是头像、Q 版立绘、对话表情、邀约地点与背景；因此只增量提取了这些 UI 资产，没有整包复制 3D 模型或音频，也没有改动游戏安装。

## 2. 功能升级

### 2.1 自动播放、选项设置与播放点按

预览面板（`src/components/PreviewPanel.tsx`）从“逐条定时显示”升级为完整播放器：

- 进入预览后自动从第一条消息开始播放；可在「设置 → 播放」关闭 `进入预览自动播放`。
- 支持 0.5× / 1× / 1.5× / 2× 倍速切换，默认倍速可在设置中选择，预览页的切换会同步回设置。
- 选项分支默认会停下并显示「等待你的选择...」，点按选项后继续并显示已选中的选项。
- 选项设置支持：修改提示文本、新增/删除选项、上移/下移选项（至少保留 2 个）；可设置自动播放到此处时「自动选择某个选项」以及 0.2～10 秒的等待时间。未设置时保持手动等待。选择结果分别保存在 `autoSelectIndex` 与 `autoSelectDelayMs`。
- 选项设置入口在「对话编辑」的选项卡片右上角铅笔按钮；右键选择「编辑消息」也会打开选项编辑器，而不是把选项当普通文本编辑。
- 配置了自动选择的选项在播放时会显示「即将自动选择…」和等待秒数；用户提前点按其他选项会取消自动选择计时。
- 播放前或播放完成后也可以直接点按任意选项：会从该选项所在位置继续播放；如果后面还有选项，会清空后续选择并重新等待点按。
- 播放进度条可点击或拖动到任意消息位置，橙色圆点标记选项所在进度；拖动后停在当前位置并可继续播放。提供上一条/下一条步进按钮，步进同样会暂停在对应位置。
- 键盘操作：空格播放/暂停，← / → 上一条/下一条；正在输入框或滑块中时不抢占按键。
- 提供暂停/继续、停止、重播；播放结束显示「播放完毕」。
- 播放中下一条为对方消息时显示“正在输入”气泡；消息时间遵循「时间显示」设置。
- 自动播放按角色只自动启动一次；手动停止后不会被意外重新拉起。

实现上顺带修复了一个边界问题：当选项恰好是最后一条消息时，必须先停留在“等待选择”，再于选择后结束播放，否则会直接跳到“播放完毕”。

### 2.2 邀约模块

工具栏新增「邀约」入口（`src/components/InvitePanel.tsx`），把邀约做成可保存、可预览、可回执的工作台：

- 左侧是邀约列表，按状态显示「草稿 / 待回应 / 已接受 / 已婉拒」。
- 右侧编辑对象、标题、地点、时间、地点描述、邀约文案、接受/婉拒回复，以及四种邀请卡风格（黄昏、星夜、清晨、雪日）。
- 地点下拉直接使用游戏里的 9 个约会地点，并支持自定义地点；选中地点会自动填入地点描述。
- 预览卡片优先使用对应角色的 Q 版立绘，没有立绘时回退到圆形头像。
- 「保存邀约」写入工程；「写入对话」把邀约作为系统消息、角色消息和回应选项追加到角色对话。
- 在卡片上点击「接受邀约」或「婉拒邀约」时，会自动：保存回执状态、把已选结果和角色回复写入对话，并提供「查看对话」入口。
- 接入 AI 后，可使用「AI 写邀约」「AI 写接受回复」「AI 写婉拒回复」；勾选「接受 / 婉拒时由 AI 生成角色回复」后，点击卡片上的回应按钮会实时调用 AI 生成角色回复并写入对话。未配置或调用失败时回退到上方预设回复。
- 数据保存在 `ProjectData.invitations`，可随 `.ssp` 工程导出/导入；旧版工程缺少此字段时自动补为空数组。

> 原来聊天列表中的“邀约”标签指角色私信，为避免与新的邀请卡模块重名，`ContactsPanel` 中该标签已改名为「私信」。

### 2.3 自定义角色

角色面板（`src/components/CharacterPanel.tsx`）已精简为“只保留新建自定义角色”的创建页，左侧角色选择栏和角色列表已经移除：

- **游戏头像库**：直接浏览 147 个解包头像，可按中文名或编号搜索（例如“苍兰”可搜到 3 个版本）；选中后自动成为自定义头像，名称留空时会自动带入角色名。
- **上传头像**：读取用户图片后自动居中裁成正方形并压缩为 256×256 PNG，避免 `.ssp` 体积过大。
- **角色资料**：在名称、状态、别名之外，增加「身份 / 头衔」「简介」「主题色」；头像边框会使用主题色。
- **连续创建**：保存角色后表单自动清空并保留成功提示，可以立即继续创建下一位；新角色会进入角色列表，可在对话与邀约中使用。
- **清空表单**：点击「清空表单」会重置头像、名称、资料与当前选择。

可选字段包括 `Contact.title`、`Contact.bio`、`Contact.accentColor`、`Contact.avatarSource`、`Contact.gameAvatarId`，全部向后兼容。

### 2.4 其他体验优化

- 表情选择器新增「游戏表情」标签，92 个企鹅表情与 36 个游戏对话表情并存；游戏表情插入后联系人列表摘要显示为「【表情】」，不会把 HTML 当文本预览。
- 表情弹窗补了不透明背景，不再透出后方聊天内容。
- 工程读取增加兼容归一化：`contacts`、`chats`、`invitations` 缺失时安全补默认值。

### 2.5 消息组创建与图片发送

**消息组 / 角色对话创建**

- “添加消息组”和“添加角色对话”弹窗都改用共享的 `AvatarPicker`，与自定义角色页一样提供 **147 个游戏头像 + 搜索 + 上传裁切头像**，不再使用旧的 48 个预设头像列表。
- 创建消息组时可以直接勾选初始成员，勾选结果会写入新消息组的 `members`；创建后仍可在「消息设置」里增删成员。
- 未填写群名时默认使用「新的消息组」；弹窗会自动重置上一次输入和选中的头像。

**图片发送**

- 聊天工具栏的图片按钮改为打开本地图片选择器，支持一次选择多张（最多 6 张）；Ctrl+V 粘贴图片和把图片拖入聊天区也会直接发送。拖拽时聊天区会显示“松开鼠标发送图片”的遮罩提示。
- 新增图片链接按钮，支持 `http(s)://`、站内 `/game/...` 路径和 `data:image/...` 链接；原来的“插入图片”提示框已移除。
- 小图（≤1.2MB）保留原文件；更大的图片会缩到最长边 1600px 并用 WebP 压缩，单张原始文件上限 24MB。
- 图片以 `data:` 地址保存在消息里，不需要依赖本机文件路径，因此导出 `.ssp` 后仍然可见。联系人列表摘要显示为「【图片】」，不会把 `<img>` HTML 当成文本。
- 失效链接会由 `installChatImageFallback` 替换成“图片加载失败（链接无效或已失效）”占位，聊天编辑区、预览播放和聊天截取面板都已接入。

### 2.6 项目导出

工具栏的「导出项目」进入导出中心（`src/components/ExportPanel.tsx`），展示项目统计与三种导出格式：

- **`.ssp` 完整工程**：导出全部角色、对话、选项设置、邀约与上传图片，格式与「保存 / 打开工程」完全兼容，可重新导入继续编辑。
- **离线可播放 HTML**（`src/export/projectExport.ts`）：生成单个 HTML 文件，不依赖服务器或安装 Heart Link。文件内置只读查看器，保留角色/消息组列表、对话播放、暂停、上一条/下一条、进度条跳转、点按选项和自动选择延迟；带有邀约时还可以切换到「邀约」标签查看邀请卡。
- 离线 HTML 会把站内头像、表情、聊天图片等资源转成 `data:` 地址内嵌，并对消息 HTML 做基础清理（移除 script/iframe 等标签与 `on*`、`javascript:` 属性）；网络图片链接仍保留为远程地址，离线查看时需联网。
- **Markdown 剧本**：输出角色资料、旁白、消息、选项（标出自动选择项）与邀约，图片以 `[表情：xx]` / `[图片：xx]` 标记，便于在笔记软件中阅读和校对。
- Electron 端新增 `export-file` IPC 和 `exportFile` preload 接口，使用原生保存对话框（`.ssp` / `.html` / `.md` 各自带扩展名过滤）；浏览器端自动降级为文件下载，Android 端复用系统分享导出。
- 所有导出都在本地完成，不上传任何数据。

### 2.7 AI 接入与角色卡

顶部标题栏新增两个常驻按钮「API 设置」「角色卡」（`src/App.tsx` 的 `.titlebar-ai`），从任何面板都可以一键进入（`src/components/AiPanel.tsx`）；邀约面板左侧栏也提供两个醒目的快捷入口。原左侧工具栏的星形图标已移除，避免入口太隐蔽。

**API 设置**

- 支持 OpenAI 兼容的 `/chat/completions` 接口，内置 DeepSeek、OpenAI 与自定义预设；可填写 API 地址、API Key、模型、Temperature 和最大回复 Token，并提供「测试连接」。
- 配置保存在本机 `localStorage`（键 `heartLink_aiSettings`），**API Key 明文保存在本机浏览器存储中，不加密**；接口说明中已提示这一点，本地模型可留空 Key。
- Electron 端通过主进程的 `ai-chat` IPC 发起请求，避免浏览器跨域限制；浏览器端自动改用 `fetch`。请求只发往用户填写的 API 地址，调用费用由用户的 API 服务商计算。

**角色卡**

- 可以创建、编辑、删除多张角色卡，卡片保存在本机 `localStorage`（键 `heartLink_characterCards`）。字段包括：名称、头像、身份、别名、性格、背景、说话风格、问候语、对话示例、补充要求。
- 每张角色卡可以关联一个对话角色（同一角色只保留一张关联卡）；未关联时按角色名称/别名自动匹配。角色卡编辑器中有「查看提示词预览」，直接展示最终发送给 AI 的系统提示词。
- 角色卡可以作为单张或多张打包生成分享码：优先用 gzip 压缩后编码为 `HLCARDG1.` 开头，环境不支持压缩时降级为未压缩的 `HLCARD1.` 开头。分享码不包含用户上传的 data URL 头像和本机联系人关联。
- 「导入分享码」会为卡片分配新 ID、清除本机联系人关联；重名时自动追加「（导入）」，不会覆盖现有卡片。支持「分享全部」一次导出多张。
- AI 设置和角色卡是全局本地库，不随单个 `.ssp` 工程导出；换设备时角色卡可通过分享码迁移，API 配置需要重新填写。

**邀约 AI 流程**

- 邀约面板左侧「新建邀约」下方有两个快捷按钮：`API 设置`（显示已配置 / 未配置）和 `角色卡`（显示当前卡片数量），分别直接打开 AI 面板的对应标签页。
- 「AI 写邀约」根据当前角色卡/角色资料与已有地点、时间、文案，补全标题、邀约正文、地点描述和接受/婉拒回复；「AI 写接受回复」「AI 写婉拒回复」可分别补全对应回复。
- 勾选「接受 / 婉拒时由 AI 生成角色回复」后，接受或婉拒时先调用 AI 生成角色台词，再连同系统提示、自己选择的结果一起写入对话；AI 失败时回退到预设回复并显示提示。

### 2.8 游戏背景库

「设置 → 外观」的背景路径输入框下方新增了游戏背景库（`src/components/SettingsPanel.tsx`），资源来自 `catalog.backgrounds`：

- **场景背景**：9 个约会地点的 2540×1800 完整场景图，以 3 列缩略图展示。
- **地标图**：20 张 376×288 地标图，以 5 列缩略图展示。
- 点击任意缩略图立即把 `settings.backgroundImage` 设为对应路径，并实时应用到主界面背景；当前选中的项有青色高亮边框。
- 保留原来的路径输入框，可继续使用旧的自定义路径或网络图片；「清除背景」会清空路径并回退到默认背景。
- 旧背景 `LandMark_001.png` 仍然可用，且已更新为本次从最新 icon 包导出的版本。

### 2.9 公告与移动端同步

公告集中定义在 `src/announcements.ts`，桌面端与 Android 端都由同一份前端源码构建，避免两端文案分叉：

- 当前共有 3 条只读公告：置顶的「欢迎使用」、置顶的「近期更新」和普通「联系我们」。
- 「近期更新」概览了 AI 与角色卡、项目导出、147 个头像与 9 个场景背景等最新内容。
- 修改公告后执行 `npm run build` 和 `npx cap sync android`，最新网页资源会复制到 `android/app/src/main/assets/public`；该目录是 Capacitor 生成产物，已被 `android/.gitignore` 忽略，不需要提交到 GitHub。
- 本次已重新构建桌面端，并将同一份公告与最新功能同步到 Android 工程。

### 2.10 移动端界面适配

针对 Android / 手机竖屏（≤ 820px）增加完整响应式布局，桌面端保持原布局不变：

- **底部导航**：左侧竖向工具栏改为底部横向导航，图标下方显示中文标签；同时适配 `env(safe-area-inset-top/bottom)` 刘海与手势条安全区。
- **会话切换**：会话列表与聊天页不再并排挤压，移动端点按联系人进入全屏对话，左上角提供返回按钮；公告频道同样适用。
- **邀约切换**：邀约列表与编辑页分屏切换，选择或新建邀约后进入全屏编辑，左上角可返回列表且保留当前草稿。
- **面板自适应**：顶部标题栏隐藏桌面窗口按钮并保留 AI 快捷按钮；角色创建、设置、AI、导出、预览、聊天截取均改为单列/全宽布局。
- **AI 角色卡**：角色卡列表与编辑器从左右双栏改为纵向堆叠，角色卡列表限制高度，编辑区随页面滚动。
- **弹窗与触屏**：弹窗最大宽度不超过屏幕并支持纵向滚动；输入框字号在移动端提升到 16px，减少手机浏览器聚焦缩放；背景库场景改为 2 列、地标图改为 4 列。
- **可读性**：移动端全屏面板使用更不透明的深色/浅色背景，避免背景图透过面板影响文字阅读。
- **品牌图标与启动页**：从 `public/icon.png` 的 Q 版角色图生成蓝绿渐变背景的 Android 传统图标、圆形图标和自适应前景，同步替换默认 Capacitor 启动页；生成脚本为 `scripts/generate_mobile_icons.py`。
- 移动端检查脚本为 `scripts/e2e_mobile.cjs`，覆盖 390×844 触屏视口的会话、聊天、角色、邀约、导出、设置、AI、预览、截屏和弹窗，并额外检查 360/430 宽度下无横向溢出。

### 2.11 版本与正式打包

- 当前版本为 **Heart Link 1.5.0**：`package.json`、`package-lock.json` 中的版本为 `1.5.0`；Android `versionName` 为 `1.5.0`，`versionCode` 为 `2`。
- Android 正式包使用独立发布签名，不使用 Debug 证书。签名文件保存在仓库外 `F:\Heart Link\signing\heartlink-release.jks`，Gradle 从 `android/keystore.properties` 读取路径、别名和密码。`keystore.properties`、`*.jks`、`*.keystore` 已加入忽略规则，不会提交到 GitHub。
- 构建命令（本机 JDK 17 与 Android SDK 安装在 `C:\Android`）：

```powershell
$env:JAVA_HOME = 'C:\Android\jdk17\jdk-17.0.21.1+2'
$env:ANDROID_HOME = 'C:\Android\Sdk'
cd 'F:\Heart Link\the-stars\android'
.\gradlew.bat --no-daemon assembleRelease
```

- 原始产物位于 `android\app\build\outputs\apk\release\app-release.apk`，复制后的交付文件为 `release\HeartLink-1.5.0-release.apk`（53,448,482 字节，SHA-256 `2A31B3796DE453FC99B2FBD615D81C202F241A20507CD73099CFD018FAE66856`）。
- **请永久备份 `F:\Heart Link\signing\heartlink-release.jks` 和密码**。发布密钥丢失后，已安装旧版本的用户将无法通过覆盖安装升级，只能卸载重装。

## 3. 截图

以下截图来自自动化测试时创建的临时浏览器数据，不会写入用户工程。

### 自定义角色

![自定义角色面板](screenshots/character-custom.png)

### 邀约工作台

![邀约编辑与预览](screenshots/invite-editor.png)

![接受邀约并写回对话](screenshots/invite-accepted.png)

### AI 与角色卡

![AI API 设置](screenshots/ai-settings.png)

![角色卡编辑与分享码导入](screenshots/ai-cards.png)

### 游戏背景库

![设置页的游戏场景背景与地标图](screenshots/background-library.png)

### 公告频道

![公告频道：欢迎使用、近期更新、联系我们](screenshots/announcements.png)

### 移动端界面

![移动端界面总览：会话、对话、角色、邀约、设置、AI 角色卡](screenshots/mobile-overview.png)

### 移动端图标与启动页

![Android 品牌图标](screenshots/mobile-icon.png)

![Android 品牌启动页](screenshots/mobile-splash-preview.png)

### 游戏表情

![游戏表情选择器](screenshots/emoji-picker.png)

### 自动播放

![选项编辑器](screenshots/choice-editor.png)

![自动播放在选项处等待选择](screenshots/preview-choice.png)

![自动播放完成](screenshots/preview-finished.png)

### 消息组创建与图片发送

![添加消息组：游戏头像库与初始成员](screenshots/group-create.png)

![本地/粘贴图片消息与失效链接占位](screenshots/image-send.png)

### 项目导出

![导出项目面板](screenshots/export-panel.png)

![导出的离线 HTML 查看器](screenshots/offline-viewer.png)

## 4. 复现资源目录

依赖：Python 3.12、`UnityPy`、`Pillow`、`numpy`。

```powershell
# 1) 按包扫描 head_* 资源（每包一个进程，规避 UnityPy 个别包退出时的原生崩溃）
foreach ($b in 'icon-0','icon-1','icon-2','icon-3','icon-4','icon-5','icon-6','icon-7','icon-8','icon-9','icon-a','icon-b','icon-c','icon-d','icon-e','icon-f') {
  python scripts/scan_heads.py "$b.unity3d"
}

# 2) 提取头像、Q 版立绘与游戏表情
foreach ($b in 'icon-0','icon-1','icon-2','icon-3','icon-4','icon-5','icon-6','icon-7','icon-8','icon-9','icon-a','icon-b','icon-c','icon-d','icon-e','icon-f') {
  python scripts/extract_game_assets.py heads "$b.unity3d"
}
python scripts/extract_game_assets.py emojis ui_avg.unity3d

# 3) 归一化头像、恢复名称并生成 catalog.json；同时生成匹配报告
python scripts/build_catalog.py

# 4) 2026-12-23 增量更新：扫描最新 icon 包并提取新头像、地标图与场景背景
foreach ($b in 'icon-0','icon-1','icon-2','icon-3','icon-4','icon-5','icon-6','icon-7','icon-8','icon-9','icon-a','icon-b','icon-c','icon-d','icon-e','icon-f') {
  python scripts/scan_recent_assets.py "E:\YostarGames\StellaSora_CN\Patch_Store\AssetBundles\$b.unity3d" "scripts\recent_scan\$b.json" "^head_|^LandMark_"
}
# heads_index_20261223.json 与 background_index.json 已保存在仓库中，无需重复生成
foreach ($b in 'icon-0','icon-1','icon-2','icon-3','icon-5','icon-6','icon-8','icon-9','icon-a','icon-b','icon-d','icon-e','imageavg-24','imageavg-29','imageavg-37','imageavg-4c','imageavg-59','imageavg-6e','imageavg-91','imageavg-a4','imageavg-bf') {
  python scripts/extract_recent_assets.py "$b.unity3d"
}
python scripts/build_catalog.py
```

可通过环境变量 `STELLASORA_INSTALL_RESOURCE` 覆盖默认的 `InstallResource` 路径，例如：

```powershell
$env:STELLASORA_INSTALL_RESOURCE = 'D:\StellaSora\xtlr_Data\StreamingAssets\InstallResource'
```

脚本说明见 `scripts/README.md`。

## 5. 验证

- `npx tsc --noEmit`：通过。
- `npm run build`：通过。
- 浏览器端到端检查（Playwright + 系统 Edge，`scripts/e2e_heartlink.cjs`）：通过。
  - 自定义角色页不显示角色选择栏；头像库加载 147 项；搜索、从库创建角色、上传头像裁切创建角色；保存后表单自动清空。
  - 消息组弹窗加载 147 个头像并选中 2 位初始成员，创建后正确显示「2 位成员」。
  - 发送本地图片、粘贴图片成功，联系人摘要显示「【图片】」；失效图片链接显示文字占位。
  - 选项编辑器新增、上移、删除选项；设置自动选择「坦诚相告」并等待 0.5 秒后自动播放完成；播放完成后点按「含糊其辞」立即生效。
  - 改回手动等待后，播放停在选项处并可点按选择；上一条回到 5/6、进度条跳到 3/6、继续播放到完成。
  - 新建邀约、保存、接受、写回对话；仅“写入对话”不立即响应。
  - 游戏表情加载 36 项并插入对话。
  - 进入预览自动播放，在选项处停住；选择后播放完毕；切换 2× 倍速。
  - 导出 `.ssp` 后可重新解析出角色与邀约数据；Markdown 包含自定义角色、选项与消息；离线 HTML 含内嵌图片资源。
  - 直接打开导出的离线 HTML 后，对话与选项可交互、图片正常加载、失效图片显示占位、邀约标签页正常显示。
  - 使用本地 Mock OpenAI 兼容服务测试连接成功；创建两张角色卡并生成 `HLCARDG1.` 分享码，删除后通过分享码恢复两张卡；提示词预览包含角色卡字段。
  - 通过标题栏「API 设置」「角色卡」按钮进入对应标签页；邀约面板的快捷入口也能打开 API 标签。
  - 邀约面板通过 AI 生成标题「AI 星光邀约」、邀约正文与接受回复；开启自动回复后，接受邀约时 AI 生成的回复成功写入对话。
  - 设置页背景库加载 9 张场景背景与 20 张地标图；点击「洞窟」后主界面背景切换为 `/background/scenes/cavern.jpg`，点击「甜品屋」地标后切换为 `/background/LandMark_006.png`。
  - 公告频道加载 3 条公告（欢迎使用 / 近期更新 / 联系我们），其中「近期更新」包含 147 个头像与游戏背景库等更新内容；桌面端与 Android 同步后的入口 bundle 均包含同一份公告文本。
  - 移动端（390×844 触屏视口）：底部导航固定、桌面窗口按钮隐藏；会话列表与聊天页、邀约列表与编辑页按需切换；角色、导出、设置、AI、预览、聊天截取、添加消息组弹窗均无横向溢出。
  - 移动端创建角色卡并保存成功；360×800 与 430×932 视口下主要面板同样无横向溢出，控制台无错误。
  - Android 1.5.0 Release APK 使用 `heartlink` 发布证书签名（非 Debug 证书），`versionName=1.5.0`、`versionCode=2`，图标与启动页为 Heart Link 品牌资源。
  - 全程无浏览器控制台错误或失败请求。

## 6. 版权说明

游戏原始资源、角色名称与地点文案的权利归 Yostar Games / 《星塔旅人》项目方所有。本仓库只把解包结果用于同人聊天二创工具，不包含游戏本体代码，也不代表官方授权；名称与地点数据来自公开解包资料 [Hiro420/StellaSoraData](https://github.com/Hiro420/StellaSoraData)。
