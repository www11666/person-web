/**
 * 评论富文本轻量渲染：HTML 转义 → URL 自动链接 → 换行成 <br>。
 * 评论是短文本，不值得为它把 react-markdown + rehype-highlight 整条 unified
 * 生态拖进客户端 bundle；先整体转义再叠加 http(s) 白名单式链接化，
 * 注入面不宽于原先的 rehype-sanitize 白名单。
 */

const ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "`": "&#96;",
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"'`]/g, (ch) => ESCAPE_MAP[ch]);
}

/** 链接化时把粘在尾巴上的转义实体/标点挪出 <a>（如句尾句号、引号收尾） */
function trimTrailingJunk(token: string): { url: string; junk: string } {
  const trailing = /(?:&\w+;|[),.;:!?…，。；：！？、）])$/;
  let url = token;
  let junk = "";
  for (let m = url.match(trailing); m; m = url.match(trailing)) {
    junk = m[0] + junk;
    url = url.slice(0, -m[0].length);
  }
  return { url, junk };
}

/** 输出可直接进 dangerouslySetInnerHTML 的 HTML（文本已转义，仅生成 <a> 一种标签） */
export function renderCommentHtml(text: string): string {
  const escaped = escapeHtml(text);
  // 链接匹配排除 CJK 统义表意文字与全角/CJK 标点：「看https://x.com/a的文章」
  // 不应把「的文章」吞进链接；URL 主体按惯例只收 ASCII 可见字符
  const linked = escaped.replace(/https?:\/\/[^\s一-鿿　-〿＀-￯]+/g, (token) => {
    const { url, junk } = trimTrailingJunk(token);
    if (!url) return token;
    return `<a href="${url}" target="_blank" rel="noopener noreferrer nofollow">${url}</a>${junk}`;
  });
  return linked.replace(/\r?\n/g, "<br>");
}

/** 外链白名单化：仅 http/https 返回规范化 href，其余返回 null（防御历史脏数据） */
export function safeExternalHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}
