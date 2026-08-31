# EdgeOne 域名迁移操作手册
**目标**：把 `aixiaofuxin.com` 从 `xiaofuxin1111/xiaofuxin-workspace`（Vite/React 旧版）切到 `xiaofuxin1111/project-planner`（纯 HTML/CSS/JS 新版）
**创建时间**：2026-08-31
**作者**：WorkBuddy AI

---

## 0. 现状快照（迁移前记录，方便回滚）

| 项 | 值 |
|---|---|
| EdgeOne 老 Pages 项目 | 正在跑 `aixiaofuxin.com` 的项目 |
| 老 Pages 绑定仓库 | `xiaofuxin1111/xiaofuxin-workspace`（**Vite + React + Tailwind**） |
| 老 Pages 当前 commit | `e22a122`（接入 Supabase 多用户实时同步） |
| 新代码位置 | `xiaofuxin1111/project-planner`（commit `a969943`，**纯 HTML/CSS/JS**） |
| 老域名 | `aixiaofuxin.com` |

⚠️ **关键警告**：两个仓库技术栈完全不同（Vite+React vs 纯 HTML）。**绝不能把新仓库的代码直接 push 到 `xiaofuxin-workspace`**——一旦 push，老 Pages 的 `npm run build` 会因为没有 `package.json` 而失败，**域名立刻挂掉**。本手册走方案 A（新建 Pages 项目 + 域名迁移）。

---

## 1. 准备工作（10 分钟）

### 1.1 备份本地项目（防止覆盖事故）
- **不需要**重新备份，因为方案 A 不动老仓库
- 但建议把**当前新代码目录**拷贝一份：
  ```
  复制 D:\codex项目文件夹\工作台V3.1\项目计划表--代码
  到 D:\codex项目文件夹\工作台V3.1\项目计划表--代码.backup-20260831\
  ```

### 1.2 截图记录老 Pages 配置
进 **EdgeOne 控制台** → 进入"在跑 `aixiaofuxin.com`"的那个 Pages 项目，截图记录以下信息（出问题回滚要用）：
- [ ] 项目名称
- [ ] 仓库 URL（应该是 `github.com/xiaofuxin1111/xiaofuxin-workspace`）
- [ ] 加速区域（重要！新 Pages 必须选同一个区域）
- [ ] 构建命令（老项目应该是 `npm install && npm run build` 或类似）
- [ ] 输出目录（老项目应该是 `dist/`）
- [ ] 已绑定的域名列表
- [ ] 最近一次成功部署的 commit hash 和时间

### 1.3 DNS 当前状态基线
打开 PowerShell 执行：
```powershell
nslookup aixiaofuxin.com
dig aixiaofuxin.com +short
```
记下当前的 CNAME 指向（应该指向 `xxx.edgeone.app` 或类似）。

---

## 2. 创建新 Pages 项目（5 分钟）

