use crate::models::*;
use crate::database as db;

// ==================== 项目命令 ====================

#[tauri::command]
pub fn init_database() -> Result<(), String> {
    db::init_db()
}

#[tauri::command]
pub fn get_projects() -> Result<Vec<Project>, String> {
    let conn = db::connect()?;
    db::get_projects(&conn)
}

#[tauri::command]
pub fn get_project_tree() -> Result<Vec<ProjectTreeNode>, String> {
    let conn = db::connect()?;
    db::get_project_tree(&conn)
}

#[tauri::command]
pub fn create_project(req: CreateProjectRequest) -> Result<Project, String> {
    let conn = db::connect()?;
    db::create_project(&conn, &req)
}

#[tauri::command]
pub fn update_project(req: UpdateProjectRequest) -> Result<bool, String> {
    let conn = db::connect()?;
    db::update_project(&conn, &req)
}

#[tauri::command]
pub fn delete_project(id: String) -> Result<bool, String> {
    let conn = db::connect()?;
    db::delete_project(&conn, &id)
}

#[tauri::command]
pub fn reorder_projects(ids: Vec<String>) -> Result<bool, String> {
    let conn = db::connect()?;
    db::reorder_projects(&conn, &ids)
}

// ==================== 阶段命令 ====================

#[tauri::command]
pub fn get_stages(project_id: String) -> Result<Vec<Stage>, String> {
    let conn = db::connect()?;
    db::get_stages(&conn, &project_id)
}

#[tauri::command]
pub fn create_stage(req: CreateStageRequest) -> Result<Stage, String> {
    let conn = db::connect()?;
    db::create_stage(&conn, &req)
}

#[tauri::command]
pub fn update_stage(req: UpdateStageRequest) -> Result<bool, String> {
    let conn = db::connect()?;
    db::update_stage(&conn, &req)
}

#[tauri::command]
pub fn delete_stage(id: String) -> Result<bool, String> {
    let conn = db::connect()?;
    db::delete_stage(&conn, &id)
}

#[tauri::command]
pub fn reorder_stages(project_id: String, ids: Vec<String>) -> Result<bool, String> {
    let conn = db::connect()?;
    db::reorder_stages(&conn, &project_id, &ids)
}

#[tauri::command]
pub fn recalculate_stage_status(project_id: String) -> Result<Vec<Stage>, String> {
    let conn = db::connect()?;
    db::recalculate_stage_status(&conn, &project_id)
}

// ==================== 任务命令 ====================

#[tauri::command]
pub fn get_tasks(stage_id: String) -> Result<Vec<Task>, String> {
    let conn = db::connect()?;
    db::get_tasks(&conn, &stage_id)
}

#[tauri::command]
pub fn create_task(req: CreateTaskRequest) -> Result<Task, String> {
    let conn = db::connect()?;
    db::create_task(&conn, &req)
}

#[tauri::command]
pub fn update_task(req: UpdateTaskRequest) -> Result<bool, String> {
    let conn = db::connect()?;
    db::update_task(&conn, &req)
}

#[tauri::command]
pub fn delete_task(id: String) -> Result<bool, String> {
    let conn = db::connect()?;
    db::delete_task(&conn, &id)
}

#[tauri::command]
pub fn reorder_tasks(stage_id: String, ids: Vec<String>) -> Result<bool, String> {
    let conn = db::connect()?;
    db::reorder_tasks(&conn, &stage_id, &ids)
}

#[tauri::command]
pub fn get_stage_task_stats(stage_id: String) -> Result<TaskStats, String> {
    let conn = db::connect()?;
    db::get_task_stats(&conn, &stage_id)
}

// ==================== 模板命令 ====================

#[tauri::command]
pub fn get_templates() -> Result<Vec<Template>, String> {
    let conn = db::connect()?;
    db::get_templates(&conn)
}

#[tauri::command]
pub fn get_template_with_stages(template_id: String) -> Result<(Template, Vec<TemplateStage>), String> {
    let conn = db::connect()?;
    db::get_template_with_stages(&conn, &template_id)
}

