/**
 * 评论轻量渲染（转义 + 链接化）的单测
 */
import { renderCommentHtml, safeExternalHref } from "./comment-text";

describe("renderCommentHtml", () => {
  it("转义 HTML 注入向量", () => {
    const html = renderCommentHtml('<script>alert("x")</script>');
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
  });

  it("http(s) 链接自动加 <a>", () => {
    expect(renderCommentHtml("看 https://example.com/a 即可")).toBe(
      '看 <a href="https://example.com/a" target="_blank" rel="noopener noreferrer nofollow">https://example.com/a</a> 即可'
    );
    expect(renderCommentHtml("http://a.b")).toContain('href="http://a.b"');
  });

  it("javascript: 等伪协议不生成链接", () => {
    const html = renderCommentHtml("javascript:alert(1)");
    expect(html).not.toContain("<a ");
  });

  it("句尾标点与转义实体不粘进链接", () => {
    const html = renderCommentHtml('见"利用 https://x.com/a。"一节的示例');
    expect(html).toContain('href="https://x.com/a"');
    expect(html).toContain("</a>。");
    expect(html).not.toContain('href="https://x.com/a。"');
  });

  it("换行转 <br>，转义先于链接化", () => {
    expect(renderCommentHtml("a\nb")).toBe("a<br>b");
    expect(renderCommentHtml("<b>bold</b>")).toContain("&lt;b&gt;bold&lt;/b&gt;");
  });
});

describe("safeExternalHref", () => {
  it("放行 http/https 并规范化", () => {
    expect(safeExternalHref("https://example.com/x")).toBe("https://example.com/x");
    expect(safeExternalHref("http://example.com")).toBe("http://example.com/");
  });

  it("拒绝伪协议与非法输入", () => {
    expect(safeExternalHref("javascript:alert(1)")).toBeNull();
    expect(safeExternalHref("data:text/html,<script>")).toBeNull();
    expect(safeExternalHref("not a url")).toBeNull();
  });
});
