# 辰光 Agent UI 原型（重构版）

本目录是 `docs/ui/` 下 9 个静态原型的重构交付：

- 每个页面拆分为 **HTML + 独立 CSS + 独立 JS**；
- 统一加载 `styles/design-system.css` 设计系统；
- 每个页面提供一张 1440px 宽的全页截图；
- 额外提供工作台移动端截图，验证响应式侧边栏与单列布局。

> 原 `docs/ui/` 目录保留为设计原稿；本目录是重构后的交付版本，可直接双击 HTML 查看。

## 1. 目录结构

```
docs/design/ui/
├── v1_dashboard.html            # 工作台
├── v2_agents.html               # Agent 管理
├── v3_models.html               # 模型管理
├── v4_prompts.html              # Prompt 管理
├── v5_kb.html                   # 知识库
├── v6_tools.html                # 工具管理
├── v7_conversations.html        # 对话日志
├── v8_analytics.html            # 数据统计
├── v9_system.html               # 系统管理
├── styles/
│   ├── design-system.css        # 统一设计令牌、字体、焦点、响应式
│   └── v1_dashboard.css ...     # 各页面独立样式（由原内联 <style> 抽取）
├── scripts/
│   ├── prototype.js             # 共享原型交互（data-alert / 键盘触发）
│   └── v1_dashboard.js ...      # 各页面独立脚本（由原内联 <script> 抽取）
├── images/
│   ├── v1_dashboard.png ...     # 各页面全页截图
│   └── v1_dashboard-mobile.png  # 工作台移动端截图
├── DESIGN_PLAN.md               # 设计方向、令牌、版式与自评
└── ChenguangAgentDesign.md      # 原有设计说明
```

## 2. 页面与截图

| 页面 | HTML | 截图 | 主要内容 |
|------|------|------|----------|
| 工作台 | [v1_dashboard.html](v1_dashboard.html) | [v1_dashboard.png](images/v1_dashboard.png) | 运行指标、Agent 列表、分页搜索 |
| Agent 管理 | [v2_agents.html](v2_agents.html) | [v2_agents.png](images/v2_agents.png) | Agent 状态、成功率、操作入口 |
| 模型管理 | [v3_models.html](v3_models.html) | [v3_models.png](images/v3_models.png) | 模型能力、价格、默认模型 |
| Prompt 管理 | [v4_prompts.html](v4_prompts.html) | [v4_prompts.png](images/v4_prompts.png) | Prompt 列表、标签、版本 |
| 知识库 | [v5_kb.html](v5_kb.html) | [v5_kb.png](images/v5_kb.png) | 知识库、文档、分段统计 |
| 工具管理 | [v6_tools.html](v6_tools.html) | [v6_tools.png](images/v6_tools.png) | 内置/HTTP/自定义函数工具 |
| 对话日志 | [v7_conversations.html](v7_conversations.html) | [v7_conversations.png](images/v7_conversations.png) | 对话列表、满意度、链路操作 |
| 数据统计 | [v8_analytics.html](v8_analytics.html) | [v8_analytics.png](images/v8_analytics.png) | 用量、Token、费用、延迟 |
| 系统管理 | [v9_system.html](v9_system.html) | [v9_system.png](images/v9_system.png) | 用户/角色/API Key/告警/配置 |

移动端：[v1_dashboard-mobile.png](images/v1_dashboard-mobile.png)

## 3. 设计系统

- 设计方向与取舍见 [DESIGN_PLAN.md](DESIGN_PLAN.md)。
- 核心令牌：墨蓝 `#2C3E50`、纸灰 `#F5F5F5`、暖铜 `#A95A36`、晨光 `#EFA47F`、成功文字 `#0F6B5A`、危险文字 `#C13535`；品牌薄荷/余烬为 `#1ABC9C` / `#D7393B`。
- 令牌只在 `styles/design-system.css` 定义；页面 CSS 只保留页面级规则与历史布局快照。
- 字体：标题/品牌使用 `Playfair Display → Noto Serif SC → Songti SC` 回退；界面使用 `Inter → Segoe UI → Microsoft YaHei`；数据使用等宽字体。
- 可访问性：正文对比度、`focus-visible` 焦点环、`prefers-reduced-motion`、移动端 72px 图标侧栏与表格横向滚动。

## 4. 查看方式

直接双击任意 HTML 即可；无需构建或启动服务。页面之间的导航链接已指向同目录页面。

若需重新生成截图（本机已安装 Edge）：

```bash
npx playwright screenshot --channel msedge --full-page \
  --viewport-size=1440,1000 \
  "file:///绝对路径/docs/design/ui/v1_dashboard.html" \
  "docs/design/ui/images/v1_dashboard.png"
```

> 长页面（v7/v9）建议用 Playwright 按 `document.scrollHeight` 设置视口高度后再 `fullPage` 截图，避免固定侧边栏只覆盖首屏。

## 5. 说明

- 页面保留了原有 Mock 数据与交互（搜索、分页、筛选、Tab、提示弹窗）。
- 所有内联 `<style>` / `<script>` 与 `style` 属性已抽取/替换为独立文件或语义类；`data-alert` / `data-period` 由 `scripts/prototype.js` 与页面脚本处理。
- 本次不修改 `docs/ui/` 原稿，便于对照。
