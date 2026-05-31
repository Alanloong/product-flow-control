use rusqlite::{Connection, params, Result as SqlResult};
use serde::Serialize;
use crate::models::*;
use std::path::PathBuf;

// 获取数据库文件路径
fn db_path() -> PathBuf {
    let config = tauri::Config::default();
    let app_dir = tauri::api::path::app_data_dir(&config).expect("failed to get app data dir");
    std::fs::create_dir_all(&app_dir).ok();
    app_dir.join("app.db")
}

// 建立数据库连接
pub fn connect() -> Result<Connection, String> {
    let path = db_path();
    Connection::open(path).map_err(|e| e.to_string())
}

// 初始化数据库：建表+初始数据
pub fn init_db() -> Result<(), String> {
    let conn = connect().map_err(|e| e.to_string())?;

    // 创建所有表
    conn.execute(
        "CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        )",
        [],
    ).map_err(|e| e.to_string())?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS templates (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        )",
        [],
    ).map_err(|e| e.to_string())?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS template_stages (
            id TEXT PRIMARY KEY,
            template_id TEXT NOT NULL,
            name TEXT NOT NULL,
            sort_order INTEGER NOT NULL,
            parallel_group INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            FOREIGN KEY (template_id) REFERENCES templates(id) ON DELETE CASCADE
        )",
        [],
    ).map_err(|e| e.to_string())?;

    // 迁移：如果 template_stages 表没有 updated_at 字段，则添加
    let has_updated_at: i32 = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('template_stages') WHERE name='updated_at'",
        [],
        |row| row.get(0),
    ).map_err(|e| e.to_string())?;
    if has_updated_at == 0 {
        conn.execute("ALTER TABLE template_stages ADD COLUMN updated_at TEXT", [])
            .map_err(|e| e.to_string())?;
        conn.execute("UPDATE template_stages SET updated_at = datetime('now', 'localtime') WHERE updated_at IS NULL", [])
            .map_err(|e| e.to_string())?;
    }

    // 迁移：如果 template_stages 表没有 parallel_group 字段，则添加
    let has_parallel_group: i32 = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('template_stages') WHERE name='parallel_group'",
        [],
        |row| row.get(0),
    ).map_err(|e| e.to_string())?;
    if has_parallel_group == 0 {
        conn.execute("ALTER TABLE template_stages ADD COLUMN parallel_group INTEGER NOT NULL DEFAULT 0", [])
            .map_err(|e| e.to_string())?;
    }

    conn.execute(
        "CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            parent_id TEXT,
            sort_order INTEGER NOT NULL DEFAULT 0,
            template_id TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            FOREIGN KEY (parent_id) REFERENCES projects(id) ON DELETE CASCADE,
            FOREIGN KEY (template_id) REFERENCES templates(id)
        )",
        [],
    ).map_err(|e| e.to_string())?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS stages (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            name TEXT NOT NULL,
            sort_order INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT '未解锁',
            parallel_group INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
        )",
        [],
    ).map_err(|e| e.to_string())?;

    // 迁移：如果 stages 表没有 parallel_group 字段，则添加
    let has_parallel_group_stages: i32 = conn.query_row(
        "SELECT COUNT(*) FROM pragma_table_info('stages') WHERE name='parallel_group'",
        [],
        |row| row.get(0),
    ).map_err(|e| e.to_string())?;
    if has_parallel_group_stages == 0 {
        conn.execute("ALTER TABLE stages ADD COLUMN parallel_group INTEGER NOT NULL DEFAULT 0", [])
            .map_err(|e| e.to_string())?;
    }

    conn.execute(
        "CREATE TABLE IF NOT EXISTS tasks (
            id TEXT PRIMARY KEY,
            stage_id TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT,
            status TEXT NOT NULL DEFAULT '未开始',
            task_type TEXT NOT NULL DEFAULT '原生',
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
            FOREIGN KEY (stage_id) REFERENCES stages(id) ON DELETE CASCADE
        )",
        [],
    ).map_err(|e| e.to_string())?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS operation_logs (
            id TEXT PRIMARY KEY,
            action TEXT NOT NULL,
            target_type TEXT NOT NULL,
            target_id TEXT,
            target_name TEXT,
            detail TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        )",
        [],
    ).map_err(|e| e.to_string())?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS permission_state (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            is_admin INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
        )",
        [],
    ).map_err(|e| e.to_string())?;

    // 初始化权限表（只有一行）
    conn.execute(
        "INSERT OR IGNORE INTO permission_state (id, is_admin) VALUES (1, 0)",
        [],
    ).map_err(|e| e.to_string())?;

    // 检查是否已存在欢迎语设置，不存在则插入
    let welcome_exists: i32 = conn.query_row(
        "SELECT COUNT(*) FROM settings WHERE key = 'welcome_message'",
        [],
        |row| row.get(0),
    ).map_err(|e| e.to_string())?;

    if welcome_exists == 0 {
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('welcome_message', '欢迎使用产品开发流程管控工具')",
            [],
        ).map_err(|e| e.to_string())?;
    }

    // 检查是否已存在密码设置
    let pwd_exists: i32 = conn.query_row(
        "SELECT COUNT(*) FROM settings WHERE key = 'admin_password'",
        [],
        |row| row.get(0),
    ).map_err(|e| e.to_string())?;

    if pwd_exists == 0 {
        conn.execute(
            "INSERT INTO settings (key, value) VALUES ('admin_password', 'admin123')",
            [],
        ).map_err(|e| e.to_string())?;
    }

    conn.execute(
        "CREATE TABLE IF NOT EXISTS permission_config (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL DEFAULT 'true',
            description TEXT NOT NULL DEFAULT ''
        )",
        [],
    ).map_err(|e| e.to_string())?;

    // 初始化权限配置默认值
    let perm_defaults = vec![
        ("unlocked_stage_edit", "true", "普通用户可在未解锁阶段新增/编辑任务"),
        ("unlocked_stage_progress", "false", "普通用户可在未解锁阶段切换任务状态"),
        ("done_stage_native_lock", "true", "已完结阶段原生任务锁定（不可编辑/删除/切换）"),
        ("done_stage_backlog_free", "true", "已完结阶段回溯增补任务可自由操作"),
        ("template_manage_admin_only", "true", "模板管理仅管理员可操作"),
        ("export_admin_only", "true", "数据导出仅管理员可操作"),
        ("settings_admin_only", "true", "系统设置修改仅管理员可操作"),
    ];
    for (key, value, desc) in perm_defaults {
        conn.execute(
            "INSERT OR IGNORE INTO permission_config (key, value, description) VALUES (?, ?, ?)",
            params![key, value, desc],
        ).map_err(|e| e.to_string())?;
    }

    // 内置模板定义
    let builtin_templates: Vec<(&str, &str, Vec<(&str, i32)>)> = vec![
        ("标准产品开发流程", "需求梳理→对齐→原型→开发→SIT→UAT→预生产→上线", vec![
            ("需求梳理", 0), ("需求对齐", 0), ("原型设计", 0), ("技术开发", 0),
            ("SIT测试", 0), ("UAT测试", 0), ("预生产验证", 0), ("正式上线", 0),
        ]),
        ("Scrum敏捷迭代流程", "Backlog→Planning→开发→Daily Scrum→Review→Retrospective", vec![
            ("Product Backlog", 0), ("Sprint Planning", 0), ("Sprint开发", 0),
            ("Daily Scrum", 0), ("Sprint Review", 0), ("Sprint Retrospective", 0),
        ]),
        ("UI/UX设计流程", "用户研究→信息架构→线框图→视觉设计→原型→测试→交付", vec![
            ("用户研究", 0), ("信息架构", 0), ("线框图设计", 0),
            ("视觉设计", 0), ("原型制作", 0), ("用户测试", 0), ("设计交付", 0),
        ]),
        ("产品上线检查清单", "需求确认→开发完成→测试→验收→准备→发布→监控", vec![
            ("需求确认", 0), ("开发完成确认", 0), ("SIT测试", 0),
            ("UAT验收", 0), ("上线准备", 0), ("正式发布", 0), ("线上监控", 0),
        ]),
        ("项目管理通用流程", "启动→分析→设计→实施→测试→交付→复盘", vec![
            ("项目启动", 0), ("需求分析", 0), ("方案设计", 0),
            ("开发实施", 0), ("测试验证", 0), ("项目交付", 0), ("项目复盘", 0),
        ]),
        ("需求管理流程", "收集→分析→评审→排期→跟踪→验收", vec![
            ("需求收集", 0), ("需求分析", 0), ("需求评审", 0),
            ("优先级排期", 0), ("开发跟踪", 0), ("验收确认", 0),
        ]),
        ("技术开发流程", "技术方案→编码→评审→单测→集成→部署", vec![
            ("技术方案设计", 0), ("编码实现", 0), ("代码评审", 0),
            ("单元测试", 0), ("集成测试", 0), ("部署上线", 0),
        ]),
    ];

    let now_str = now();
    for (tpl_name, tpl_desc, tpl_stages) in builtin_templates {
        // 检查每个模板是否已存在
        let tpl_exists: i32 = conn.query_row(
            "SELECT COUNT(*) FROM templates WHERE name = ?",
            params![tpl_name],
            |row| row.get(0),
        ).map_err(|e| e.to_string())?;

        if tpl_exists == 0 {
            let tpl_id = new_id();
            conn.execute(
                "INSERT INTO templates (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                params![tpl_id, tpl_name, tpl_desc, now_str, now_str],
            ).map_err(|e| e.to_string())?;

            for (i, (stage_name, parallel_group)) in tpl_stages.iter().enumerate() {
                let stage_id = new_id();
                conn.execute(
                    "INSERT INTO template_stages (id, template_id, name, sort_order, parallel_group, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    params![stage_id, tpl_id, stage_name, i as i32, parallel_group, now_str, now_str],
                ).map_err(|e| e.to_string())?;
            }
        }
    }

    Ok(())
}

