# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

产品开发流程管控工具 — Windows 桌面应用，用 Tauri v1 + React + Vite + Rust + SQLite 构建。离线本地存储、三分屏布局、支持项目阶段流转、任务四状态管理、双权限体系。

## 技术架构

```
前端 (React + TypeScript)              后端 (Rust + Tauri v1)
┌───────────────────────┐     invoke()   ┌──────────────────────┐
│  src/                 │  ───────────→  │  src-tauri/src/       │
│  ├── App.tsx          │                │  ├── main.rs          │
│  ├── components/      │  ←───────────  │  ├── commands.rs      │
│  │   TopBar.tsx       │   return data  │  ├── database.rs      │
│  │   ProjectTree.tsx  │                │  └── models.rs        │
│  │   StagePanel.tsx   │                ├── Cargo.toml          │
│  │   TaskDialog.tsx   │                ├── build.rs (必需)     │
│  │   TemplateDialog   │                └── tauri.conf.json     │
│  │   SettingsDialog   │                                       │
│  │   LogDialog        │            ┌──────────────────────┐    │
│  │   ConfirmDialog    │            │  SQLite (app_dir/)    │    │
│  │   ProjectDialog    │            │  - projects           │    │
│  │   WelcomeScreen    │            │  - stages             │    │
│  ├── store/           │            │  - tasks              │    │
│  │   useAppStore.ts   │            │  - templates          │    │
│  │   types.ts         │            │  - template_stages    │    │
│  └── utils/           │            │  - operation_logs     │    │
│      api.ts           │            │  - settings           │    │
└───────────────────────┘            │  - permission_state   │    │
                                     └──────────────────────┘    │
```

### 数据流

1. React 组件调用 `api.ts` 中的方法（如 `api.getProjects()`）
2. `api.ts` 通过 `invoke()` 调用 Tauri 后端命令（如 `invoke('get_projects')`）
3. `commands.rs` 接收请求，调用 `database.rs` 操作 SQLite
4. 结果原路返回，`useAppStore` (Zustand) 更新全局状态，React 自动渲染

### 前端架构

- **状态管理**：`useAppStore.ts` (Zustand)，单一 store 管理所有全局状态（项目树、阶段、任务、权限、模板等）
- **API 层**：`utils/api.ts`，所有后端调用集中在此，通过 `@tauri-apps/api/tauri` 的 `invoke()` 调用
- **组件层级**：`App.tsx` → `TopBar` + `ProjectTree` + (`WelcomeScreen` | `StagePanel`)
- **弹窗组件**：在对应父组件中通过 state 控制显隐（如 `showTaskDialog`），非路由方式
- **拖拽**：`@dnd-kit/core` + `@dnd-kit/sortable`，用于项目树排序和任务排序
- **样式**：Tailwind CSS，无额外 CSS 文件

### 后端架构

- **数据库初始化**：`database.rs::init_db()` 在首次调用时自动建表 + 插入内置模板和默认设置
- **阶段流转**：`recalculate_stage_status()` 在任务状态变更后调用，自动计算阶段状态（未解锁/进行中/已完结）
- **并行组**：`stages` 和 `template_stages` 表有 `parallel_group` 字段（默认 0），非 0 同值的阶段可同时解锁
- **权限**：`main.rs` 启动时强制重置 `permission_state.is_admin = 0`，管理员通过密码 `admin123` 切换
- **操作日志**：所有增删改操作自动调用 `add_log()` 记录

## 关键配置注意事项

### Cargo.toml 中 tauri 的 features 必须包含 `custom-protocol`

```toml
tauri = { version = "1.0", features = ["custom-protocol", ...] }
```

缺少此项会导致打包后的 EXE 窗口报 "localhost 拒绝连接"。

### Vite 必须配置 `base: './'`

```ts
export default defineConfig({ base: './', ... })
```

缺少此项会导致 `dist/index.html` 中资源路径为绝对路径 `/assets/...`，打包后 Tauri 无法加载。

### `build.rs` 必须存在

```rust
fn main() { tauri_build::build() }
```

文件路径：`src-tauri/build.rs`。缺少会导致 Tauri CLI 构建失败。

### 图标文件位置

`src-tauri/icons/icon.ico` 必须存在，否则 Tauri 构建报错。

## 核心业务规则

- **阶段顺序**：默认线性解锁，上一阶段所有任务完成/跳过后下一阶段才解锁
- **并行组**：模板中相同 `parallel_group` (>0) 的阶段可同时进行，无视线性限制
- **任务四状态**：未开始 → 进行中 → 已完成 → 未开始（循环切换）；已跳过（管理员可设）
- **任务类型**：阶段未完结时新增的任务 = 原生任务；阶段已完结后新增的任务 = 回溯增补（UI 橙色标记）
- **权限规则**：重启后自动恢复普通用户；管理员密码 `admin123`；管理员可无视所有操作限制
- **已完结阶段的约束**：普通用户禁止删除/重命名已完结阶段；已完结阶段的原生"已完成"任务禁止编辑/删除/变更状态
- **回溯增补不受限**：已完结阶段中，类型为"回溯增补"或状态为"已跳过"的任务，普通用户仍可正常操作

## 文件清单

```
├── PRD.md              # 产品需求文档（V1.2 终版，唯一开发依据）
├── plan                # 开发计划（checkbox 格式，已完成全部勾选）
├── 迭代文档/DEV.md     # 功能测试清单（59 项）
├── CLAUDE.md           # 本文件
├── package.json        # 前端依赖和脚本
├── vite.config.ts      # Vite 配置（base: './', port: 5173）
├── index.html          # HTML 入口
├── src/                # React 前端
│   ├── main.tsx        # React 入口
│   ├── App.tsx         # 根组件（布局 + 数据加载）
│   ├── components/     # 10 个组件
│   ├── store/          # Zustand store + 类型定义
│   └── utils/api.ts    # Tauri invoke 封装
└── src-tauri/          # Rust 后端
    ├── Cargo.toml      # Rust 依赖
    ├── build.rs        # Tauri 构建脚本（必需）
    ├── tauri.conf.json # Tauri 配置
    ├── icons/          # 应用图标
    └── src/
        ├── main.rs     # 入口 + 命令注册
        ├── models.rs   # 数据结构 + 请求/响应体
        ├── database.rs # 数据库操作（~900 行，核心逻辑）
        └── commands.rs  # Tauri 命令包装器
```
