# gm-editor

> 本地 Git 管理工具，支持可视化画布拖拽操作（创建分支、cherry-pick、merge、rebase、interactive rebase 等）。同时提供 **Electron 桌面应用** 和 **VSCode Extension** 两种形态，共用核心渲染层。

## 技术栈

- **Monorepo**: pnpm workspaces
- **Electron**: electron-vite
- **UI**: React 19 + Vite + Tailwind CSS v4 + shadcn/ui
- **路由**: TanStack Router（文件路由 + type-safe）
- **数据层**: TanStack Query
- **可视化画布**: @xyflow/react + dagre
- **Diff**: Monaco（Electron）/ VSCode 原生 diff（VSCode 扩展）
- **Git 底层**: isomorphic-git
- **Lint/Format**: ESLint flat config + typescript-eslint + Prettier
- **打包**: electron-builder（桌面）/ @vscode/vsce（扩展）

## 工作区结构

```
apps/
  desktop/              # Electron 桌面应用
  vscode-extension/     # VSCode 扩展
packages/
  shared/               # 跨进程类型 + IPC 契约 + HostAdapter 接口
  git-core/             # isomorphic-git 封装
  ui/                   # shadcn/ui 容器
  renderer/             # 共享 React 应用（路由 + features + 拖拽交互）
```

## 快速开始

```bash
# 安装依赖
pnpm install

# 开发：Electron 桌面
pnpm dev:desktop

# 开发：VSCode 扩展
pnpm dev:extension

# 类型检查
pnpm typecheck

# Lint
pnpm lint

# 格式化
pnpm format

# 构建
pnpm build

# 打包
pnpm dist:desktop    # Electron 安装包
pnpm dist:extension  # .vsix
```

## 拖拽操作

| 阶段 | 手势 | 操作 |
|---|---|---|
| M0 | 节点 → 侧栏"创建分支"槽 | `git branch` |
| M0 | 节点 → 侧栏分支名 | checkout |
| M0 | 节点 → 侧栏"cherry-pick here" | cherry-pick |
| M0 | 节点 → 垃圾桶 | reset（soft/mixed/hard 选） |
| M1 | 分支 tip → 另一分支 tip | merge / rebase（弹选择） |
| M1 | 节点 → 分支 tip | cherry-pick 到目标分支 |
| M2 | 节点上下拖动（rebase 模式下）| interactive rebase reorder |
| M2 | 冲突出现 | VSCode 原生 merge editor / Electron Monaco diff |

## 许可

MIT
