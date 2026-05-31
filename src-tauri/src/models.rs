use serde::{Deserialize, Serialize};
use chrono::Local;

#[derive(Debug, Serialize, Deserialize)]
pub struct Project {
    pub id: String,
    pub name: String,
    pub parent_id: Option<String>,
    pub sort_order: i32,
    pub template_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Stage {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub sort_order: i32,
    pub status: String,
    pub parallel_group: i32,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Task {
    pub id: String,
    pub stage_id: String,
    pub name: String,
    pub description: Option<String>,
    pub status: String,
    pub task_type: String,
    pub sort_order: i32,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Template {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TemplateStage {
    pub id: String,
    pub template_id: String,
    pub name: String,
    pub sort_order: i32,
    pub parallel_group: i32,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct OperationLog {
    pub id: String,
    pub action: String,
    pub target_type: String,
    pub target_id: Option<String>,
    pub target_name: Option<String>,
    pub detail: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Setting {
    pub key: String,
    pub value: String,
    pub updated_at: String,
}

// 请求参数结构体
#[derive(Deserialize)]
pub struct CreateProjectRequest {
    pub name: String,
    pub parent_id: Option<String>,
    pub template_id: Option<String>,
    pub sort_order: i32,
}

#[derive(Deserialize)]
pub struct UpdateProjectRequest {
    pub id: String,
    pub name: Option<String>,
    pub sort_order: Option<i32>,
}

#[derive(Deserialize)]
pub struct CreateStageRequest {
    pub project_id: String,
    pub name: String,
    pub sort_order: i32,
    pub parallel_group: Option<i32>,
}

#[derive(Deserialize)]
pub struct UpdateStageRequest {
    pub id: String,
    pub name: Option<String>,
    pub parallel_group: Option<i32>,
}

#[derive(Deserialize)]
pub struct CreateTaskRequest {
    pub stage_id: String,
    pub name: String,
    pub description: Option<String>,
    pub sort_order: i32,
}

#[derive(Deserialize)]
pub struct UpdateTaskRequest {
    pub id: String,
    pub name: Option<String>,
    pub description: Option<String>,
    pub status: Option<String>,
}

#[derive(Deserialize)]
pub struct ReorderRequest {
    pub ids: Vec<String>,
}

#[derive(Deserialize)]
pub struct SetPermissionRequest {
    pub password: Option<String>,
}

#[derive(Serialize)]
pub struct PermissionResponse {
    pub is_admin: bool,
    pub message: String,
}

#[derive(Serialize)]
pub struct TaskStats {
    pub total: i32,
    pub done: i32,
    pub skipped: i32,
}

#[derive(Serialize)]
pub struct ProjectTreeNode {
    pub id: String,
    pub name: String,
    pub parent_id: Option<String>,
    pub sort_order: i32,
    pub children: Vec<ProjectTreeNode>,
}

// ==================== 权限配置 ====================

#[derive(Serialize, Deserialize, Clone)]
pub struct PermissionConfigItem {
    pub key: String,
    pub value: String,
    pub description: String,
}

// ==================== 日志删除请求 ====================

#[derive(Deserialize)]
pub struct DeleteLogsRequest {
    pub ids: Option<Vec<String>>,
    pub from_date: Option<String>,
    pub to_date: Option<String>,
    pub clear_all: Option<bool>,
}

pub fn now() -> String {
    Local::now().format("%Y-%m-%d %H:%M:%S").to_string()
}

pub fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}