#[tauri::command]
pub fn create_template(name: String, description: Option<String>) -> Result<Template, String> {
    let conn = db::connect()?;
    db::create_template(&conn, &name, description.as_deref())
}

#[tauri::command]
pub fn update_template(id: String, name: Option<String>, description: Option<String>) -> Result<bool, String> {
    let conn = db::connect()?;
    db::update_template(&conn, &id, name.as_deref(), description.as_deref())
}

#[tauri::command]
pub fn delete_template(id: String) -> Result<bool, String> {
    let conn = db::connect()?;
    db::delete_template(&conn, &id)
}

#[tauri::command]
pub fn create_template_stage(template_id: String, name: String, sort_order: i32, parallel_group: Option<i32>) -> Result<TemplateStage, String> {
    let conn = db::connect()?;
    db::create_template_stage(&conn, &template_id, &name, sort_order, parallel_group)
}

#[tauri::command]
pub fn update_template_stage(id: String, name: Option<String>, sort_order: Option<i32>, parallel_group: Option<i32>) -> Result<bool, String> {
    let conn = db::connect()?;
    db::update_template_stage(&conn, &id, name.as_deref(), sort_order, parallel_group)
}

#[tauri::command]
pub fn delete_template_stage(id: String) -> Result<bool, String> {
    let conn = db::connect()?;
    db::delete_template_stage(&conn, &id)
}

// ==================== 权限命令 ====================

#[tauri::command]
pub fn get_permission() -> Result<PermissionResponse, String> {
    let conn = db::connect()?;
    let is_admin = db::get_permission(&conn)?;
    Ok(PermissionResponse {
        is_admin,
        message: if is_admin { "管理员".to_string() } else { "普通用户".to_string() },
    })
}

#[tauri::command]
pub fn set_permission(req: SetPermissionRequest) -> Result<PermissionResponse, String> {
    let conn = db::connect()?;
    let (is_admin, message) = db::set_permission(&conn, req.password.as_deref())?;
    Ok(PermissionResponse { is_admin, message })
}

// ==================== 权限配置命令 ====================

#[tauri::command]
pub fn get_permission_config() -> Result<Vec<PermissionConfigItem>, String> {
    let conn = db::connect()?;
    db::get_all_permission_config(&conn)
}

#[tauri::command]
pub fn set_permission_config(key: String, value: String) -> Result<bool, String> {
    let conn = db::connect()?;
    db::set_permission_config(&conn, &key, &value)
}

#[tauri::command]
pub fn reset_permission_config() -> Result<bool, String> {
    let conn = db::connect()?;
    db::reset_permission_config(&conn)
}

// ==================== 设置命令 ====================

#[tauri::command]
pub fn get_setting(key: String) -> Result<Option<String>, String> {
    let conn = db::connect()?;
    db::get_setting(&conn, &key)
}

#[tauri::command]
pub fn set_setting(key: String, value: String) -> Result<bool, String> {
    let conn = db::connect()?;
    db::set_setting(&conn, &key, &value)
}

// ==================== 日志命令 ====================

#[tauri::command]
pub fn get_operation_logs(limit: Option<i32>) -> Result<Vec<OperationLog>, String> {
    let conn = db::connect()?;
    db::get_logs(&conn, limit)
}

#[tauri::command]
pub fn delete_operation_logs(req: DeleteLogsRequest) -> Result<bool, String> {
    let conn = db::connect()?;
    if req.clear_all == Some(true) {
        db::clear_all_logs(&conn)
    } else if let Some(ref ids) = req.ids {
        db::delete_logs_by_ids(&conn, ids)
    } else if let (Some(ref from_date), Some(ref to_date)) = (&req.from_date, &req.to_date) {
        db::delete_logs_by_date_range(&conn, from_date, to_date)
    } else {
        Err("请指定删除条件".to_string())
    }
}

// ==================== 导出命令 ====================

#[tauri::command]
pub fn export_all_data() -> Result<String, String> {
    let conn = db::connect()?;
    db::export_all_data(&conn)
}
