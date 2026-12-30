/* eslint-disable no-console */
const path = require('path');
const fs = require('fs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  const playwrightPath = path.join(process.env.TEMP || '', 'heartlink-pw', 'node_modules', 'playwright');
  ({ chromium } = require(playwrightPath));
}

const BASE = process.env.HEARTLINK_URL || 'http://127.0.0.1:4173/';
const OUT = path.join(__dirname, 'test_out');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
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
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, name), fullPage: false });
    console.log('screenshot', name);
  };
  const assertNoOverflow = async (label) => {
    const metrics = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      titlebarControls: getComputedStyle(document.querySelector('.titlebar-controls') || document.body).display,
      toolbarBottom: document.querySelector('.toolbar')?.getBoundingClientRect().bottom || 0,
      toolbarTop: document.querySelector('.toolbar')?.getBoundingClientRect().top || 0,
      toolbarRows: getComputedStyle(document.querySelector('.toolbar') || document.body).flexDirection,
    }));
    console.log(label, 'layout:', JSON.stringify(metrics));
    if (metrics.scrollWidth > metrics.innerWidth + 1 || metrics.bodyScrollWidth > metrics.innerWidth + 1) {
      throw new Error(`${label}: 页面出现横向溢出 ${metrics.scrollWidth}/${metrics.bodyScrollWidth} > ${metrics.innerWidth}`);
    }
    if (metrics.titlebarControls !== 'none') {
      throw new Error(`${label}: 移动端不应显示桌面窗口控制按钮`);
    }
    if (metrics.toolbarBottom < 800 || metrics.toolbarTop < 700) {
      throw new Error(`${label}: 底部工具栏没有固定在屏幕底部`);
    }
    return metrics;
  };

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.toolbar-btn');
  await page.waitForSelector('.contacts-panel');
  await assertNoOverflow('contacts');
  await shot('m01_contacts.png');

  // 频道公告：移动端单列
  await page.locator('.contacts-tab', { hasText: '频道' }).click();
  await page.locator('.contact-item', { hasText: '公告频道' }).click();
  await page.waitForSelector('.announcement-list');
  const announcementLayout = await page.locator('.announcement-card').first().boundingBox();
  console.log('mobile announcement card:', announcementLayout);
  await assertNoOverflow('announcements');
  await shot('m02_announcements.png');
  await page.locator('.chat-mobile-back').click();
  await page.waitForFunction(() => !document.querySelector('.chat-panel-container')?.classList.contains('has-active-chat'));

  // 私信：进入聊天页、发送消息、返回列表
  await page.locator('.contacts-tab', { hasText: '私信' }).click();
  await page.locator('.contact-item', { hasText: '苍兰' }).first().click();
  await page.waitForFunction(() => document.querySelector('.chat-panel-container')?.classList.contains('has-active-chat'));
  const chatVisible = await page.locator('.chat-panel').isVisible();
  const contactsVisible = await page.locator('.contacts-panel').isVisible();
  console.log('mobile chat view:', { chatVisible, contactsVisible });
  if (!chatVisible || contactsVisible) throw new Error('移动端聊天页应只显示对话');
  await page.locator('#messageInput').fill('移动端界面测试消息');
  await page.locator('.send-btn').click();
  await page.waitForFunction(() => (document.querySelector('.chat-messages')?.innerText || '').includes('移动端界面测试消息'));
  console.log('mobile chat send works');
  await page.waitForTimeout(350);
  await assertNoOverflow('chat');
  await shot('m03_chat.png');
  await page.locator('.chat-mobile-back').click();
  await page.waitForFunction(() => !document.querySelector('.chat-panel-container')?.classList.contains('has-active-chat'));
  await shot('m04_contacts_back.png');

  // 自定义角色
  await tool('自定义角色').click();
  await page.waitForSelector('.character-editor-solo');
  await page.waitForSelector('.character-editor-solo .avatar-library-item');
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('.character-editor-solo .avatar-library-item img')].slice(0, 12);
    return images.length > 0 && images.every(image => image.complete && image.naturalWidth > 0);
  });
  await page.waitForTimeout(200);
  await assertNoOverflow('character');
  await shot('m05_character.png');

  // 邀约列表与编辑页
  await tool('邀约').click();
  await page.waitForSelector('.invite-panel');
  await assertNoOverflow('invite-list');
  await shot('m06_invite_list.png');
  await page.locator('.invite-new-btn').click();
  await page.waitForSelector('.invite-panel.invite-mobile-open .invite-workspace');
  const inviteSidebarVisible = await page.locator('.invite-sidebar').isVisible();
  console.log('mobile invite editor opens full width; sidebar visible:', inviteSidebarVisible);
  if (inviteSidebarVisible) throw new Error('移动端编辑邀约时应隐藏列表侧栏');
  await assertNoOverflow('invite-editor');
  await shot('m07_invite_editor.png');
  await page.locator('.invite-mobile-back').click();
  await page.waitForFunction(() => !document.querySelector('.invite-panel')?.classList.contains('invite-mobile-open'));

  // 导出中心
  await tool('导出项目').click();
  await page.waitForSelector('.export-panel');
  await assertNoOverflow('export');
  await shot('m08_export.png');

  // 设置与背景库
  await tool('设置').click();
  await page.waitForSelector('.settings-bg-library');
  await assertNoOverflow('settings');
  await shot('m09_settings.png');
  await page.locator('.settings-bg-library').scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  await shot('m10_background_library.png');

  // AI 与角色卡
  await page.locator('.titlebar-ai-btn').first().click();
  await page.waitForSelector('.ai-panel');
  await assertNoOverflow('ai-api');
  await shot('m11_ai_api.png');
  await page.locator('.ai-tabs button', { hasText: '角色卡' }).click();
  await page.waitForSelector('.ai-cards-layout');
  const aiSidebarVisible = await page.locator('.ai-card-sidebar').isVisible();
  const aiEditorVisible = await page.locator('.ai-card-editor').isVisible();
  console.log('mobile AI cards layout:', { aiSidebarVisible, aiEditorVisible });
  await page.locator('.ai-card-actions .invite-primary-btn').click();
  await page.waitForSelector('.ai-card-editor select');
  await page.locator('.ai-card-editor input[placeholder="例如：苍兰"]').fill('移动端角色卡');
  await page.locator('.ai-card-editor input[placeholder="例如：万送屋信使"]').fill('星塔测试员');
  await page.locator('.ai-card-editor textarea[placeholder^="例如：认真、礼貌"]').fill('温柔可靠，适合在手机上测试角色卡布局。');
  await page.locator('.ai-card-editor .modal-btn.confirm').click();
  await page.waitForFunction(() => (document.querySelector('.ai-notice.success')?.textContent || '').includes('已保存'));
  await page.locator('.ai-body.cards-mode').evaluate((el) => el.scrollTo(0, 0));
  await assertNoOverflow('ai-cards');
  await shot('m12_ai_cards.png');

  // 预览和聊天截取（使用刚才选中的角色）
  await tool('对话编辑').click();
  await page.waitForSelector('.chat-panel-container');
  if (!(await page.locator('.chat-panel-container').evaluate(el => el.classList.contains('has-active-chat')))) {
    await page.locator('.contacts-tab', { hasText: '私信' }).click();
    await page.locator('.contact-item', { hasText: '苍兰' }).first().click();
    await page.waitForSelector('.chat-panel-container.has-active-chat .chat-panel');
  }
  await tool('预览播放').click();
  await page.waitForSelector('.preview-panel');
  await assertNoOverflow('preview');
  await page.waitForTimeout(400);
  await shot('m13_preview.png');
  await tool('聊天截取').click();
  await page.waitForSelector('.screenshot-panel');
  await assertNoOverflow('screenshot');
  await shot('m14_screenshot.png');

  // 添加消息组弹窗
  await tool('对话编辑').click();
  await page.waitForSelector('.chat-panel-container');
  if (await page.locator('.chat-panel-container').evaluate(el => el.classList.contains('has-active-chat'))) {
    await page.locator('.chat-mobile-back').click();
    await page.waitForFunction(() => !document.querySelector('.chat-panel-container')?.classList.contains('has-active-chat'));
  }
  await page.waitForSelector('.contacts-panel');
  await page.locator('.contacts-tab', { hasText: '消息' }).click();
  await page.locator('.contacts-add-btn').click();
  await page.waitForSelector('.modal-overlay.show .modal-wide');
  const modalBox = await page.locator('.modal-overlay.show .modal-wide').boundingBox();
  console.log('mobile modal box:', modalBox);
  if (!modalBox || modalBox.x < 0 || modalBox.x + modalBox.width > 391) {
    throw new Error('移动端弹窗超出屏幕宽度');
  }
  await assertNoOverflow('add-group-modal');
  await shot('m15_add_group_modal.png');
  await page.locator('.modal-overlay.show .modal-btn.cancel').click();

  if (errors.length) {
    console.error('BROWSER ERRORS:');
    for (const error of errors) console.error(' -', error);
    process.exitCode = 1;
  } else {
    console.log('MOBILE E2E CHECKS PASSED');
  }
  await browser.close();
})().catch((error) => {
  console.error('MOBILE E2E FAILED:', error);
  process.exit(1);
});
