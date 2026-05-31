export interface ProjectTreeNode {
  id: string;
  name: string;
  parent_id: string | null;
  sort_order: number;
  children: ProjectTreeNode[];
}

export interface Project {
  id: string;
  name: string;
  parent_id: string | null;
  sort_order: number;
  template_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Stage {
  id: string;
  project_id: string;
  name: string;
  sort_order: number;
  status: string;
  parallel_group: number;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  stage_id: string;
  name: string;
  description: string | null;
  status: string;
  task_type: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Template {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface TemplateStage {
  id: string;
  template_id: string;
  name: string;
  sort_order: number;
  parallel_group: number;
  created_at: string;
}

export interface OperationLog {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  target_name: string | null;
  detail: string | null;
  created_at: string;
}

export interface PermissionResponse {
  is_admin: boolean;
  message: string;
}

export interface TaskStats {
  total: number;
  done: number;
  skipped: number;
}

export interface PermissionConfigItem {
  key: string;
  value: string;
  description: string;
}
