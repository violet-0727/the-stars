/* eslint-disable no-console */
const path = require('path');
const fs = require('fs');
const http = require('http');
const { pathToFileURL } = require('url');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  const playwrightPath = path.join(process.env.TEMP || '', 'heartlink-pw', 'node_modules', 'playwright');
  ({ chromium } = require(playwrightPath));
}

const BASE = process.env.HEARTLINK_URL || 'http://127.0.0.1:4173/';
const OUT = path.join(__dirname, 'test_out');
const AI_MOCK_PORT = 4181;
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  // 本地 Mock AI 服务：只为 E2E 验证 OpenAI 兼容请求与角色化回复
  const aiServer = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method !== 'POST' || !(req.url || '').endsWith('/chat/completions')) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'not found' } }));
      return;
    }
    let raw = '';
    req.on('data', chunk => { raw += chunk; });
    req.on('end', () => {
      let payload = {};
      try { payload = JSON.parse(raw); } catch { payload = {}; }
      const messages = payload.messages || [];
      const lastUser = [...messages].reverse().find(message => message.role === 'user');
      const userText = lastUser ? String(lastUser.content || '') : '';
      let content = '（AI）我听到了。';
      if (userText.includes('请只回复：连接成功')) {
        content = '连接成功';
      } else if (userText.includes('补全一份发给用户的邀约')) {
        content = JSON.stringify({
          title: 'AI 星光邀约',
          message: '今晚愿意和我一起去星塔天台看看夜景吗？我准备了热茶，想和你聊聊最近的事。',
          placeDesc: '夜风很轻，星塔的灯光像落在掌心的星星。',
          acceptReply: '太好了，我会提前把茶泡好，等你来。',
          declineReply: '没关系，下次再一起看星星吧。我会记得给你留一盏灯。',
        });
      } else if (userText.includes('现在用户接受了你的邀约')) {
        content = '（AI）好呀，我会准时到，还会带上你喜欢的点心。';
      } else if (userText.includes('现在用户婉拒了你的邀约')) {
        content = '（AI）没关系，下次再约吧，我会等你。';
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        id: 'chatcmpl-heartlink-mock',
        object: 'chat.completion',
        choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
      }));
    });
  });
  await new Promise(resolve => aiServer.listen(AI_MOCK_PORT, '127.0.0.1', resolve));
  aiServer.unref();

  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(`http ${response.status()}: ${response.url()}`);
  });

  const tool = (name) => page.locator('.toolbar-btn').filter({ hasText: name });
  const shot = async (name) => {
    await page.screenshot({ path: path.join(OUT, name), fullPage: false });
    console.log('screenshot', name);
  };

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.toolbar-btn');
  console.log('app title:', await page.title());

  // ===== 0. 公告频道 =====
  await page.locator('.contacts-tab', { hasText: '频道' }).click();
  await page.locator('.contact-item', { hasText: '公告频道' }).click();
  await page.waitForSelector('.announcement-list');
  const announcementCount = await page.locator('.announcement-card').count();
  const announcementText = await page.locator('.announcement-list').innerText();
  console.log('announcements:', announcementCount, '|', (await page.locator('.announcement-title').allInnerTexts()).join(' / '));
  if (
    announcementCount !== 3
    || !announcementText.includes('近期更新')
    || !announcementText.includes('147 个头像')
    || !announcementText.includes('游戏背景库')
  ) {
    throw new Error('公告内容不正确或未同步');
  }
  await page.mouse.move(700, 60);
  await page.waitForTimeout(300);
  await shot('00_announcements.png');
  await page.locator('.contacts-tab', { hasText: '消息' }).click();

  // ===== 1. 自定义角色 =====
  await tool('自定义角色').click();
  await page.waitForSelector('.character-editor-solo');
  const sidebarCount = await page.locator('.character-overview').count();
  console.log('character selection sidebar present:', sidebarCount);
  if (sidebarCount !== 0) throw new Error('角色选择栏应已删除');
  await page.waitForSelector('.avatar-library-item');
  console.log('avatar library loaded:', await page.locator('.avatar-library-item').count());
  await page.locator('.avatar-library-search input').fill('苍兰');
  await page.waitForFunction(() => document.querySelectorAll('.avatar-library-item').length > 0);
  const filteredCount = await page.locator('.avatar-library-item').count();
  console.log('avatar search 苍兰:', filteredCount);
  await page.locator('.avatar-library-item').first().click();

  const nameInput = page.locator('.modal-field input[placeholder="输入角色名称..."]');
  console.log('auto-filled name:', await nameInput.inputValue());
  await nameInput.fill('自动化测试角色');
  await page.locator('input[placeholder="例：万送屋信使 / 星塔研究员"]').fill('星塔测试员');
  await page.locator('textarea[placeholder^="写下这个角色的性格"]').fill('由自动化测试生成的自定义角色，喜欢在星塔天台看星星。');
  await page.locator('.accent-swatch').nth(2).click();
  await page.waitForFunction(() => {
    const image = document.querySelector('.character-editor .editor-header-avatar img');
    return !!image && image.complete && image.naturalWidth > 0;
  });
  await page.mouse.move(700, 260);
  await page.waitForTimeout(400);
  await shot('01_character_custom.png');
  await page.getByRole('button', { name: '保存角色' }).click();
  await page.waitForFunction(() => (document.querySelector('.character-notice')?.textContent || '').includes('已创建自定义角色'));
  console.log('create notice:', await page.locator('.character-notice').innerText());
  await page.waitForFunction(() => {
    const input = document.querySelector('.modal-field input[placeholder="输入角色名称..."]');
    return !!input && input.value === '' && document.querySelectorAll('.avatar-library-item').length > 0;
  });
  console.log('form reset after save:', await nameInput.inputValue());

  // 上传头像并自动裁切
  await page.locator('.avatar-library-tab', { hasText: '上传图片' }).click();
  const uploadInput = page.locator('.avatar-library input[type="file"]');
  await uploadInput.setInputFiles(path.join(__dirname, '..', 'public', 'avatars', '苍兰.png'));
  await page.waitForSelector('.avatar-library .avatar-upload-preview');
  await page.locator('.modal-field input[placeholder="输入角色名称..."]').fill('上传头像测试');
  await page.getByRole('button', { name: '保存角色' }).click();
  await page.waitForFunction(() => (document.querySelector('.character-notice')?.textContent || '').includes('上传头像测试'));
  console.log('uploaded avatar character saved:', await page.locator('.character-notice').innerText());

  // ===== 2. AI 与角色卡 =====
  await page.locator('.titlebar-ai-btn', { hasText: 'API 设置' }).click();
  await page.waitForSelector('.ai-panel');
  await page.waitForSelector('.ai-section-card');
  await page.locator('input[placeholder="https://api.deepseek.com/v1"]').fill(`http://127.0.0.1:${AI_MOCK_PORT}/v1`);
  await page.locator('input[placeholder="deepseek-chat"]').fill('mock-model');
  await page.locator('input[placeholder="sk-..."]').fill('test-key');
  await page.locator('.ai-api-actions .invite-primary-btn').click();
  await page.waitForFunction(() => (document.querySelector('.ai-notice.success')?.textContent || '').includes('AI 设置已保存'));
  await page.locator('.ai-api-actions .invite-secondary-btn', { hasText: '测试连接' }).click();
  await page.waitForFunction(
    () => (document.querySelector('.ai-notice.success')?.textContent || '').includes('连接成功'),
    undefined,
    { timeout: 10000 },
  );
  console.log('AI test connection:', await page.locator('.ai-notice.success').innerText());
  await page.mouse.move(720, 60);
  await page.waitForTimeout(300);
  await shot('13_ai_settings.png');

  await page.locator('.titlebar-ai-btn', { hasText: '角色卡' }).click();
  await page.waitForSelector('.ai-card-sidebar');
  await page.locator('.ai-card-sidebar .invite-primary-btn').click();
  await page.waitForSelector('.ai-card-editor');
  await page.locator('.ai-card-editor select').selectOption({ label: '自动化测试角色' });
  await page.locator('.ai-card-editor input[placeholder="例如：苍兰"]').fill('自动化测试角色');
  await page.locator('.ai-card-editor input[placeholder="例如：万送屋信使"]').fill('星塔测试员');
  await page.locator('.ai-card-editor input[placeholder="例如：小苍、信使"]').fill('小苍，测试员');
  await page.locator('.ai-card-editor textarea[placeholder^="例如：认真、礼貌"]').fill('温柔可靠，偶尔有点害羞，遇到朋友会认真回应。');
  await page.locator('.ai-card-editor textarea[placeholder^="角色的经历"]').fill('星塔的信使，和旅行者是熟悉的朋友。');
  await page.locator('.ai-card-editor textarea[placeholder^="例如：语气温和"]').fill('语气温和，喜欢用“呢”“吧”，回复简短自然。');
  await page.locator('.ai-card-editor input[placeholder="例如：你好，旅行者。欢迎来到星塔。"]').fill('你好，旅行者。今天也辛苦了。');
  await page.locator('.ai-card-editor textarea[placeholder^="用“角色："]').fill('角色：今天也辛苦了。\n我：谢谢你。\n角色：不客气，要记得休息呢。');
  await page.locator('.ai-card-editor textarea[placeholder^="例如：不要提到"]').fill('称呼用户为“旅行者”，每次回复不超过三句。');
  await page.locator('.ai-card-editor .modal-btn.confirm').click();
  await page.waitForFunction(() => (document.querySelector('.ai-notice.success')?.textContent || '').includes('已保存'));
  console.log('first card saved:', await page.locator('.ai-notice.success').innerText());

  await page.locator('.ai-card-sidebar .invite-primary-btn').click();
  await page.locator('.ai-card-editor select').selectOption({ label: '希娅' });
  await page.locator('.ai-card-editor input[placeholder="例如：苍兰"]').fill('测试角色卡·希娅');
  await page.locator('.ai-card-editor textarea[placeholder^="例如：认真、礼貌"]').fill('活泼开朗，喜欢主动找话题。');
  await page.locator('.ai-card-editor .modal-btn.confirm').click();
  await page.waitForFunction(() => (document.querySelector('.ai-notice.success')?.textContent || '').includes('希娅'));
  console.log('cards after creating two:', await page.locator('.ai-card-item').count());
  await page.locator('.ai-card-editor .ai-prompt-preview summary').click();
  const promptPreview = await page.locator('.ai-card-editor .ai-prompt-preview pre').innerText();
  console.log('prompt preview contains role fields:', promptPreview.includes('希娅') && promptPreview.includes('活泼开朗'));

  await page.locator('.ai-card-sidebar .invite-secondary-btn', { hasText: '分享全部' }).click();
  await page.waitForSelector('.ai-share-modal');
  const shareCode = await page.locator('#ai-share-code').inputValue();
  console.log('share code generated:', shareCode.slice(0, 14) + '…', '| length:', shareCode.length);
  if (!shareCode.startsWith('HLCARDG1.') && !shareCode.startsWith('HLCARD1.')) throw new Error('invalid share code');
  await page.locator('.ai-share-modal .modal-btn.cancel').click();

  // 删除两张卡，再用分享码导入，验证编码往返
  for (let i = 0; i < 2; i += 1) {
    page.once('dialog', dialog => dialog.accept());
    await page.locator('.ai-card-editor .modal-btn.danger-btn').click();
    await page.waitForFunction(expected => document.querySelectorAll('.ai-card-item').length === expected, 2 - i - 1);
  }
  await page.waitForSelector('.ai-card-empty');
  await page.locator('.ai-card-sidebar .invite-secondary-btn', { hasText: '导入分享码' }).click();
  await page.waitForSelector('.ai-share-modal textarea[placeholder="粘贴角色卡分享码..."]');
  await page.locator('.ai-share-modal textarea[placeholder="粘贴角色卡分享码..."]').fill(shareCode);
  await page.locator('.ai-share-modal .modal-btn.confirm').click();
  await page.waitForFunction(() => document.querySelectorAll('.ai-card-item').length === 2);
  await page.waitForFunction(() => (document.querySelector('.ai-notice.success')?.textContent || '').includes('已导入 2 张角色卡'));
  console.log('imported cards:', await page.locator('.ai-card-item').count());
  await page.waitForTimeout(200);
  await shot('14_ai_cards.png');

  // ===== 3. 消息组创建 =====
  await tool('对话编辑').click();
  await page.waitForSelector('.contacts-panel');
  await page.locator('.contacts-tab', { hasText: '消息' }).click();
  await page.locator('.contacts-add-btn').click();
  await page.waitForSelector('.modal-overlay.show .modal-wide');
  const addModal = page.locator('.modal-overlay.show .modal-wide');
  await addModal.locator('.avatar-library-item').first().waitFor();
  console.log('group modal avatar library loaded:', await addModal.locator('.avatar-library-item').count());
  await addModal.locator('.avatar-library-search input').fill('苍兰');
  await addModal.locator('.avatar-library-item').first().click();
  await addModal.locator('input[placeholder="输入消息组名称..."]').fill('星塔测试小队');
  await addModal.locator('.initial-member-item').filter({ hasText: '苍兰' }).first().click();
  await addModal.locator('.initial-member-item').filter({ hasText: '希娅' }).first().click();
  console.log('selected initial members:', await addModal.locator('.initial-member-item.selected').count());
  await page.mouse.move(700, 70);
  await page.waitForTimeout(300);
  await shot('07_group_create.png');
  await addModal.getByRole('button', { name: '确认添加' }).click();
  await page.waitForFunction(() => (document.querySelector('.chat-header-info h3')?.textContent || '') === '星塔测试小队');
  await page.waitForFunction(() => (document.querySelector('.chat-header-info p')?.textContent || '').includes('2 位成员'));
  console.log('group created header:', await page.locator('.chat-header-info').innerText());
  await page.waitForTimeout(300);
  await shot('08_group_created.png');

  // ===== 3. 图片发送 =====
  const imageInput = page.locator('.chat-input-area input[type="file"]');
  await imageInput.setInputFiles(path.join(__dirname, '..', 'public', 'avatars', '苍兰.png'));
  await page.waitForSelector('.chat-messages img.chat-sent-image');
  await page.waitForFunction(() => {
    const image = document.querySelector('.chat-messages img.chat-sent-image');
    return !!image && image.complete && image.naturalWidth > 0;
  });
  console.log('local image message sent:', await page.locator('.chat-messages img.chat-sent-image').count());
  await page.waitForFunction(() => (document.querySelector('.contact-item.active .contact-preview')?.textContent || '').includes('【图片】'));
  console.log('contact preview after image:', await page.locator('.contact-item.active .contact-preview').innerText());

  // 粘贴图片
  const pastedPngBase64 = fs.readFileSync(path.join(__dirname, '..', 'public', 'background', 'LandMark_001.png')).toString('base64');
  await page.evaluate((base64) => {
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const file = new File([bytes], 'pasted.png', { type: 'image/png' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const event = new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true });
    document.querySelector('#messageInput').dispatchEvent(event);
  }, pastedPngBase64);
  await page.waitForFunction(() => document.querySelectorAll('.chat-messages img.chat-sent-image').length >= 2);
  console.log('pasted image sent, image count:', await page.locator('.chat-messages img.chat-sent-image').count());

  // 失效图片链接应显示占位而不是破图
  page.once('dialog', dialog => dialog.accept('http://127.0.0.1:4173/__missing_image__.png'));
  await page.locator('.input-tool-btn[title="通过图片链接插入"]').click();
  await page.waitForSelector('.chat-image-failed');
  console.log('broken image fallback:', await page.locator('.chat-image-failed').innerText());
  await page.mouse.move(700, 260);
  await page.waitForTimeout(300);
  await shot('09_image_sent.png');

  // ===== 4. 邀约模块 =====
  await tool('邀约').click();
  await page.waitForSelector('.invite-panel');
  await page.waitForFunction(() => !!document.querySelector('.invite-panel'));
  console.log('invite AI quick entry:', (await page.locator('.invite-ai-quick').innerText()).replace(/\n/g, ' | '));
  await page.locator('.invite-ai-quick-btn', { hasText: 'API 设置' }).click();
  await page.waitForSelector('.ai-panel .ai-section-card');
  await page.waitForFunction(() => (document.querySelector('.ai-tabs button.active')?.textContent || '').includes('API 设置'));
  await tool('邀约').click();
  await page.waitForSelector('.invite-panel');
  await page.locator('.invite-new-btn').click();
  await page.waitForSelector('.invite-preview-card');

  // 选择刚创建的角色
  const contactSelect = page.locator('.invite-section').first().locator('select');
  const customValue = await contactSelect.locator('option', { hasText: '自动化测试角色' }).getAttribute('value');
  await contactSelect.selectOption(customValue);
  console.log('invite AI quick configured buttons:', await page.locator('.invite-ai-quick-btn.configured').count());
  await page.locator('.invite-ai-btn', { hasText: 'AI 写邀约' }).click();
  await page.waitForFunction(() => {
    const input = document.querySelector('input[placeholder="给这次见面起一个名字"]');
    return !!input && input.value === 'AI 星光邀约';
  });
  console.log('AI invite draft title:', await page.locator('input[placeholder="给这次见面起一个名字"]').inputValue());
  console.log('AI invite draft message:', await page.locator('.invite-section textarea').inputValue());

  await page.locator('input[placeholder="给这次见面起一个名字"]').fill('星光下的甜品屋');
  const placeSelect = page.locator('.invite-form-grid .invite-field').nth(0).locator('select');
  await placeSelect.selectOption({ label: '甜品屋' });
  await page.locator('.invite-section textarea').fill('今天收工以后，要不要一起去甜品屋坐一会儿？听说新出的星莓蛋糕只有黄昏时分才供应。');
  await page.locator('input[placeholder="例：本周末 · 黄昏 18:30"]').fill('周六 · 黄昏 18:30');
  await page.locator('input[placeholder="好呀，那就说定了。我会准时到的。"]').fill('那就说好了，我会提前到门口等你。');
  await page.locator('.invite-ai-btn', { hasText: 'AI 写接受回复' }).click();
  await page.waitForFunction(() => {
    const input = document.querySelector('input[placeholder="好呀，那就说定了。我会准时到的。"]');
    return !!input && input.value.includes('（AI）好呀');
  });
  console.log('AI accept reply:', await page.locator('input[placeholder="好呀，那就说定了。我会准时到的。"]').inputValue());
  await page.locator('.invite-theme-chip-starlight').click();
  await page.getByRole('button', { name: '保存邀约' }).click();
  await page.waitForFunction(() => (document.querySelector('.invite-notice')?.textContent || '').includes('已保存'));
  console.log('invite save notice:', await page.locator('.invite-notice').innerText());
  console.log('invite card title:', await page.locator('.invite-card-title').innerText());
  await page.evaluate(() => {
    const body = document.querySelector('.invite-workspace-body');
    if (body) body.scrollTop = 0;
  });
  await page.waitForTimeout(300);
  await shot('02_invite_editor.png');
  await page.evaluate(() => {
    const body = document.querySelector('.invite-workspace-body');
    if (body) body.scrollTop = body.scrollHeight;
  });
  await page.waitForTimeout(300);
  await shot('02b_invite_editor_bottom.png');

  await page.locator('.invite-answer-btn.accept').click();
  await page.waitForFunction(() => (document.querySelector('.invite-notice')?.textContent || '').includes('已接受邀约'));
  console.log('invite accept notice:', await page.locator('.invite-notice').innerText());
  console.log('invite final text:', await page.locator('.invite-card-final').innerText());
  await shot('03_invite_accepted.png');

  // 查看写入的对话
  await page.locator('.invite-notice button').click();
  await page.waitForSelector('.chat-panel');
  console.log('chat header:', await page.locator('.chat-header-info h3').innerText());
  await page.waitForFunction(() => document.body.innerText.includes('我接受了邀约：星光下的甜品屋'));
  const chatText = await page.locator('.chat-messages').innerText();
  console.log('chat contains AI accept reply:', chatText.includes('（AI）好呀，我会准时到'));

  // ===== 3. 游戏表情 =====
  await page.locator('.input-tool-btn[title="表情"]').click();
  await page.waitForSelector('.emoji-picker');
  await page.locator('.emoji-picker-tabs button', { hasText: '游戏表情' }).click();
  await page.waitForSelector('.emoji-picker-grid.game-emojis .emoji-picker-item');
  const emojiCount = await page.locator('.emoji-picker-grid.game-emojis .emoji-picker-item').count();
  console.log('game emoji count:', emojiCount);
  await shot('04_emoji_picker.png');
  const messagesBefore = await page.locator('.chat-messages .message-row').count();
  await page.locator('.emoji-picker-grid.game-emojis .emoji-picker-item[title="大笑"]').click();
  await page.waitForFunction((count) => document.querySelectorAll('.chat-messages .message-row').length > count, messagesBefore);
  console.log('game emoji inserted:', await page.locator('.chat-messages img[src^="/game/emojis/"]').count());

  // ===== 4. 选项设置与自动播放 =====
  await tool('对话编辑').click();
  await page.waitForSelector('.contacts-panel');
  await page.locator('.contact-item').filter({ hasText: '苍兰' }).first().click();

  // 编辑已有选项：新增、上移、删除、设置自动选择与延迟
  await page.locator('.editor-choice .choice-edit-btn').click();
  await page.waitForSelector('.modal-overlay.show .choice-editor-modal');
  const choiceModal = page.locator('.modal-overlay.show .choice-editor-modal');
  console.log('choice editor title:', await choiceModal.locator('h3').innerText());
  await choiceModal.locator('.choice-add-option-btn').click();
  const optionRows = choiceModal.locator('.choice-option-editor-row');
  console.log('option rows after add:', await optionRows.count());
  await optionRows.last().locator('input').fill('测试新选项');
  await optionRows.last().locator('button[title="上移"]').click();
  console.log('options after move:', (await optionRows.locator('input').evaluateAll(inputs => inputs.map(input => input.value))).join(' / '));
  await optionRows.nth(2).locator('button[title="删除选项"]').click();
  console.log('options after delete:', (await optionRows.locator('input').evaluateAll(inputs => inputs.map(input => input.value))).join(' / '));
  await choiceModal.locator('.choice-auto-settings select').selectOption('0');
  await choiceModal.locator('.choice-delay-field input').fill('0.5');
  await page.waitForTimeout(200);
  await shot('10_choice_editor.png');
  await choiceModal.getByRole('button', { name: '保存选项' }).click();
  await page.waitForFunction(() => (document.querySelector('.editor-choice .choice-auto-badge')?.textContent || '').includes('坦诚相告'));
  console.log('choice auto badge:', await page.locator('.editor-choice .choice-auto-badge').innerText());

  // 自动选择播放
  await tool('预览播放').click();
  await page.waitForSelector('.preview-panel');
  console.log('preview active:', await page.locator('.chat-header-info h3').innerText());
  await page.locator('.preview-speed-btn', { hasText: '2x' }).click();
  await page.waitForFunction(
    () => (document.querySelector('.preview-header .chat-header-info p')?.textContent || '').includes('播放完毕'),
    undefined,
    { timeout: 15000 },
  );
  console.log('auto-select playback finished:', await page.locator('.preview-header .chat-header-info p').innerText());
  // 播放完成后，点按其他选项应当立即生效
  await page.locator('.preview-messages .choice-option', { hasText: '含糊其辞' }).click();
  await page.waitForFunction(() => (document.querySelector('.preview-messages .choice-confirm-note')?.textContent || '').includes('含糊其辞'));
  console.log('idle tap selected:', await page.locator('.preview-messages .choice-confirm-note').innerText());

  // 改回“等待点击”，验证手动选择与进度控制
  await tool('对话编辑').click();
  await page.waitForSelector('.contacts-panel');
  await page.locator('.contact-item').filter({ hasText: '苍兰' }).first().click();
  await page.locator('.editor-choice .choice-edit-btn').click();
  await page.waitForSelector('.modal-overlay.show .choice-editor-modal');
  await page.locator('.modal-overlay.show .choice-editor-modal .choice-auto-settings select').selectOption('manual');
  await page.locator('.modal-overlay.show .choice-editor-modal').getByRole('button', { name: '保存选项' }).click();

  await tool('预览播放').click();
  await page.waitForSelector('.preview-panel');
  await page.locator('.preview-speed-btn', { hasText: '2x' }).click();
  await page.waitForFunction(
    () => (document.querySelector('.preview-header .chat-header-info p')?.textContent || '').includes('等待你的选择'),
    undefined,
    { timeout: 15000 },
  );
  await page.waitForTimeout(700);
  console.log('preview status at choice:', await page.locator('.preview-header .chat-header-info p').innerText());
  const enabledChoices = await page.locator('.preview-messages .choice-option:not([disabled])').count();
  console.log('enabled choice options:', enabledChoices);
  await shot('05_preview_choice.png');
  await page.locator('.preview-messages .choice-option', { hasText: '坦诚相告' }).click();
  await page.waitForFunction(
    () => (document.querySelector('.preview-header .chat-header-info p')?.textContent || '').includes('播放完毕'),
    undefined,
    { timeout: 8000 },
  );
  console.log('preview status end:', await page.locator('.preview-header .chat-header-info p').innerText());
  console.log('speed active count:', await page.locator('.preview-speed-btn.active').count(), await page.locator('.preview-speed-btn.active').innerText());

  // 上一条、进度条跳转、继续播放
  await page.locator('.preview-control-btn.step[title="上一条（←）"]').click();
  await page.waitForFunction(() => (document.querySelector('.preview-header .chat-header-info p')?.textContent || '').includes('已暂停 · 5/6'));
  console.log('step back status:', await page.locator('.preview-header .chat-header-info p').innerText());
  await page.locator('.preview-seek-input').fill('3');
  await page.waitForFunction(() => (document.querySelector('.preview-header .chat-header-info p')?.textContent || '').includes('已暂停 · 3/6'));
  console.log('seek status:', await page.locator('.preview-header .chat-header-info p').innerText());
  await page.locator('.preview-control-btn[title="继续（空格）"]').click();
  await page.waitForFunction(
    () => (document.querySelector('.preview-header .chat-header-info p')?.textContent || '').includes('播放完毕'),
    undefined,
    { timeout: 8000 },
  );
  await page.waitForTimeout(500);
  await shot('06_preview_finished.png');

  // ===== 5. 仅写入对话（不立即接受） =====
  await tool('邀约').click();
  await page.waitForSelector('.invite-panel');
  await page.locator('.invite-new-btn').click();
  await page.waitForSelector('.invite-preview-card');
  await page.locator('.invite-section').first().locator('select').selectOption({ label: '苍兰' });
  await page.locator('input[placeholder="给这次见面起一个名字"]').fill('海边的约定');
  await page.getByRole('button', { name: '写入对话' }).click();
  await page.waitForFunction(() => (document.querySelector('.invite-notice')?.textContent || '').includes('邀约已写入对话'));
  console.log('send to chat notice:', await page.locator('.invite-notice').innerText());
  console.log('pending status:', await page.locator('.invite-card-top .invite-status-pill').innerText());
  await page.locator('.invite-ai-toggle input').check();
  await page.locator('.invite-answer-btn.accept').click();
  await page.waitForFunction(() => (document.querySelector('.invite-notice')?.textContent || '').includes('AI 回复已写入对话'));
  console.log('AI auto reply notice:', await page.locator('.invite-notice').innerText());
  await page.locator('.invite-notice button').click();
  await page.waitForSelector('.chat-panel');
  await page.waitForFunction(() => document.body.innerText.includes('（AI）好呀，我会准时到'));
  console.log('AI auto reply in chat:', (await page.locator('.chat-messages').innerText()).includes('（AI）好呀，我会准时到'));

  // ===== 6. 项目导出 =====
  await tool('导出项目').click();
  await page.waitForSelector('.export-panel');
  await page.waitForSelector('.export-stat');
  console.log('export stats:', (await page.locator('.export-stats').innerText()).replace(/\n/g, ' | '));
  await page.mouse.move(720, 60);
  await page.waitForTimeout(300);
  await shot('11_export_panel.png');

  // .ssp 工程导出
  let downloadPromise = page.waitForEvent('download');
  await page.locator('.export-btn', { hasText: '导出 .ssp' }).click();
  let download = await downloadPromise;
  const sspPath = path.join(OUT, download.suggestedFilename());
  await download.saveAs(sspPath);
  const exportedProject = JSON.parse(fs.readFileSync(sspPath, 'utf8'));
  console.log('ssp export:', download.suggestedFilename(), '| contacts:', exportedProject.contacts.length, '| invitations:', exportedProject.invitations.length);
  if (!Array.isArray(exportedProject.contacts) || !Array.isArray(exportedProject.invitations)) throw new Error('ssp export invalid');
  await page.waitForFunction(() => document.querySelector('.export-notice.success') !== null);

  // Markdown 剧本导出
  downloadPromise = page.waitForEvent('download');
  await page.locator('.export-btn', { hasText: '导出 Markdown' }).click();
  download = await downloadPromise;
  const mdPath = path.join(OUT, download.suggestedFilename());
  await download.saveAs(mdPath);
  const markdown = fs.readFileSync(mdPath, 'utf8');
  console.log('markdown export:', download.suggestedFilename(), '| chars:', markdown.length, '| has custom role:', markdown.includes('自动化测试角色'), '| has choice:', markdown.includes('坦诚相告'));
  if (!markdown.includes('# 心链 Heart Link') || !markdown.includes('自动化测试角色')) throw new Error('markdown export content invalid');

  // 离线 HTML 导出
  downloadPromise = page.waitForEvent('download');
  await page.locator('.export-btn', { hasText: '导出离线网页' }).click();
  download = await downloadPromise;
  const htmlPath = path.join(OUT, download.suggestedFilename());
  await download.saveAs(htmlPath);
  const html = fs.readFileSync(htmlPath, 'utf8');
  console.log('html export:', download.suggestedFilename(), '| bytes:', html.length, '| inlined images:', (html.match(/data:image\//g) || []).length);
  if (!html.includes('__HEARTLINK_EXPORT__') || !html.includes('data:image/')) throw new Error('html export invalid');
  await page.waitForFunction(() => (document.querySelector('.export-notice.success')?.textContent || '').includes('离线网页已生成'));

  // 打开导出的离线 HTML 检查播放、选项、图片和邀约
  const viewer = await context.newPage();
  const viewerErrors = [];
  viewer.on('pageerror', error => viewerErrors.push(error.message));
  await viewer.goto(pathToFileURL(htmlPath).toString(), { waitUntil: 'load' });
  await viewer.waitForSelector('.side-item');
  console.log('offline viewer title:', await viewer.title(), '| header:', await viewer.locator('#headerName').innerText());
  console.log('offline viewer messages:', await viewer.locator('#messages .row').count(), '| choices:', await viewer.locator('.choice-opt').count());
  await viewer.locator('.choice-opt', { hasText: '坦诚相告' }).click();
  await viewer.waitForFunction(() => (document.querySelector('.choice-done')?.textContent || '').includes('坦诚相告'));
  console.log('offline viewer choice works:', await viewer.locator('.choice-done').innerText());
  await viewer.locator('.side-item', { hasText: '星塔测试小队' }).click();
  await viewer.waitForFunction(() => !!document.querySelector('.bubble img'));
  await viewer.waitForFunction(() => {
    const images = [...document.querySelectorAll('.bubble img')];
    return images.length > 0 && images.every(image => image.complete && image.naturalWidth > 0);
  });
  console.log('offline viewer images loaded:', await viewer.locator('.bubble img').count(), '| fallback:', await viewer.locator('.img-failed').count());
  await viewer.waitForTimeout(500);
  await viewer.screenshot({ path: path.join(OUT, '12_offline_viewer_chat.png') });
  await viewer.locator('#inviteTab').click();
  await viewer.waitForSelector('.invite-card');
  console.log('offline viewer invitation:', await viewer.locator('.invite-card h2').innerText());
  await viewer.screenshot({ path: path.join(OUT, '13_offline_viewer_invite.png') });
  if (viewerErrors.length) throw new Error('offline viewer errors: ' + viewerErrors.join('; '));
  await viewer.close();

  // ===== 7. 游戏背景库 =====
  await tool('设置').click();
  await page.waitForSelector('.settings-bg-library');
  const sceneBgCount = await page.locator('.settings-bg-grid.scenes .settings-bg-card').count();
  const landmarkBgCount = await page.locator('.settings-bg-grid.landmarks .settings-bg-card').count();
  console.log('background library:', sceneBgCount, 'scenes |', landmarkBgCount, 'landmarks');
  if (sceneBgCount !== 9 || landmarkBgCount !== 20) throw new Error('游戏背景库数量不正确');
  await page.locator('.settings-bg-grid.scenes .settings-bg-card', { hasText: '洞窟' }).click();
  await page.waitForFunction(() => {
    const element = document.querySelector('.app-background');
    return !!element && window.getComputedStyle(element).backgroundImage.includes('scenes/cavern.jpg');
  });
  console.log('selected scene background:', await page.locator('.settings-input').first().inputValue());
  await page.locator('.settings-bg-library').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await shot('15_background_library.png');
  await page.locator('.settings-bg-grid.landmarks .settings-bg-card', { hasText: '甜品屋' }).click();
  console.log('selected landmark background:', await page.locator('.settings-input').first().inputValue());

  if (errors.length) {
    console.error('BROWSER ERRORS:');
    for (const error of errors) console.error(' -', error);
    process.exitCode = 1;
  } else {
    console.log('ALL E2E CHECKS PASSED');
  }
  await browser.close();
})().catch((error) => {
  console.error('E2E FAILED:', error);
  process.exit(1);
});
