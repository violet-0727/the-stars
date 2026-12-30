import React, { useState } from 'react';
import { ProjectData } from '../types';
import { buildExportFileName, buildOfflineHtml, buildProjectMarkdown, getProjectStats } from '../export/projectExport';
import { isNativeAndroid } from '../platform/nativeHost';
import { shareUtf8FileAndroid } from '../platform/androidProjectFile';

interface ExportPanelProps {
  projectData: ProjectData;
}

type ExportKind = 'ssp' | 'html' | 'md';
type NoticeType = 'success' | 'error' | 'info';

interface Notice {
  type: NoticeType;
  message: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

async function saveExportFile(
  fileName: string,
  content: string,
  mime: string,
  filterName: string,
  extensions: string[],
): Promise<string | null> {
  if (window.electronAPI?.exportFile) {
    return window.electronAPI.exportFile({ fileName, content, filterName, extensions });
  }
  if (isNativeAndroid()) {
    await shareUtf8FileAndroid(fileName, content);
    return fileName;
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
  return fileName;
}

export default function ExportPanel({ projectData }: ExportPanelProps) {
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const stats = getProjectStats(projectData);

  const describeResult = (result: string | null, requestedName: string) => {
    if (result === null) {
      setNotice({ type: 'info', message: '已取消导出。' });
      return;
    }
    setNotice({
      type: 'success',
      message: result === requestedName ? `已导出「${requestedName}」。` : `已导出到：${result}`,
    });
  };

  const exportSsp = async () => {
    setBusy('ssp');
    setNotice(null);
    try {
      const fileName = buildExportFileName('heartlink_project', 'ssp');
      const content = JSON.stringify(projectData, null, 2);
      let result: string | null;
      if (!window.electronAPI?.exportFile && window.electronAPI?.saveProject) {
        // 兼容旧版 preload：仍走原来的保存对话框
        result = await window.electronAPI.saveProject(projectData);
        if (result === null) {
          setNotice({ type: 'info', message: '已取消导出。' });
          return;
        }
        setNotice({ type: 'success', message: `已导出到：${result}` });
        return;
      }
      result = await saveExportFile(fileName, content, 'application/json;charset=utf-8', 'Heart Link Project', ['ssp']);
      describeResult(result, fileName);
    } catch (error) {
      console.error('[Heart Link] 导出工程失败', error);
      setNotice({ type: 'error', message: '导出工程失败，请重试。' });
    } finally {
      setBusy(null);
    }
  };

  const exportHtml = async () => {
    if (stats.contacts === 0 && stats.invitations === 0) {
      setNotice({ type: 'error', message: '项目里还没有可导出的角色或邀约。' });
      return;
    }
    setBusy('html');
    setNotice(null);
    try {
      const html = await buildOfflineHtml(projectData);
      const fileName = buildExportFileName('heartlink_story', 'html');
      const result = await saveExportFile(
        fileName,
        html,
        'text/html;charset=utf-8',
        'Heart Link 离线网页',
        ['html', 'htm'],
      );
      if (result !== null) {
        setNotice({ type: 'success', message: `离线网页已生成（${formatBytes(new Blob([html]).size)}）${result === fileName ? `：${fileName}` : `：${result}`}` });
      } else {
        describeResult(result, fileName);
      }
    } catch (error) {
      console.error('[Heart Link] 导出离线网页失败', error);
      setNotice({ type: 'error', message: '生成离线网页失败，请重试。' });
    } finally {
      setBusy(null);
    }
  };

  const exportMarkdown = async () => {
    setBusy('md');
    setNotice(null);
    try {
      const content = buildProjectMarkdown(projectData);
      const fileName = buildExportFileName('heartlink_script', 'md');
      const result = await saveExportFile(
        fileName,
        content,
        'text/markdown;charset=utf-8',
        'Markdown 剧本',
        ['md', 'markdown'],
      );
      if (result !== null) {
        setNotice({ type: 'success', message: `剧本已生成（${formatBytes(new Blob([content]).size)}）${result === fileName ? `：${fileName}` : `：${result}`}` });
      } else {
        describeResult(result, fileName);
      }
    } catch (error) {
      console.error('[Heart Link] 导出剧本失败', error);
      setNotice({ type: 'error', message: '生成剧本失败，请重试。' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="export-panel">
      <div className="export-content">
        <div className="export-header">
          <span className="export-header-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
          </span>
          <div>
            <h2>导出项目</h2>
            <p>把当前工程导出为可分享的文件。所有导出都在本地生成，不会上传到任何服务器。</p>
          </div>
        </div>

        <div className="export-body">
          <div className="export-stats">
            <div className="export-stat">
              <strong>{stats.messageContacts + stats.groups}</strong>
              <span>对话角色</span>
              <small>{stats.customCharacters} 位自定义 / {stats.groups} 个消息组</small>
            </div>
            <div className="export-stat">
              <strong>{stats.messages}</strong>
              <span>条消息</span>
              <small>{stats.imageMessages} 条图片消息</small>
            </div>
            <div className="export-stat">
              <strong>{stats.choices}</strong>
              <span>个选项分支</span>
              <small>{stats.autoChoices} 个设置了自动选择</small>
            </div>
            <div className="export-stat">
              <strong>{stats.invitations}</strong>
              <span>条邀约</span>
              <small>包含接受 / 婉拒状态</small>
            </div>
          </div>

          {notice && (
            <div className={`export-notice ${notice.type}`}>
              <span>{notice.message}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="关闭提示">×</button>
            </div>
          )}

          <section className="export-section">
            <div className="export-section-head">
              <div className="export-format-icon ssp">.ssp</div>
              <div>
                <h3>Heart Link 工程文件</h3>
                <p>保留全部角色、对话、选项设置、邀约与上传图片，是最完整的可继续编辑备份。</p>
              </div>
              <span className="export-format-tag">可重新打开编辑</span>
            </div>
            <div className="export-format-row">
              <div className="export-format-info">
                <strong>heartlink_project_时间戳.ssp</strong>
                <span>Heart Link Project · JSON 工程格式 · 与「保存 / 打开工程」完全兼容</span>
              </div>
              <button type="button" className="export-btn primary" onClick={exportSsp} disabled={busy !== null}>
                {busy === 'ssp' ? '正在导出…' : '导出 .ssp'}
              </button>
            </div>
          </section>

          <section className="export-section">
            <div className="export-section-head">
              <div className="export-format-icon html">HTML</div>
              <div>
                <h3>离线可播放网页</h3>
                <p>单个 HTML 文件，双击即可在浏览器中阅读；保留对话播放、点按选项、进度跳转和邀约卡片。</p>
              </div>
              <span className="export-format-tag">推荐分享</span>
            </div>
            <div className="export-format-row">
              <div className="export-format-info">
                <strong>heartlink_story_时间戳.html</strong>
                <span>自动内嵌站内头像、表情和聊天图片；外部图片链接仍需联网</span>
              </div>
              <button type="button" className="export-btn primary" onClick={exportHtml} disabled={busy !== null}>
                {busy === 'html' ? '正在打包资源…' : '导出离线网页'}
              </button>
            </div>
          </section>

          <section className="export-section">
            <div className="export-section-head">
              <div className="export-format-icon md">MD</div>
              <div>
                <h3>剧本文本</h3>
                <p>把全部对话整理成 Markdown 文稿，适合在笔记软件中阅读、校对或继续改编。</p>
              </div>
              <span className="export-format-tag">纯文本</span>
            </div>
            <div className="export-format-row">
              <div className="export-format-info">
                <strong>heartlink_script_时间戳.md</strong>
                <span>包含角色资料、旁白、消息、选项与邀约；图片以 [表情] / [图片] 标记</span>
              </div>
              <button type="button" className="export-btn" onClick={exportMarkdown} disabled={busy !== null}>
                {busy === 'md' ? '正在整理剧本…' : '导出 Markdown'}
              </button>
            </div>
          </section>

          <div className="export-tip">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="13"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>提示：离线网页会内嵌工程内的上传图片和站内资源；如果聊天中引用了网络图片链接，离线查看时仍需要联网。旧版 .ssp 工程也可以直接导出。</span>
          </div>
        </div>
      </div>
    </div>
  );
}
