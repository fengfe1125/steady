# AGENTS.md：给 Codex / Claude 等编码代理的项目说明

最后更新：2026-11-29（发布 v0.1.0-alpha.2 时）。
回复用户请用**简体中文**。

## 项目是什么

Steady 是一款 iOS 健康日记 App（SwiftUI，iOS 18+，界面简体中文）：每日补记 + 苹果健康趋势（体重/睡眠/步数/运动分钟）+ 可选 AI 教练 + 训练计划与训练记录。苹果健康、云同步、AI 三个开关**默认全部关闭**，彼此独立。后端是可选的 Supabase（Edge Functions + Postgres RLS），AI 供应商是 DeepSeek。仓库：`fengfe1125/steady`。

## 目录

| 路径 | 内容 |
|---|---|
| `Steady/` | App 本体：SwiftUI 页面、`AppModel`、设计系统、内置课程 HTML/JS |
| `Sources/SteadyCore/` | 模型、SwiftData 仓储、服务协议、演示数据、动作目录/动作库加载器；`Resources/TrainingCollections/` 是打包进 App 的课程与动作库 |
| `Sources/SteadyLive/` | HealthKit、账户、同步、AI 的真实实现（依赖 supabase-swift 2.55.2） |
| `supabase/` | 迁移、Edge Functions（Deno）、pgTAP 测试 |
| `Tests/` · `SteadyUITests/` | Swift 单测（Core / Live / AppState）与 XCUI |
| `tools/anatomy/` | 共享人体解剖动画引擎（App 已上线课程在用） |
| `tools/video-svg/` | 视频参考 SVG 课程运行时与器材绘制（`equipment.js`） |
| `tools/action-library/` | 动作库批量 SVG 管线：`PROMPT.md`、`check.mjs`、`collect.py`、`export.mjs`、`icons.mjs`，验收结论在 `reviews/<部位>.json` |
| `tools/exercise-library/` | 1,324 条 MIT 动作文本库的构建脚本（`build.mjs --check`） |
| `tools/muscle-map/` | MuscleMap 路径数据构建（`build.mjs`） |
| `scripts/` | 后端部署/备份、客户端配置、目录导出与后端测试脚本 |
| `docs/` | 设计、契约、交付记录；`docs/verification/` 是本地验收证据（约 4.7 GB，**故意不入库**） |

关键文档：`docs/live-development.md`（真实功能与线上状态）、`docs/backend-contract.md`、`docs/opengym-integration-plan.md`（当前路线图）、`docs/workout-loop-delivery.md`、`tools/action-library/HANDOFF.md`。

## 常用命令

```sh
swift test                                    # Swift 单测（macOS 15+）
node --test tools/exercise-library/build.test.mjs
node tools/exercise-library/build.mjs --check # 动作库 JSON 是否过期
node scripts/export-exercise-catalog.mjs --check
deno check --config supabase/functions/deno.json supabase/functions/*/index.ts
python3 scripts/configure_client.py           # 从 .env.local 生成 Steady/CloudConfig.plist
```

- Xcode：`Steady.xcodeproj`，Scheme `Steady`。启动参数 `--demo` 进入虚构演示模式（不读健康、不联网）；`--ui-preview coach` 等直接打开指定页面供 UI 测试用。
- 本地 Supabase 用独立的 553xx 端口：`npx --yes supabase@2.117.0 start`。`db reset --local` 会清空本地库。
- 线上项目 `steady-internal`。部署脚本 `scripts/deploy_backend.py` 分阶段执行，**部署前先问用户**。

## 必须遵守的规则

1. **秘密**：`.env.local`（0600、Git 忽略）里放私密值，只用 `scripts/enter_hosted_secrets.py` 在终端录入。不要读出来贴到聊天里，也不要提交。
2. **授权边界（openGym 路线 A，2026-10-16 决定）**：只用 MIT 来源（ExerciseDB 文本 via `hasaneyldrm/exercises-dataset@7455efae`、MuscleMap 1.9.0）。openGym 的 AGPL 代码/文本/中文译文和 Gym visual 媒体**一律不用**，也不能当作动画参考；训练引擎功能按公开公式独立实现。
3. **App 文案不得提及来源视频**：训练合集和动作库里不能出现「原片」「视频」「Keep」。生成器会因此报错，`VideoReferenceLessonTests` 会扫描检查。
4. **不要修改 `tools/anatomy/engine/`**（已上线课程共享）。新器材只加在 `tools/video-svg/equipment.js`，改 `PROMPT.md` 后要同步到每个 lane。
5. **AI 计划只用审核目录**（approved 动作），不用动作库条目；`learningOnly` 动作不能通过动作库绕进训练。同步 schema 是 `.strict()`，加记录字段要连同后端一起改。
6. **磁盘**：系统盘经常快满。构建产物、模拟器数据、缓存都放外置卷 `/Volumes/Developer`（`.build` 已是软链接）。模拟器数据在 `/Volumes/Developer/Applications/CoreSimulatorData`，详见 `docs/coordination/simulator-storage.md`。不要删用户或其他项目的文件，不要全局重启 CoreSimulator，除非用户同意。
7. **验收要如实**：没跑通的就写没跑通，不能把离线截图当作原生 UI 验收。`docs/verification` 证据留在本地，不提交。
8. Git：在分支上工作，提交和推送前先确认。PR 正文写清测试计划和未完成项。

