# TeamFlow 🌸 团队日程工作台

一个为**内容创作团队**打造的轻量级日程协作工具。纯前端实现（HTML + CSS + 原生 JS，零构建、零依赖安装），连接 Supabase 后即可多人实时共享日程。

## ✨ 功能特性

- **📍 总览视图** — 按周展示每位成员的任务日历，细分为上午 / 下午 / 晚上三个时段，支持上下滚动查看全部日程
- **📊 流水线总览** — 甘特图视图，直观展示多项目并行进度与依赖关系
- **📈 数据分析** — 任务完成率、成员工作量统计、项目进度汇总
- **🎬 工作流模板** — 新建剧集自动生成标准内容工作流（定选题 → 大纲 → 文案 → 拍摄 → 剪辑 → 发布），每个工作项固定在第 N 天（dayOffset 映射），每步预分配时段和负责人
- **🔢 固定工作项顺序** — 剧集内任务按步骤号固定排序，不随日期变化
- **🔗 日期自动级联** — 修改前序工作项日期后，后续未完成工作项自动按相同天数向后延展；已完成任务保留实际日期
- **👥 工作项默认负责人** — 按业务线/工作流聚合的默认负责人面板，一行多列排布，点击即可修改；设置后新建剧集自动沿用，仍可单独调整
- **⚠️ 冲突检测** — 智能识别日程冲突：
  - 同日同时段的任务冲突（上午 vs 上午）
  - 同日不同时段不冲突（上午 vs 下午 ✅）
  - 全天 / 跨天区间任务与任何同日任务冲突
- **👥 多负责人** — 任务支持多选负责人，按人筛选、工作量统计、冲突检测全联动
- **✏️ 就地编辑** — 剧集名、任务日期、负责人均可点击直接修改，无需打开编辑弹窗；日期编辑带「今天 / 明天 / 后天」快捷按钮
- **☁️ 多人实时同步** — 基于 Supabase PostgreSQL，5 秒轮询同步，异地团队同时使用
- **📱 移动端适配** — 手机打开自动切换抽屉式侧边栏与全屏弹窗

## 🚀 快速开始

### 1. 运行

无需构建，三种方式任选：

```bash
# 方式一：任意静态服务器
npx serve .

# 方式二：Python
python3 -m http.server 8080

# 方式三：直接双击 index.html（本地模式）
```

### 2. 连接云端（多人共享需要）

首次打开会弹出配置向导，或点击顶栏 **☁️ 云端设置**：

1. 到 [supabase.com](https://supabase.com) 免费注册，新建一个项目
2. 在项目的 **SQL Editor** 中执行以下建表语句：

```sql
CREATE TABLE IF NOT EXISTS public.workbench (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  team_code TEXT,
  updated_at TIMESTAMPTZ DEFAULT now(),
  updated_by TEXT,
  client_id TEXT
);
ALTER TABLE public.workbench ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workbench TO anon, authenticated;
-- 只有携带正确 x-team-code 请求头（团队邀请码）的请求才能读写
CREATE POLICY "workbench_select" ON public.workbench
  FOR SELECT TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');
CREATE POLICY "workbench_insert" ON public.workbench
  FOR INSERT TO anon, authenticated
  WITH CHECK (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');
CREATE POLICY "workbench_update" ON public.workbench
  FOR UPDATE TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code')
  WITH CHECK (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');
CREATE POLICY "workbench_delete" ON public.workbench
  FOR DELETE TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');
```

> 若你之前已经用旧版建过表，请执行仓库里的 `supabase-rls-fix.sql` 完成权限加固。

3. 把项目的 **URL** 和 **anon key**（Project Settings → API）粘贴到配置弹窗，保存即连

配置保存在浏览器 localStorage，团队成员各自配置一次即可。之后第一个打开页面的人设置团队邀请码，其他成员凭口令进入。

### 3. 部署给团队使用

任意静态托管均可：

- **GitHub Pages**：仓库 Settings → Pages → 选择 main 分支
- **Vercel / Netlify**：导入仓库，零配置直接部署
- **自有服务器**：把三个文件放进任意 web 目录

## 🛠️ 技术说明

- **零构建**：原生 JavaScript，无框架、无打包工具，改完刷新即生效
- **数据结构**：整个工作台状态（成员、项目、剧集、任务）序列化为一行 JSONB 存于 Supabase
- **同步策略**：5 秒轮询 + 客户端 ID 回声抑制；多人编辑为"后写覆盖"
- **数据安全**：连接配置仅存于浏览器本地，仓库中不含任何密钥

### 已知限制

- 多人**同时**编辑同一字段时后写覆盖（不做字段级合并），适合小团队低频并发场景
- 邀请码是简单的口令门，不能替代真正的账号体系（可结合 Supabase Auth 升级）
- 全量状态存单行，数据量极大（数千任务）后同步会变慢

## 📁 目录结构

```
├── index.html   # 页面骨架
├── app.js       # 全部逻辑（约 3000 行，含详细注释）
├── style.css    # 样式（含移动端适配）
└── README.md
```

## 📄 许可证

[MIT](./LICENSE) — 可自由使用、修改、商用，请保留版权声明。

## 🙏 致谢

本工具诞生于一个 AI 内容创作团队的日常排期实践，感谢 Supabase 提供的免费云数据库。
