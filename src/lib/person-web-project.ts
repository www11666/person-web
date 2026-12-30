export const PERSON_WEB_OWNER = "huangshiqi";
export const PERSON_WEB_TITLE = "person-web";

const personWebDetails = `我用这个站整理作品、写技术随笔，也记录生活。从访客看到的首页，到自己每天用的发布后台，我都按实际使用场景设计和开发。

## 首页 · 先认识我，再看作品

[![person-web 首页的个人名片、粒子轨道和作品入口](/projects/person-web/home.jpg)](/projects/person-web/home.jpg)

把方向、简介、作品入口放在一屏内。粒子轨道集中在留白处，壁纸和内容之间加了独立的阅读底层。

## 我做了什么

我把个人名片、项目、文章和影像组织在同一个站点里。读者可以先从首页浏览代表作，再去归档按年份或关键词找文章。

后台管理文章、杂谈、照片、项目和壁纸。我把创作入口和待处理事项集中到工作台，减少在多个管理页之间来回切换。

## 设计亮点

### 归档 · 让旧内容容易找到

[![归档页面，顶部是标题搜索和年份筛选，下方的文章按年份排列](/projects/person-web/archive.jpg)](/projects/person-web/archive.jpg)

用标题搜索和年份筛选组合查找。列表突出标题，把日期放到右侧，整行打开文章。

### 后台 · 把发布变成日常

[![深蓝灰色后台工作台，首屏显示发布快捷入口、草稿、待办和最近更新](/projects/person-web/dashboard.jpg)](/projects/person-web/dashboard.jpg)

把继续写草稿、最近更新和待审评论放到首屏。编辑器支持 Markdown 预览、本机备份和快捷保存。`;

export function projectDetails(username: string, project: { title: string; details: string }) {
  if (!project.details.trim() && username === PERSON_WEB_OWNER && project.title === PERSON_WEB_TITLE) {
    return personWebDetails;
  }
  return project.details;
}