### 2.1 创建项目
1. 进 [腾讯云 EdgeOne 控制台](https://console.cloud.tencent.com/edgeone) → **Pages / Makers**
2. 项目列表右上角 → **创建项目**
3. 选 **「导入 Git 仓库」**
4. 选 **GitHub**（如果提示授权，先授权 `xiaofuxin1111` 这个账号）
5. 选中仓库：**`xiaofuxin1111/project-planner`**
6. 默认分支：`main`

### 2.2 关键构建配置
| 配置项 | 值 | 说明 |
|---|---|---|
| **构建命令** | **留空** | 项目是纯 HTML，无 build 步骤 |
| **输出目录** | **留空**（或填 `./`） | 根目录就是产物 |
| **加速区域** | **务必选和老项目相同的区域** | 错选可能需要重新备案 |
| **Node 版本** | 任意（不构建所以用不到） | - |
| **环境变量** | 不需要 | - |

### 2.3 启动部署
点 **「开始部署」**，等 1-2 分钟（首次部署稍慢）

### 2.4 验证新 Pages 工作
部署成功后 EdgeOne 会给一个**临时域名**：
```
https://<project-name>-<id>.edgeone.app
```
在浏览器打开这个 URL，确认：
- [ ] 看到团队日程工作台主页面
- [ ] 左侧底部用户选"成员1（负责人）" → 看到「⏰ 日程（小时）」项
- [ ] 点进去能看到 3 个任务容器
- [ ] 控制台无 JS 错误（F12 → Console 应该没红色报错）

---

## 3. 迁移域名（关键步骤，10 分钟）

⚠️ **顺序很重要：先解绑老项目，再绑新项目**。两个项目同时绑同一域名会 DNS 抢答。

### 3.1 解绑老 Pages 上的域名
1. 回到老 Pages 项目（`xiaofuxin-workspace` 那一个）
2. 左菜单 → **域名管理**
3. 找到 `aixiaofuxin.com`，点 **「解绑 / 删除」**
4. 确认弹窗 → 完成
5. **等 30 秒**让控制台状态刷新

### 3.2 把域名绑到新 Pages 项目
1. 切换到第 2 步新建的 Pages 项目
2. 左菜单 → **域名管理** → **添加自定义域名**
3. 输入 `aixiaofuxin.com`
4. EdgeOne 会自动检测 DNS 解析情况：

**情况 A：DNS 已正确指向 EdgeOne**
- 直接点「确认」，等待 SSL 证书签发（5-10 分钟）
- 完成后域名就生效了

**情况 B：DNS 没指过来 / 状态异常**
- EdgeOne 会提示添加一条 CNAME 记录
- 去你的域名服务商控制台（在哪里买的域名？比如阿里云/腾讯云/Cloudflare）
- 添加 CNAME：`aixiaofuxin.com → <EdgeOne 给的 CNAME 目标>`
- 注意：如果之前 DNS 已经指到老 Pages 的 `xxx.edgeone.app`，**通常不用改**，EdgeOne 会自动接管

### 3.3 等 SSL 证书
EdgeOne 通常自动签发 Let's Encrypt 证书，5-10 分钟。期间域名可能 503，**正常现象，别慌**。

---

## 4. 验证迁移成功（5 分钟）

### 4.1 DNS 检查
```powershell
nslookup aixiaofuxin.com
dig aixiaofuxin.com +short
# 应该返回新的 Pages 域名后缀（和老 Pages 不一样的 *.edgeone.app 子域名）
```

### 4.2 浏览器验证
- **隐身窗口**（避免缓存）打开 `https://aixiaofuxin.com`
- 应该看到新代码：**团队日程工作台主页面**
- 任务容器应该有 3 个默认容器（部署项目·定选题 / 写脚本 / 孵化·改稿）
- 验证后给你女朋友 / 同事用不同网络（移动 / WiFi）打开一次

### 4.3 EdgeOne 后台检查
进新 Pages 项目 → **部署记录** → 看到刚才的部署 → 显示"成功 / 域名已绑定" → 显示**生产环境 = `aixiaofuxin.com`**

---

## 5. 回滚预案（万一出问题，30 秒切回老版本）

⚠️ **任何时候**如果新 Pages 出问题（白屏 / 404 / 控制台错误），**立刻做这套**：

### 5.1 立即解绑新 Pages
1. 进新 Pages 项目
2. **域名管理** → 找到 `aixiaofuxin.com` → **解绑**

### 5.2 立刻绑回老 Pages
1. 进老 Pages 项目（`xiaofuxin-workspace`）
2. **域名管理** → **添加自定义域名** → 输入 `aixiaofuxin.com` → 确认

### 5.3 等待恢复
DNS 切换通常 5-30 分钟。如果之前就指过 `xxx.edgeone.app`，5 分钟内就能恢复。

### 5.4 等新版本修好再迁
- 排查新 Pages 失败原因（去 EdgeOne 后台看构建日志 / 部署日志）
- 修好后重新走第 2-3 步

---

## 6. 常见错误速查

| 错误现象 | 原因 | 解决 |
|---|---|---|
| DNS 一直指老地址，不变 | 域名服务商那边 CNAME 没改对 | 去域名服务商控制台查 CNAME；可能用了 A 记录而不是 CNAME |
| 域名访问报 SSL 错误 | EdgeOne 证书还在签发中 | 等待 5-10 分钟，刷新 |
| 域名访问 404 | 新 Pages 部署失败 | EdgeOne 后台 → 部署日志查看；失败的话重新部署 |
| 域名访问白屏 | 新 Pages 部署成功但代码报错 | F12 控制台看错误；如果 `git push`/`fetch` 出错则是文件路径问题 |
| 老 Pages 被同时绑（域名抢答） | 步骤 3.1 没做就跑到 3.2 | 立刻回 5.1 重新操作 |
| EdgeOne 提示 "CNAME already exists" | DNS 历史记录冲突 | 去域名服务商控制台删旧 CNAME，重新添加 |

---

## 7. 收尾（迁移成功后可选）

### 7.1 清理（建议保留几天再删）
- 等新 Pages 稳定运行 24 小时后再考虑删老 Pages 项目
- 删老 Pages 项目不会影响新 Pages
- 删了可以省 EdgeOne 配额

### 7.2 GitHub 仓库整理（可选）
你账号下现在有 3 个仓库：
- `xiaofuxin1111/project-planner` ← **新代码**，EdgeOne 上跑着
- `xiaofuxin1111/xiaofuxin-workspace` ← 旧 Vite 项目，建议归档或删除（避免日后混淆）
- `xiaofuxin1111/work-schedule` ← 早期 demo 集合

要清理的话：
```bash
# 在 gh CLI 里把 xiaofuxin-workspace 归档（GitHub 标准操作，不真删可恢复）
gh repo archive xiaofuxin1111/xiaofuxin-workspace --confirm
```

### 7.3 提交这次迁移记录
将来回看的时候，在本地项目的 `README.md` 里加一行历史：
```markdown
## 部署历史
- 2026-08-31: xiaofuxin-workspace (Vite/React) → project-planner (纯 HTML) via EdgeOne Pages 域名迁移
```

---

## 📞 卡点时给我发什么

如果你在某一步卡住，发我以下信息，我直接判断该跳哪一步：

```
1. 卡在哪一步（第 2 / 3.1 / 3.2 / 4）
2. EdgeOne 控制台的截图 或 错误提示文字
3. 浏览器 F12 控制台的报错（如有）
4. DNS 查询命令的输出（nslookup / dig 结果）
```

---

**祝迁移顺利** ✅
