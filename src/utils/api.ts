import { invoke } from '@tauri-apps/api/tauri';
import type {
  Project, Stage, Task, Template, TemplateStage,
  PermissionResponse, OperationLog, TaskStats, ProjectTreeNode, PermissionConfigItem
} from '../store/types';

export const api = {
  initDatabase: () => invoke<void>('init_database'),

  getProjects: () => invoke<Project[]>('get_projects'),
  getProjectTree: () => invoke<ProjectTreeNode[]>('get_project_tree'),
  createProject: (req: { name: string; parent_id?: string; template_id?: string; sort_order: number }) =>
    invoke<Project>('create_project', { req }),
  updateProject: (req: { id: string; name?: string; sort_order?: number }) =>
    invoke<boolean>('update_project', { req }),
  deleteProject: (id: string) => invoke<boolean>('delete_project', { id }),
  reorderProjects: (ids: string[]) => invoke<boolean>('reorder_projects', { ids }),

  getStages: (projectId: string) => invoke<Stage[]>('get_stages', { projectId }),
  createStage: (req: { project_id: string; name: string; sort_order: number; parallel_group?: number }) =>
    invoke<Stage>('create_stage', { req }),
  updateStage: (req: { id: string; name?: string; parallel_group?: number }) =>
    invoke<boolean>('update_stage', { req }),
  deleteStage: (id: string) => invoke<boolean>('delete_stage', { id }),
  reorderStages: (projectId: string, ids: string[]) =>
    invoke<boolean>('reorder_stages', { projectId, ids }),
  recalculateStageStatus: (projectId: string) =>
    invoke<Stage[]>('recalculate_stage_status', { projectId }),

  getTasks: (stageId: string) => invoke<Task[]>('get_tasks', { stageId }),
  createTask: (req: { stage_id: string; name: string; description?: string; sort_order: number }) =>
    invoke<Task>('create_task', { req }),
  updateTask: (req: { id: string; name?: string; description?: string; status?: string }) =>
    invoke<boolean>('update_task', { req }),
  deleteTask: (id: string) => invoke<boolean>('delete_task', { id }),
  reorderTasks: (stageId: string, ids: string[]) =>
    invoke<boolean>('reorder_tasks', { stageId, ids }),
  getStageTaskStats: (stageId: string) =>
    invoke<TaskStats>('get_stage_task_stats', { stageId }),

  getTemplates: () => invoke<Template[]>('get_templates'),
  getTemplateWithStages: (templateId: string) =>
    invoke<[Template, TemplateStage[]]>('get_template_with_stages', { templateId }),
  createTemplate: (name: string, description?: string) =>
    invoke<Template>('create_template', { name, description }),
  updateTemplate: (req: { id: string; name?: string; description?: string }) =>
    invoke<boolean>('update_template', req),
  deleteTemplate: (id: string) => invoke<boolean>('delete_template', { id }),
  createTemplateStage: (req: { templateId: string; name: string; sortOrder: number; parallelGroup?: number }) =>
    invoke<TemplateStage>('create_template_stage', req),
  updateTemplateStage: (req: { id: string; name?: string; sortOrder?: number; parallelGroup?: number }) =>
    invoke<boolean>('update_template_stage', req),
  deleteTemplateStage: (id: string) => invoke<boolean>('delete_template_stage', { id }),

  getPermission: () => invoke<PermissionResponse>('get_permission'),
  setPermission: (password?: string) => invoke<PermissionResponse>('set_permission', { req: { password } }),

  getSetting: (key: string) => invoke<string | null>('get_setting', { key }),
  setSetting: (key: string, value: string) => invoke<boolean>('set_setting', { key, value }),

  getOperationLogs: (limit?: number) => invoke<OperationLog[]>('get_operation_logs', { limit }),
  deleteOperationLogs: (req: { ids?: string[]; fromDate?: string; toDate?: string; clearAll?: boolean }) =>
    invoke<boolean>('delete_operation_logs', { req }),
  exportAllData: () => invoke<string>('export_all_data'),

  // 权限配置
  getPermissionConfig: () => invoke<PermissionConfigItem[]>('get_permission_config'),
  setPermissionConfig: (key: string, value: string) => invoke<boolean>('set_permission_config', { key, value }),
  resetPermissionConfig: () => invoke<boolean>('reset_permission_config'),
};