// ==================== 项目相关函数 ====================

pub fn get_projects(conn: &Connection) -> Result<Vec<Project>, String> {
    let mut stmt = conn.prepare(
        "SELECT id, name, parent_id, sort_order, template_id, created_at, updated_at FROM projects ORDER BY sort_order"
    ).map_err(|e| e.to_string())?;

    let projects = stmt.query_map([], |row| {
        Ok(Project {
            id: row.get(0)?,
            name: row.get(1)?,
            parent_id: row.get(2)?,
            sort_order: row.get(3)?,
            template_id: row.get(4)?,
            created_at: row.get(5)?,
            updated_at: row.get(6)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    Ok(projects)
}

pub fn get_project_tree(conn: &Connection) -> Result<Vec<ProjectTreeNode>, String> {
    let projects = get_projects(conn)?;
    let mut tree = Vec::new();

    for p in &projects {
        if p.parent_id.is_none() {
            let children = projects.iter()
                .filter(|c| c.parent_id.as_deref() == Some(p.id.as_str()))
                .map(|c| ProjectTreeNode {
                    id: c.id.clone(),
                    name: c.name.clone(),
                    parent_id: c.parent_id.clone(),
                    sort_order: c.sort_order,
                    children: vec![],
                })
                .collect();
            tree.push(ProjectTreeNode {
                id: p.id.clone(),
                name: p.name.clone(),
                parent_id: p.parent_id.clone(),
                sort_order: p.sort_order,
                children,
            });
        }
    }

    tree.sort_by_key(|p| p.sort_order);
    Ok(tree)
}

pub fn create_project(conn: &Connection, req: &CreateProjectRequest) -> Result<Project, String> {
    let id = new_id();
    let now_str = now();

    conn.execute(
        "INSERT INTO projects (id, name, parent_id, sort_order, template_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        params![id, req.name, req.parent_id, req.sort_order, req.template_id, now_str, now_str],
    ).map_err(|e| e.to_string())?;

    // 如果选择了模板，复制模板阶段到项目
    if let Some(ref template_id) = req.template_id {
        let mut stmt = conn.prepare(
            "SELECT id, name, sort_order, parallel_group FROM template_stages WHERE template_id = ? ORDER BY sort_order"
        ).map_err(|e| e.to_string())?;

        let template_stages = stmt.query_map(params![template_id], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?, row.get::<_, i32>(2)?, row.get::<_, i32>(3)?))
        }).map_err(|e| e.to_string())?
        .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

        for (_, stage_name, sort_order, parallel_group) in template_stages {
            let stage_id = new_id();
            let stage_now = now();
            conn.execute(
                "INSERT INTO stages (id, project_id, name, sort_order, status, parallel_group, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                params![stage_id, id, stage_name, sort_order, "未解锁", parallel_group, stage_now, stage_now],
            ).map_err(|e| e.to_string())?;
        }

        // 第一个阶段设为"进行中"
        if let Ok(first_stage_id) = conn.query_row(
            "SELECT id FROM stages WHERE project_id = ? ORDER BY sort_order LIMIT 1",
            params![id],
            |row| row.get::<_, String>(0)
        ) {
            conn.execute(
                "UPDATE stages SET status = '进行中' WHERE id = ?",
                params![first_stage_id],
            ).map_err(|e| e.to_string())?;
        }
    }

    add_log(conn, "新建项目", "项目", Some(&id), Some(&req.name), Some(&format!("模板ID: {:?}", req.template_id)))?;

    Ok(Project {
        id,
        name: req.name.clone(),
        parent_id: req.parent_id.clone(),
        sort_order: req.sort_order,
        template_id: req.template_id.clone(),
        created_at: now_str.clone(),
        updated_at: now_str.clone(),
    })
}

pub fn update_project(conn: &Connection, req: &UpdateProjectRequest) -> Result<bool, String> {
    let now_str = now();
    if let Some(ref name) = req.name {
        conn.execute(
            "UPDATE projects SET name = ?, updated_at = ? WHERE id = ?",
            params![name, now_str, req.id],
        ).map_err(|e| e.to_string())?;
        add_log(conn, "重命名项目", "项目", Some(&req.id), Some(name), None)?;
    }
    if let Some(sort_order) = req.sort_order {
        conn.execute(
            "UPDATE projects SET sort_order = ?, updated_at = ? WHERE id = ?",
            params![sort_order, now_str, req.id],
        ).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

pub fn delete_project(conn: &Connection, id: &str) -> Result<bool, String> {
    let name: String = conn.query_row("SELECT name FROM projects WHERE id = ?", params![id], |row| row.get(0)).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM projects WHERE id = ?", params![id]).map_err(|e| e.to_string())?;
    add_log(conn, "删除项目", "项目", Some(id), Some(&name), None)?;
    Ok(true)
}

pub fn reorder_projects(conn: &Connection, ids: &[String]) -> Result<bool, String> {
    let now_str = now();
    for (i, id) in ids.iter().enumerate() {
        conn.execute(
            "UPDATE projects SET sort_order = ?, updated_at = ? WHERE id = ?",
            params![i as i32, now_str, id],
        ).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

// ==================== 阶段相关函数 ====================

pub fn get_stages(conn: &Connection, project_id: &str) -> Result<Vec<Stage>, String> {
    let mut stmt = conn.prepare(
        "SELECT id, project_id, name, sort_order, status, parallel_group, created_at, updated_at FROM stages WHERE project_id = ? ORDER BY sort_order"
    ).map_err(|e| e.to_string())?;

    let stages = stmt.query_map(params![project_id], |row| {
        Ok(Stage {
            id: row.get(0)?,
            project_id: row.get(1)?,
            name: row.get(2)?,
            sort_order: row.get(3)?,
            status: row.get(4)?,
            parallel_group: row.get(5)?,
            created_at: row.get(6)?,
            updated_at: row.get(7)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    Ok(stages)
}

pub fn create_stage(conn: &Connection, req: &CreateStageRequest) -> Result<Stage, String> {
    let id = new_id();
    let now_str = now();
    let parallel_group = req.parallel_group.unwrap_or(0);
    conn.execute(
        "INSERT INTO stages (id, project_id, name, sort_order, status, parallel_group, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        params![id, req.project_id, req.name, req.sort_order, "未解锁", parallel_group, now_str, now_str],
    ).map_err(|e| e.to_string())?;

    add_log(conn, "新增阶段", "阶段", Some(&id), Some(&req.name), Some(&format!("并行组: {}", parallel_group)))?;

    Ok(Stage {
        id,
        project_id: req.project_id.clone(),
        name: req.name.clone(),
        sort_order: req.sort_order,
        status: "未解锁".to_string(),
        parallel_group,
        created_at: now_str.clone(),
        updated_at: now_str,
    })
}

pub fn update_stage(conn: &Connection, req: &UpdateStageRequest) -> Result<bool, String> {
    let now_str = now();
    if let Some(ref name) = req.name {
        conn.execute(
            "UPDATE stages SET name = ?, updated_at = ? WHERE id = ?",
            params![name, now_str, req.id],
        ).map_err(|e| e.to_string())?;
        add_log(conn, "重命名阶段", "阶段", Some(&req.id), Some(name), None)?;
    }
    if let Some(parallel_group) = req.parallel_group {
        conn.execute(
            "UPDATE stages SET parallel_group = ?, updated_at = ? WHERE id = ?",
            params![parallel_group, now_str, req.id],
        ).map_err(|e| e.to_string())?;
        add_log(conn, "修改阶段并行组", "阶段", Some(&req.id), None, Some(&format!("并行组: {}", parallel_group)))?;
    }
    Ok(true)
}

pub fn delete_stage(conn: &Connection, id: &str) -> Result<bool, String> {
    let name: String = conn.query_row("SELECT name FROM stages WHERE id = ?", params![id], |row| row.get(0)).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM stages WHERE id = ?", params![id]).map_err(|e| e.to_string())?;
    add_log(conn, "删除阶段", "阶段", Some(id), Some(&name), None)?;
    Ok(true)
}

pub fn reorder_stages(conn: &Connection, project_id: &str, ids: &[String]) -> Result<bool, String> {
    let now_str = now();
    for (i, id) in ids.iter().enumerate() {
        conn.execute(
            "UPDATE stages SET sort_order = ?, updated_at = ? WHERE id = ? AND project_id = ?",
            params![i as i32, now_str, id, project_id],
        ).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

// 重新计算阶段状态（支持并行组解锁）
pub fn recalculate_stage_status(conn: &Connection, project_id: &str) -> Result<Vec<Stage>, String> {
    let stages = get_stages(conn, project_id)?;
    let now_str = now();
    let n = stages.len();
    let original_statuses: Vec<String> = stages.iter().map(|s| s.status.clone()).collect();

    // 第一遍：计算各阶段任务完成情况
    let mut stage_stats: Vec<(bool, bool, bool)> = Vec::new(); // (is_completed, has_tasks, has_backlog_pending)
    for stage in &stages {
        if stage.status == "已完结" || stage.status == "有增补" {
            let stats = get_task_stats(conn, &stage.id)?;
            // 检查是否有回溯增补任务处于未完成状态
            let backlog_pending: i32 = conn.query_row(
                "SELECT COUNT(*) FROM tasks WHERE stage_id = ? AND task_type = '回溯增补' AND status IN ('未开始', '进行中')",
                params![stage.id],
                |row| row.get(0),
            ).map_err(|e| e.to_string())?;
            let has_backlog = backlog_pending > 0;
            let is_completed = !has_backlog && stats.done + stats.skipped >= stats.total && stats.total > 0;
            let has_tasks = stats.total > 0;
            stage_stats.push((is_completed, has_tasks, has_backlog));
        } else {
            let stats = get_task_stats(conn, &stage.id)?;
            let is_completed = stats.done + stats.skipped >= stats.total && stats.total > 0;
            let has_tasks = stats.total > 0;
            stage_stats.push((is_completed, has_tasks, false));
        }
    }

    // 第二遍：计算各阶段的新状态（存入临时向量，不改动stages）
    let mut new_statuses = original_statuses.clone();

    for i in 0..n {
        let (is_completed, _, has_backlog) = stage_stats[i];
        let current_status = &original_statuses[i];

        if current_status == "已完结" || current_status == "有增补" {
            if has_backlog {
                new_statuses[i] = "有增补".to_string();
            } else if is_completed {
                new_statuses[i] = "已完结".to_string();
            }
            continue;
        }

        let pg = stages[i].parallel_group;

        if pg > 0 {
            // 并行组阶段：检查前面是否有未解锁的非并行阶段阻塞
            let mut blocked = false;
            if i > 0 {
                let prev = &stages[i - 1];
                if prev.parallel_group == 0 && new_statuses[i - 1] != "已完结" {
                    blocked = true;
                }
            }

            if blocked {
                new_statuses[i] = "未解锁".to_string();
            } else {
                if is_completed {
                    new_statuses[i] = "已完结".to_string();
                } else {
                    new_statuses[i] = "进行中".to_string();
                }
                // 同组其他阶段也对应更新
                for j in 0..n {
                    if j != i && stages[j].parallel_group == pg && original_statuses[j] != "已完结" && original_statuses[j] != "有增补" {
                        let (grp_completed, _, _) = stage_stats[j];
                        new_statuses[j] = if grp_completed { "已完结".to_string() } else { "进行中".to_string() };
                    }
                }
            }
        } else {
            // 非并行阶段：线性解锁
            if i == 0 {
                new_statuses[i] = if is_completed { "已完结".to_string() } else { "进行中".to_string() };
            } else {
                let prev = &stages[i - 1];
                let can_unlock = if prev.parallel_group > 0 {
                    // 前一个是并行组，检查整个组是否都已完结
                    stages.iter().enumerate().all(|(j, s)| {
                        !(s.parallel_group == prev.parallel_group && new_statuses[j] != "已完结")
                    })
                } else {
                    new_statuses[i - 1] == "已完结"
                };
                if can_unlock {
                    new_statuses[i] = if is_completed { "已完结".to_string() } else { "进行中".to_string() };
                } else {
                    new_statuses[i] = "未解锁".to_string();
                }
            }
        }
    }

    // 第三遍：应用新状态到数据库，并更新stages向量
    let mut updated_stages = stages;
    for (i, stage) in updated_stages.iter_mut().enumerate() {
        if new_statuses[i] != original_statuses[i] {
            stage.status = new_statuses[i].clone();

            conn.execute(
                "UPDATE stages SET status = ?, updated_at = ? WHERE id = ?",
                params![stage.status, now_str, stage.id],
            ).map_err(|e| e.to_string())?;

            if stage.status == "已完结" {
                add_log(conn, "系统自动完结阶段", "阶段", Some(&stage.id), Some(&stage.name), Some(&format!("原状态: {}", original_statuses[i])))?;
            } else if stage.status == "进行中" && original_statuses[i] == "未解锁" {
                add_log(conn, "系统解锁阶段", "阶段", Some(&stage.id), Some(&stage.name), None)?;
            }
        }
    }

    Ok(updated_stages)
}

// ==================== 任务相关函数 ====================

pub fn get_tasks(conn: &Connection, stage_id: &str) -> Result<Vec<Task>, String> {
    let mut stmt = conn.prepare(
        "SELECT id, stage_id, name, description, status, task_type, sort_order, created_at, updated_at FROM tasks WHERE stage_id = ? ORDER BY sort_order"
    ).map_err(|e| e.to_string())?;

    let tasks = stmt.query_map(params![stage_id], |row| {
        Ok(Task {
            id: row.get(0)?,
            stage_id: row.get(1)?,
            name: row.get(2)?,
            description: row.get(3)?,
            status: row.get(4)?,
            task_type: row.get(5)?,
            sort_order: row.get(6)?,
            created_at: row.get(7)?,
            updated_at: row.get(8)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    Ok(tasks)
}

pub fn create_task(conn: &Connection, req: &CreateTaskRequest) -> Result<Task, String> {
    let id = new_id();
    let now_str = now();

    // 判断阶段状态，确定任务类型
    let stage_status: String = conn.query_row(
        "SELECT status FROM stages WHERE id = ?",
        params![req.stage_id],
        |row| row.get(0),
    ).map_err(|e| e.to_string())?;

    let task_type = if stage_status == "已完结" { "回溯增补" } else { "原生" };

    conn.execute(
        "INSERT INTO tasks (id, stage_id, name, description, status, task_type, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        params![id, req.stage_id, req.name, req.description, "未开始", task_type, req.sort_order, now_str, now_str],
    ).map_err(|e| e.to_string())?;

    add_log(conn, "新增任务", "任务", Some(&id), Some(&req.name), Some(&format!("类型: {}", task_type)))?;

    Ok(Task {
        id,
        stage_id: req.stage_id.clone(),
        name: req.name.clone(),
        description: req.description.clone(),
        status: "未开始".to_string(),
        task_type: task_type.to_string(),
        sort_order: req.sort_order,
        created_at: now_str.clone(),
        updated_at: now_str.clone(),
    })
}

pub fn update_task(conn: &Connection, req: &UpdateTaskRequest) -> Result<bool, String> {
    let now_str = now();
    if let Some(ref name) = req.name {
        conn.execute("UPDATE tasks SET name = ?, updated_at = ? WHERE id = ?", params![name, now_str, req.id]).map_err(|e| e.to_string())?;
        add_log(conn, "重命名任务", "任务", Some(&req.id), Some(name), None)?;
    }
    if let Some(ref description) = req.description {
        conn.execute("UPDATE tasks SET description = ?, updated_at = ? WHERE id = ?", params![description, now_str, req.id]).map_err(|e| e.to_string())?;
        add_log(conn, "修改任务描述", "任务", Some(&req.id), None, Some(description))?;
    }
    if let Some(ref status) = req.status {
        conn.execute("UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?", params![status, now_str, req.id]).map_err(|e| e.to_string())?;
        // 获取任务名称用于日志
        let task_name: String = conn.query_row("SELECT name FROM tasks WHERE id = ?", params![req.id], |row| row.get(0)).unwrap_or_default();
        add_log(conn, "修改任务状态", "任务", Some(&req.id), Some(&task_name), Some(&format!("新状态: {}", status)))?;
    }
    Ok(true)
}

pub fn delete_task(conn: &Connection, id: &str) -> Result<bool, String> {
    let name: String = conn.query_row("SELECT name FROM tasks WHERE id = ?", params![id], |row| row.get(0)).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM tasks WHERE id = ?", params![id]).map_err(|e| e.to_string())?;
    add_log(conn, "删除任务", "任务", Some(id), Some(&name), None)?;
    Ok(true)
}

pub fn reorder_tasks(conn: &Connection, stage_id: &str, ids: &[String]) -> Result<bool, String> {
    let now_str = now();
    for (i, id) in ids.iter().enumerate() {
        conn.execute(
            "UPDATE tasks SET sort_order = ?, updated_at = ? WHERE id = ? AND stage_id = ?",
            params![i as i32, now_str, id, stage_id],
        ).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

pub fn get_task_stats(conn: &Connection, stage_id: &str) -> Result<TaskStats, String> {
    let mut stmt = conn.prepare(
        "SELECT status, COUNT(*) FROM tasks WHERE stage_id = ? GROUP BY status"
    ).map_err(|e| e.to_string())?;

    let rows = stmt.query_map(params![stage_id], |row| {
        Ok((row.get::<_, String>(0)?, row.get::<_, i32>(1)?))
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    let mut stats = TaskStats { total: 0, done: 0, skipped: 0 };
    for (status, count) in rows {
        stats.total += count;
        if status == "已完成" {
            stats.done = count;
        } else if status == "已跳过" {
            stats.skipped = count;
        }
    }

    Ok(stats)
}

// ==================== 模板相关函数 ====================

pub fn get_templates(conn: &Connection) -> Result<Vec<Template>, String> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, created_at, updated_at FROM templates ORDER BY created_at"
    ).map_err(|e| e.to_string())?;

    let templates = stmt.query_map([], |row| {
        Ok(Template {
            id: row.get(0)?,
            name: row.get(1)?,
            description: row.get(2)?,
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    Ok(templates)
}

pub fn get_template_with_stages(conn: &Connection, template_id: &str) -> Result<(Template, Vec<TemplateStage>), String> {
    let template: Template = conn.query_row(
        "SELECT id, name, description, created_at, updated_at FROM templates WHERE id = ?",
        params![template_id],
        |row| Ok(Template {
            id: row.get(0)?,
            name: row.get(1)?,
            description: row.get(2)?,
            created_at: row.get(3)?,
            updated_at: row.get(4)?,
        })
    ).map_err(|e| e.to_string())?;

    let mut stmt = conn.prepare(
        "SELECT id, template_id, name, sort_order, parallel_group, created_at FROM template_stages WHERE template_id = ? ORDER BY sort_order"
    ).map_err(|e| e.to_string())?;

    let stages = stmt.query_map(params![template_id], |row| {
        Ok(TemplateStage {
            id: row.get(0)?,
            template_id: row.get(1)?,
            name: row.get(2)?,
            sort_order: row.get(3)?,
            parallel_group: row.get(4)?,
            created_at: row.get(5)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    Ok((template, stages))
}

pub fn create_template(conn: &Connection, name: &str, description: Option<&str>) -> Result<Template, String> {
    let id = new_id();
    let now_str = now();
    conn.execute(
        "INSERT INTO templates (id, name, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        params![id, name, description, now_str, now_str],
    ).map_err(|e| e.to_string())?;

    add_log(conn, "新建模板", "模板", Some(&id), Some(name), None)?;

    Ok(Template {
        id,
        name: name.to_string(),
        description: description.map(|s| s.to_string()),
        created_at: now_str.clone(),
        updated_at: now_str.clone(),
    })
}

pub fn update_template(conn: &Connection, id: &str, name: Option<&str>, description: Option<&str>) -> Result<bool, String> {
    let now_str = now();
    if let Some(n) = name {
        conn.execute("UPDATE templates SET name = ?, updated_at = ? WHERE id = ?", params![n, now_str, id]).map_err(|e| e.to_string())?;
    }
    if let Some(d) = description {
        conn.execute("UPDATE templates SET description = ?, updated_at = ? WHERE id = ?", params![d, now_str, id]).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

pub fn delete_template(conn: &Connection, id: &str) -> Result<bool, String> {
    let name: String = conn.query_row("SELECT name FROM templates WHERE id = ?", params![id], |row| row.get(0)).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM templates WHERE id = ?", params![id]).map_err(|e| e.to_string())?;
    add_log(conn, "删除模板", "模板", Some(id), Some(&name), None)?;
    Ok(true)
}

pub fn create_template_stage(conn: &Connection, template_id: &str, name: &str, sort_order: i32, parallel_group: Option<i32>) -> Result<TemplateStage, String> {
    let id = new_id();
    let now_str = now();
    let pg = parallel_group.unwrap_or(0);
    conn.execute(
        "INSERT INTO template_stages (id, template_id, name, sort_order, parallel_group, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        params![id, template_id, name, sort_order, pg, now_str, now_str],
    ).map_err(|e| e.to_string())?;

    Ok(TemplateStage {
        id,
        template_id: template_id.to_string(),
        name: name.to_string(),
        sort_order,
        parallel_group: pg,
        created_at: now_str.clone(),
    })
}

pub fn update_template_stage(conn: &Connection, id: &str, name: Option<&str>, sort_order: Option<i32>, parallel_group: Option<i32>) -> Result<bool, String> {
    let now_str = now();
    if let Some(n) = name {
        conn.execute("UPDATE template_stages SET name = ?, updated_at = ? WHERE id = ?", params![n, now_str, id]).map_err(|e| e.to_string())?;
    }
    if let Some(s) = sort_order {
        conn.execute("UPDATE template_stages SET sort_order = ?, updated_at = ? WHERE id = ?", params![s, now_str, id]).map_err(|e| e.to_string())?;
    }
    if let Some(pg) = parallel_group {
        conn.execute("UPDATE template_stages SET parallel_group = ?, updated_at = ? WHERE id = ?", params![pg, now_str, id]).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

pub fn delete_template_stage(conn: &Connection, id: &str) -> Result<bool, String> {
    conn.execute("DELETE FROM template_stages WHERE id = ?", params![id]).map_err(|e| e.to_string())?;
    Ok(true)
}

// ==================== 权限相关函数 ====================

pub fn get_permission(conn: &Connection) -> Result<bool, String> {
    let is_admin: i32 = conn.query_row("SELECT is_admin FROM permission_state WHERE id = 1", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    Ok(is_admin == 1)
}

pub fn set_permission(conn: &Connection, password: Option<&str>) -> Result<(bool, String), String> {
    if let Some(pwd) = password {
        // 切换到管理员
        let saved_pwd: String = conn.query_row("SELECT value FROM settings WHERE key = 'admin_password'", [], |row| row.get(0))
            .map_err(|e| e.to_string())?;
        if pwd == saved_pwd {
            conn.execute("UPDATE permission_state SET is_admin = 1, updated_at = ? WHERE id = 1", params![now()])
                .map_err(|e| e.to_string())?;
            add_log(conn, "切换为管理员", "系统", None, None, None)?;
            Ok((true, "已切换为管理员".to_string()))
        } else {
            Ok((false, "密码错误".to_string()))
        }
    } else {
        // 切换回普通用户
        conn.execute("UPDATE permission_state SET is_admin = 0, updated_at = ? WHERE id = 1", params![now()])
            .map_err(|e| e.to_string())?;
        add_log(conn, "切换为普通用户", "系统", None, None, None)?;
        Ok((false, "已切换为普通用户".to_string()))
    }
}

// ==================== 设置相关函数 ====================

pub fn get_setting(conn: &Connection, key: &str) -> Result<Option<String>, String> {
    let result: Result<String, _> = conn.query_row("SELECT value FROM settings WHERE key = ?", params![key], |row| row.get(0));
    match result {
        Ok(value) => Ok(Some(value)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

pub fn set_setting(conn: &Connection, key: &str, value: &str) -> Result<bool, String> {
    let now_str = now();
    conn.execute(
        "INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
        params![key, value, now_str],
    ).map_err(|e| e.to_string())?;
    Ok(true)
}

// ==================== 日志相关函数 ====================

pub fn add_log(conn: &Connection, action: &str, target_type: &str, target_id: Option<&str>, target_name: Option<&str>, detail: Option<&str>) -> Result<bool, String> {
    let id = new_id();
    let now_str = now();
    conn.execute(
        "INSERT INTO operation_logs (id, action, target_type, target_id, target_name, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        params![id, action, target_type, target_id, target_name, detail, now_str],
    ).map_err(|e| e.to_string())?;
    Ok(true)
}

pub fn get_logs(conn: &Connection, limit: Option<i32>) -> Result<Vec<OperationLog>, String> {
    let limit = limit.unwrap_or(100);
    let mut stmt = conn.prepare(
        "SELECT id, action, target_type, target_id, target_name, detail, created_at FROM operation_logs ORDER BY created_at DESC LIMIT ?"
    ).map_err(|e| e.to_string())?;

    let logs = stmt.query_map(params![limit], |row| {
        Ok(OperationLog {
            id: row.get(0)?,
            action: row.get(1)?,
            target_type: row.get(2)?,
            target_id: row.get(3)?,
            target_name: row.get(4)?,
            detail: row.get(5)?,
            created_at: row.get(6)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    Ok(logs)
}

// ==================== 数据导出 ====================

pub fn export_all_data(conn: &Connection) -> Result<String, String> {
    #[derive(Serialize)]
    struct ExportData {
        projects: Vec<Project>,
        stages: Vec<Stage>,
        tasks: Vec<Task>,
        templates: Vec<Template>,
        template_stages: Vec<TemplateStage>,
        logs: Vec<OperationLog>,
        settings: Vec<Setting>,
        exported_at: String,
    }

    let projects = get_projects(conn)?;
    let templates = get_templates(conn)?;

    let mut stages = Vec::new();
    for p in &projects {
        if let Ok(s) = get_stages(conn, &p.id) {
            stages.extend(s);
        }
    }

    let mut tasks = Vec::new();
    for s in &stages {
        if let Ok(t) = get_tasks(&conn, &s.id) {
            tasks.extend(t);
        }
    }

    let mut template_stages = Vec::new();
    for t in &templates {
        if let Ok((_, ts)) = get_template_with_stages(conn, &t.id) {
            template_stages.extend(ts);
        }
    }

    let mut stmt = conn.prepare("SELECT key, value, updated_at FROM settings").map_err(|e| e.to_string())?;
    let settings = stmt.query_map([], |row| {
        Ok(Setting {
            key: row.get(0)?,
            value: row.get(1)?,
            updated_at: row.get(2)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    let logs = get_logs(conn, None)?;

    let export_data = ExportData {
        projects,
        stages,
        tasks,
        templates,
        template_stages,
        logs,
        settings,
        exported_at: now(),
    };

    serde_json::to_string_pretty(&export_data).map_err(|e| e.to_string())
}

// ==================== 权限配置函数 ====================

pub fn get_all_permission_config(conn: &Connection) -> Result<Vec<PermissionConfigItem>, String> {
    let mut stmt = conn.prepare(
        "SELECT key, value, description FROM permission_config ORDER BY key"
    ).map_err(|e| e.to_string())?;

    let configs = stmt.query_map([], |row| {
        Ok(PermissionConfigItem {
            key: row.get(0)?,
            value: row.get(1)?,
            description: row.get(2)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<SqlResult<Vec<_>>>().map_err(|e| e.to_string())?;

    Ok(configs)
}

pub fn set_permission_config(conn: &Connection, key: &str, value: &str) -> Result<bool, String> {
    conn.execute(
        "INSERT OR REPLACE INTO permission_config (key, value, description) VALUES (?, ?, COALESCE((SELECT description FROM permission_config WHERE key = ?), ''))",
        params![key, value, key],
    ).map_err(|e| e.to_string())?;
    Ok(true)
}

pub fn reset_permission_config(conn: &Connection) -> Result<bool, String> {
    let defaults = vec![
        ("unlocked_stage_edit", "true"),
        ("unlocked_stage_progress", "false"),
        ("done_stage_native_lock", "true"),
        ("done_stage_backlog_free", "true"),
        ("template_manage_admin_only", "true"),
        ("export_admin_only", "true"),
        ("settings_admin_only", "true"),
    ];
    for (key, value) in defaults {
        conn.execute(
            "INSERT OR REPLACE INTO permission_config (key, value, description) VALUES (?, ?, COALESCE((SELECT description FROM permission_config WHERE key = ?), ''))",
            params![key, value, key],
        ).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

pub fn check_permission(conn: &Connection, is_admin: bool, key: &str) -> Result<bool, String> {
    if is_admin {
        return Ok(true);
    }
    let value: String = conn.query_row(
        "SELECT value FROM permission_config WHERE key = ?",
        params![key],
        |row| row.get(0),
    ).map_err(|e| e.to_string())?;
    Ok(value == "true")
}

// ==================== 日志删除函数 ====================

pub fn delete_logs_by_ids(conn: &Connection, ids: &[String]) -> Result<bool, String> {
    for id in ids {
        conn.execute("DELETE FROM operation_logs WHERE id = ?", params![id])
            .map_err(|e| e.to_string())?;
    }
    Ok(true)
}

pub fn delete_logs_by_date_range(conn: &Connection, from_date: &str, to_date: &str) -> Result<bool, String> {
    conn.execute(
        "DELETE FROM operation_logs WHERE created_at >= ? AND created_at <= ?",
        params![from_date, to_date],
    ).map_err(|e| e.to_string())?;
    Ok(true)
}

pub fn clear_all_logs(conn: &Connection) -> Result<bool, String> {
    conn.execute("DELETE FROM operation_logs", []).map_err(|e| e.to_string())?;
    Ok(true)
}
