# scripts 说明

这些脚本负责从《星塔旅人》国服的 `StreamingAssets/InstallResource`、`Patch_Store/AssetBundles` 与 `Persistent_Store/AssetBundles` 定向提取 Heart Link 需要的资源，并生成前端目录 `public/game/catalog.json`。游戏安装目录只读，不会被修改。

## 核心脚本

| 文件 | 作用 |
| --- | --- |
| `scan_heads.py` | 扫描单个 `icon-*.unity3d` 包中的 `head_*` 资源，写出 `head_scan_icon-*.json`；合并结果保存为 `heads_index.json` |
| `extract_game_assets.py` | `heads` 模式提取标准头像与 Q 版立绘；`emojis` 模式从 `ui_avg.unity3d` 提取 `avg_emoji_*` 表情 |
| `scan_recent_assets.py` | 扫描任意一个更新包，按正则筛选 Sprite / Texture2D 名称与尺寸；用于定位 `head_*`、`LandMark_*` 和约会场景背景 |
| `extract_recent_assets.py` | 单个更新包提取脚本：从 2026-12-23 的 `icon-*` 包中只提取新增头像 / Q 版 / 地标图，从 `imageavg-*` 包提取 9 个约会场景背景 |
| `build_catalog.py` | 归一化头像为 256×256、恢复名称、生成 `public/game/catalog.json`，并写出匹配报告 `match_report.json` |
| `e2e_heartlink.cjs` | 使用 Playwright + 系统 Edge 的端到端检查（依赖临时目录中安装的 Playwright，或项目内安装的 `playwright`） |
| `e2e_mobile.cjs` | 390×844 手机触屏视口的端到端检查与截图：底部导航、会话/聊天与邀约列表/编辑切换、各类面板、弹窗无横向溢出 |
| `generate_mobile_icons.py` | 从 `public/icon.png` 生成 Android 各密度传统图标、圆形图标、自适应前景和品牌启动页 |
| `extract_meta/` | 单个包的提取元数据，`build_catalog.py` 的输入 |
| `data/` | 公开 CN 数据表中的角色名与约会地点；来源见 `docs/game-assets-and-features.md` |
| `heads_index.json` | 头像与来源包索引，`extract_game_assets.py` 的输入 |
| `heads_index_20261223.json` | 最新 16 个 `Patch_Store` icon 包中全部 `head_*` 与来源包索引，`extract_recent_assets.py` 用它识别新增头像 |
| `background_index.json` | 20 张地标图与 9 个约会场景背景的名称、来源包、存储位置与输出路径；`extract_recent_assets.py` 和 `build_catalog.py` 共用 |

`scan_heads.py` 中 `head_scan_*.json` 是中间文件，确认 `heads_index.json` 已生成后可删除；`match_report.json` 用于审阅旧头像与游戏头像的像素匹配情况。

## 环境

- Python 3.12
- `pip install UnityPy pillow numpy`
- 默认读取 `E:\YostarGames\StellaSora_CN\xtlr_Data\StreamingAssets\InstallResource`
- 可用环境变量 `STELLASORA_INSTALL_RESOURCE` 指向其他 `InstallResource` 目录
- 增量脚本读取 `E:\YostarGames\StellaSora_CN` 下的 `Patch_Store\AssetBundles`、`Persistent_Store\AssetBundles` 与 `xtlr_Data\StreamingAssets\InstallResource`；`background_index.json` 中的 `store` 字段决定从哪个目录读取。

## 单包执行示例

```powershell
python scripts/scan_heads.py icon-0.unity3d
python scripts/extract_game_assets.py heads icon-0.unity3d
python scripts/extract_game_assets.py emojis ui_avg.unity3d
python scripts/build_catalog.py
```

`icon-0` ～ `icon-f` 全部 16 个包都要执行一次。扫描脚本按单包单进程运行，因为 UnityPy 在个别包读完所有对象后的原生析构阶段会崩溃；脚本在写完结果后使用 `os._exit(0)` 结束，避免该问题影响结果完整性。

### 2026-12-23 增量提取

```powershell
# 1) 扫描最新 icon 包（每包一个进程）
foreach ($b in 'icon-0','icon-1','icon-2','icon-3','icon-4','icon-5','icon-6','icon-7','icon-8','icon-9','icon-a','icon-b','icon-c','icon-d','icon-e','icon-f') {
  python scripts/scan_recent_assets.py "E:\YostarGames\StellaSora_CN\Patch_Store\AssetBundles\$b.unity3d" "scripts\recent_scan\$b.json" "^head_|^LandMark_"
}

# 2) 提取新增头像 / Q 版 / 地标图 / 场景背景（实际只需包含目标资源的包，见 docs 复现命令）
python scripts/extract_recent_assets.py icon-0.unity3d
python scripts/extract_recent_assets.py imageavg-bf.unity3d

# 3) 重新生成 catalog.json
python scripts/build_catalog.py
```

`extract_recent_assets.py` 通过比较 `heads_index_20261223.json` 与旧 `heads_index.json` 自动判断新增头像 ID，只写新文件，不覆盖旧头像；输出元数据写到 `scripts/extract_meta/recent_heads_<bundle>.json`。场景背景会按 `background_index.json` 中的 `file` 覆盖输出，地标图全部从最新 icon 包重新导出。`scripts/recent_scan/` 是扫描中间结果，确认索引和素材无误后可删除。

## 构建与测试

```powershell
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
node scripts/e2e_heartlink.cjs
node scripts/e2e_mobile.cjs
```

`e2e_heartlink.cjs` 与 `e2e_mobile.cjs` 默认访问 `http://127.0.0.1:4173/`，可用 `HEARTLINK_URL` 覆盖。测试会创建浏览器上下文并操作临时数据，不会写入用户工程。移动端测试截图输出到 `scripts/test_out/m*.png`。
