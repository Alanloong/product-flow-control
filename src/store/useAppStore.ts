import { create } from 'zustand';
import { ProjectTreeNode, Project, Stage, Task, Template, TemplateStage, PermissionResponse, OperationLog } from './types';

interface AppState {
  // 项目树
  projectTree: ProjectTreeNode[];
  selectedProjectId: string | null;
  selectedProject: Project | null;
  loading: boolean;

  // 阶段和任务
  stages: Stage[];
  tasksByStage: Record<string, Task[]>;
  stageTaskStats: Record<string, { total: number; done: number; skipped: number }>;

  // 模板
  templates: Template[];
  selectedTemplateStages: TemplateStage[];

  // 权限
  isAdmin: boolean;

  // 设置
  welcomeMessage: string;

  // 日志
  logs: OperationLog[];

  // Actions
  setProjectTree: (tree: ProjectTreeNode[]) => void;
  setSelectedProject: (id: string | null, project?: Project | null) => void;
  setStages: (stages: Stage[]) => void;
  setTasks: (stageId: string, tasks: Task[]) => void;
  setTaskStats: (stageId: string, stats: { total: number; done: number; skipped: number }) => void;
  setTemplates: (templates: Template[]) => void;
  setSelectedTemplateStages: (stages: TemplateStage[]) => void;
  setPermission: (isAdmin: boolean) => void;
  setWelcomeMessage: (msg: string) => void;
  setLogs: (logs: OperationLog[]) => void;
  setLoading: (loading: boolean) => void;
  clearProjectData: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  projectTree: [],
  selectedProjectId: null,
  selectedProject: null,
  loading: false,
  stages: [],
  tasksByStage: {},
  stageTaskStats: {},
  templates: [],
  selectedTemplateStages: [],
  isAdmin: false,
  welcomeMessage: '欢迎使用产品开发流程管控工具',
  logs: [],

  setProjectTree: (tree) => set({ projectTree: tree }),
  setSelectedProject: (id, project = null) => set({ selectedProjectId: id, selectedProject: project }),
  setStages: (stages) => set({ stages }),
  setTasks: (stageId, tasks) => set((state) => ({
    tasksByStage: { ...state.tasksByStage, [stageId]: tasks }
  })),
  setTaskStats: (stageId, stats) => set((state) => ({
    stageTaskStats: { ...state.stageTaskStats, [stageId]: stats }
  })),
  setTemplates: (templates) => set({ templates }),
  setSelectedTemplateStages: (stages) => set({ selectedTemplateStages: stages }),
  setPermission: (isAdmin) => set({ isAdmin }),
  setWelcomeMessage: (msg) => set({ welcomeMessage: msg }),
  setLogs: (logs) => set({ logs }),
  setLoading: (loading) => set({ loading }),
  clearProjectData: () => set({ stages: [], tasksByStage: {}, stageTaskStats: {} }),
}));
