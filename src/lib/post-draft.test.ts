import { postDraftKey, readPostDraft } from "./post-draft";

const values = {
  title: "", slug: "", content: "还没有写完的想法", categoryId: "",
  type: "POST", status: "DRAFT", tagIds: [], publishedAt: null,
};

describe("本机文章备份", () => {
  it("保留尚未填写标题和分类的内容", () => {
    const raw = JSON.stringify({ version: 1, savedAt: "2026-12-25T12:00:00.000Z", values });
    expect(readPostDraft(raw)?.values).toEqual(values);
  });

  it("隔离不同账号、内容类型和文章的备份", () => {
    const keys = [
      postDraftKey("owner", "POST"), postDraftKey("guest", "POST"),
      postDraftKey("owner", "ESSAY"), postDraftKey("owner", "POST", "existing"),
    ];
    expect(new Set(keys).size).toBe(4);
  });

  it.each([null, "{broken", "null", JSON.stringify({ version: 2 }), JSON.stringify({ version: 1, savedAt: "invalid", values })])("忽略损坏或版本不兼容的备份 %s", (raw) => {
    expect(readPostDraft(raw)).toBeNull();
  });
});
