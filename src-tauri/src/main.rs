#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod models;
mod database;
mod commands;

use commands::*;

fn main() {
    // 启动时强制重置为普通用户（PRD 8.2要求）
    if let Ok(conn) = database::connect() {
        let now_str = models::now();
        let _ = conn.execute(
            "UPDATE permission_state SET is_admin = 0, updated_at = ? WHERE id = 1",
            rusqlite::params![now_str],
        );
    }

    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            init_database,
            get_projects,
            get_project_tree,
            create_project,
            update_project,
            delete_project,
            reorder_projects,
            get_stages,
            create_stage,
            update_stage,
            delete_stage,
            reorder_stages,
            recalculate_stage_status,
            get_tasks,
            create_task,
            update_task,
            delete_task,
            reorder_tasks,
            get_stage_task_stats,
            get_templates,
            get_template_with_stages,
            create_template,
            update_template,
            delete_template,
            create_template_stage,
            update_template_stage,
            delete_template_stage,
            get_permission,
            set_permission,
            get_permission_config,
            set_permission_config,
            reset_permission_config,
            get_setting,
            set_setting,
            get_operation_logs,
            delete_operation_logs,
            export_all_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
