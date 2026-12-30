import { Announcement } from './types';

/**
 * 桌面端与移动端共用的只读公告。
 *
 * 两端都由同一份前端源码构建；修改这里后重新构建并执行
 * `npx cap sync android`，Android 工程内的网页资源就会同步到最新公告。
 */
export const ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'announce_1',
    title: '欢迎使用',
    content: `欢迎大家使用 Heart Link！
本软件为《星塔旅人》聊天系统主题二创工具，仅用于同人创作与兴趣交流。

📜 使用公约

1. 文明交流，友善互动，尊重游戏原作与角色。
2. 禁止引战、人身攻击、恶意玩梗及违规内容。
3. 尊重原创，禁止抄袭、盗用他人二创成果。
4. 内容遵守平台规范，共同维护良好创作氛围。
5. 本软件为同人二创，非官方应用，仅供兴趣使用。

愿以心意相连，共创属于我们的星塔故事。`,
    avatar: '/avatars/琥珀.png',
    avatarName: '琥珀',
    pinned: true,
  },
  {
    id: 'announce_3',
    title: '近期更新',
    content: `Heart Link 近期更新

🤖 AI 与角色卡
- 新增多张角色卡，可为角色配置提示词，并通过分享码导入 / 导出。
- 支持 OpenAI 兼容 API；邀约中可由 AI 撰写邀约、生成接受或婉拒回复，并在回应时自动生成角色台词。

📦 项目导出
- 支持导出完整 .ssp 工程、可离线播放的 HTML 页面和 Markdown 剧本。

🖼️ 素材补全
- 新增 13 个头像与 1 个 Q 版立绘，现有 147 个头像。
- 补齐 9 个约会场景与 20 张地标图；可在「设置 → 外观 → 游戏背景库」中选择。

移动端与桌面端共用同一份公告与资源。`,
    avatar: '/avatars/琥珀.png',
    avatarName: '琥珀',
    pinned: true,
  },
  {
    id: 'announce_2',
    title: '联系我们',
    content: `- 邮箱：1343807478@qq.com / 2799902706@qq.com
- Bilibili：https://space.bilibili.com/699093611?spm_id_from=333.1007.0.0

愿以心意相连，共创属于我们的星塔故事。`,
    avatar: '/avatars/鸢尾.png',
    avatarName: '鸢尾',
    pinned: false,
  },
];
