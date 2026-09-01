-- ============================================================
-- TeamFlow 数据库权限加固脚本
-- 适用：已经上线、已经建好表的 Supabase 项目
-- 作用：把原来「谁都能读写」的公开策略，改成「必须携带正确邀请码」才能读写。
-- 用法：登录 supabase.com → 你的项目 → SQL Editor → 粘贴本文件全部内容 → Run
-- ============================================================

-- 1) 给已有表补上 team_code 列（邀请码列；幂等，重复执行安全）
ALTER TABLE public.workbench ADD COLUMN IF NOT EXISTS team_code TEXT;

-- 2) 把团队邀请码从旧数据里自动填进 team_code 列（无需手动输入）
UPDATE public.workbench
  SET team_code = data->'meta'->>'accessCode'
  WHERE team_code IS NULL
    AND data->'meta'->>'accessCode' IS NOT NULL;

-- 3) 删除旧的「全开放」策略（隐患所在）
DROP POLICY IF EXISTS "workbench_all" ON public.workbench;

-- 4) 重建严格策略：请求头 x-team-code 必须等于 team_code
DROP POLICY IF EXISTS "workbench_select" ON public.workbench;
CREATE POLICY "workbench_select" ON public.workbench
  FOR SELECT TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');

DROP POLICY IF EXISTS "workbench_insert" ON public.workbench;
CREATE POLICY "workbench_insert" ON public.workbench
  FOR INSERT TO anon, authenticated
  WITH CHECK (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');

DROP POLICY IF EXISTS "workbench_update" ON public.workbench;
CREATE POLICY "workbench_update" ON public.workbench
  FOR UPDATE TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code')
  WITH CHECK (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');

DROP POLICY IF EXISTS "workbench_delete" ON public.workbench;
CREATE POLICY "workbench_delete" ON public.workbench
  FOR DELETE TO anon, authenticated
  USING (team_code IS NOT NULL AND team_code = current_setting('request.headers', true)::json->>'x-team-code');

-- 5) 授权（保留；真正的限制由上面的 RLS 决定）
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workbench TO anon, authenticated;