## 已知坑

- iOS 26 的 `List` 中滚出屏幕的行在 XCUI 里不存在，要先滚动到它再点；sheet 搜索框激活时会隐藏「确认」按钮。
- 带 `accessibilityAction` 的 canvas 在 XCUI 里是 Button 类型（`EquipmentLessons.swift` 不可播放时也暴露这个 action，VoiceOver 会读出一个无效按钮，尚未修）。
- 长时间 UI 测试“卡住”可能是 Mac 合盖睡眠，先查 `pmset -g log`。
- `tools/action-library/export.mjs` 每次导出都会用当前引擎和 `tools/video-svg` 重新生成 `video-reference-runtime.js`，不要从 `build/` 复制（旧副本里还有「原片」字样）。
- 图标脚本需要浏览器：`CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" PLAYWRIGHT_DIR=/Users/sakura/.hermes/hermes-agent node tools/action-library/icons.mjs --part <部位>`。
- 模拟器验收用专用的「Steady QA」（iPhone 17 Pro / iOS 27），数据在外置盘；不要动其他项目的模拟器。课程页面加载要 10 秒以上，截图前多等一会儿。

## 当前进度（2026-11-29，v0.1.0-alpha.2）

**已在 main**：原生绿色 UI 与账户流程、HealthKit 读取、邮箱 OTP 登录、Supabase 同步与 8 个 Edge Functions、DeepSeek AI（日报/对话/计划草案）、教练页训练合集与器材动画、设计系统对齐；训练闭环（模板、组记录、双进阶、目录 v2、下肢课程）；1,324 条 MIT 动作文本库（阶段 1）；前/后肌肉图（阶段 2）；预估 1RM、PR、热身组、杠铃片计算（阶段 3 第 1 批）；修好的 XCUI；胸部动作库 280 个、背部动作库 184 个 SVG 动画。

**动作库 SVG（`tools/action-library`，来源是 Keep 动作库帧图）**：
- 胸部 280/280 已上线。
- 背部在单独仓库 `../steady-back-actions` 分 lane 制作（每个 lane 一个 Claude 会话写 JSON、开 PR，主会话在本仓库跑 `collect.py` 对照原片验收，结论写进 `tools/action-library/reviews/back.json`）。442 个中已通过 184（已进 App）、需返工 12、未开始 246。返工中：lane-13（PR #14，7 个）、lane-17/04、lane-18/05（已改，待复验）、lane-19/07 和 08、lane-24/06。lane-20 的 03、08 需要「脚挂悬挂带」器材，暂缓。lane-03、04、41 等器材（划船机、罗马椅等）还没有模型。
- 其余部位（肩、手臂、腹、腿、全身）未开始，共 4,730 个动作、去镜像后约 3,699 个。

**仍未完成**：真机 HealthKit 与跨设备恢复验收；中国大陆网络验收；动作库中文名（机器翻译）人工审核；屏幕上点「加入这 3 组热身」未测；未提交 TestFlight。

## 下一步（建议顺序）

1. 背部：复验返工的动作，继续开 lane（16–24 之外的无器械和器械 lane），补「脚挂悬挂带」等器材；通过后 `node tools/action-library/export.mjs --part back` 并生成图标。
2. 阶段 3 后续：RIR/RPE、线性进阶与减载、超级组、A/B/C 轮换、入门模板（PPL/上下肢/全身/5×5）、替换动作、Strong/Hevy CSV 导入。阶段 2 剩余：趋势页按周的肌群训练量。
3. 发布前：真机验收、中文名审核，并确认动作库所依据的第三方视频素材的使用授权。
