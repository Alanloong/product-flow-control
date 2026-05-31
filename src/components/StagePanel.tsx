import { useState, useRef, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../utils/api';
import { toast } from 'react-hot-toast';
import ConfirmDialog from './ConfirmDialog';
import TaskDialog from './TaskDialog';
import { Plus, MoreHorizontal, CheckCircle, SkipForward, Clock, Circle, ArrowRight, Lock } from 'lucide-react';

const STATUS_COLOR: Record<string, string> = {
  '未解锁': 'bg-gray-100 border-gray-300 text-gray-500',
  '进行中': 'bg-blue-50 border-blue-300 text-blue-700',
  '已完结': 'bg-green-50 border-green-300 text-green-700',
  '有增补': 'bg-orange-50 border-orange-300 text-orange-700',
};

const TASK_STATUS_ICON: Record<string, any> = {
  '未开始': Circle,
  '进行中': Clock,
  '已完成': CheckCircle,
  '已跳过': SkipForward,
};

const TASK_STATUS_COLOR: Record<string, string> = {
  '未开始': 'text-gray-400',
  '进行中': 'text-blue-500',
  '已完成': 'text-green-600',
  '已跳过': 'text-yellow-600',
};

const STATUS_SORT_ORDER: Record<string, number> = {
  '未开始': 0,
  '进行中': 1,
  '已跳过': 2,
  '已完成': 3,
};

function StatusDropdown({ task, canToggle, onSetStatus, onClose }: {
  task: any; canToggle: boolean; onSetStatus: (status: string) => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handleClick(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [onClose]);

  if (!canToggle) return null;
  const options = ['未开始', '进行中', '已完成', '已跳过'];
  return (
    <div ref={ref} className="absolute left-0 top-full mt-1 bg-white border border-gray-200 rounded shadow-lg z-10 py-0.5 min-w-[80px]">
      {options.map(opt => (
        <button
          key={opt}
          onClick={() => { onSetStatus(opt); onClose(); }}
          className={`w-full text-left px-3 py-1 text-xs hover:bg-gray-100 flex items-center gap-1.5 ${opt === task.status ? 'font-semibold' : ''}`}
        >
          {(() => { const Ico = TASK_STATUS_ICON[opt]; return <Ico size={12} className={TASK_STATUS_COLOR[opt]} />; })()}
          {opt}
        </button>
      ))}
    </div>
  );
}

function TaskItem({ task, stage, isAdmin, onEdit, onDelete, onSetStatus }: any) {
  const [showDropdown, setShowDropdown] = useState(false);
  const Icon = TASK_STATUS_ICON[task.status] || Circle;
  const isBacklog = task.task_type === '回溯增补';
  const isDoneStage = stage.status === '已完结' || stage.status === '有增补';
  const isUnlockedStage = stage.status === '未解锁';

  const canEdit = isAdmin || (isUnlockedStage ? true : !isDoneStage || task.status === '已跳过' || isBacklog);
  const canDelete = isAdmin || (isUnlockedStage ? true : !isDoneStage || task.status === '已跳过' || isBacklog);
  const canToggle = isAdmin || (!isUnlockedStage && (!isDoneStage || task.status === '已跳过' || isBacklog));

  return (
    <div className={`flex items-center gap-2 px-2 py-1.5 rounded hover:bg-gray-100 text-sm ${
      isBacklog ? 'border-l-2 border-orange-400' : ''
    }`}>
      <div className="relative shrink-0">
        <button
          onClick={() => canToggle && setShowDropdown(!showDropdown)}
          className={`${TASK_STATUS_COLOR[task.status]} ${!canToggle ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:scale-110'}`}
          disabled={!canToggle}
        >
          <Icon size={14} />
        </button>
        {showDropdown && (
          <StatusDropdown task={task} canToggle={canToggle} onSetStatus={onSetStatus} onClose={() => setShowDropdown(false)} />
        )}
      </div>
      <span
        className={`flex-1 cursor-pointer ${
          task.status === '已完成' ? 'line-through text-gray-400' : ''
        } ${isBacklog ? 'text-orange-600' : ''} ${!canEdit ? 'cursor-not-allowed' : ''}`}
        onClick={() => canEdit && onEdit(task)}
      >
        {task.name}
        {isBacklog && <span className="ml-2 text-xs bg-orange-100 text-orange-600 px-1 rounded">增补</span>}
      </span>
      <button onClick={() => canDelete && onDelete(task.id)} className={`text-red-400 hover:text-red-600 shrink-0 ${!canDelete ? 'opacity-50 cursor-not-allowed' : ''}`} disabled={!canDelete}>×</button>
    </div>
  );
}

export default function StagePanel() {
  const { stages, tasksByStage, stageTaskStats, isAdmin, selectedProjectId, setStages } = useAppStore();
  const [expandedStage, setExpandedStage] = useState<string | null>(null);
  const [showTaskDialog, setShowTaskDialog] = useState(false);
  const [editingTask, setEditingTask] = useState<any>(null);
  const [addingToStage, setAddingToStage] = useState<string | null>(null);
  const [deleteTaskId, setDeleteTaskId] = useState<string | null>(null);
  const [deleteStageId, setDeleteStageId] = useState<string | null>(null);

  async function loadStages() {
    if (!selectedProjectId) return;
    const s = await api.getStages(selectedProjectId);
    setStages(s);
  }

  async function handleAddTask(stageId: string) {
    setAddingToStage(stageId);
    setEditingTask(null);
    setShowTaskDialog(true);
  }

  async function handleEditTask(task: any) {
    setEditingTask(task);
    setAddingToStage(null);
    setShowTaskDialog(true);
  }

  async function handleDeleteTask(id: string) {
    try {
      await api.deleteTask(id);
      await reloadTasksForStage();
      toast.success('任务已删除');
      if (selectedProjectId) await api.recalculateStageStatus(selectedProjectId);
      await loadStages();
    } catch (e: any) {
      toast.error('删除失败: ' + e);
    } finally {
      setDeleteTaskId(null);
    }
  }

  async function reloadTasksForStage() {
    if (!expandedStage) return;
    const tasks = await api.getTasks(expandedStage);
    useAppStore.getState().setTasks(expandedStage, tasks);
    const stats = await api.getStageTaskStats(expandedStage);
    useAppStore.getState().setTaskStats(expandedStage, stats);
  }

  async function handleSetTaskStatus(task: any, newStatus: string) {
    if (task.status === newStatus) return;
    try {
      await api.updateTask({ id: task.id, status: newStatus });
      await reloadTasksForStage();
      if (selectedProjectId) await api.recalculateStageStatus(selectedProjectId);
      await loadStages();
    } catch (e: any) {
      toast.error('操作失败: ' + e);
    }
  }

  async function handleDeleteStage(id: string) {
    try {
      await api.deleteStage(id);
      toast.success('阶段已删除');
      if (selectedProjectId) {
        const s = await api.getStages(selectedProjectId);
        setStages(s);
      }
    } catch (e: any) {
      toast.error('删除失败: ' + e);
    } finally {
      setDeleteStageId(null);
    }
  }

  async function handleRenameStage(id: string, currentName: string) {
    const newName = window.prompt('输入新名称：', currentName);
    if (!newName || newName === currentName) return;
    try {
      await api.updateStage({ id, name: newName });
      await loadStages();
      toast.success('已重命名');
    } catch (e: any) {
      toast.error('重命名失败: ' + e);
    }
  }

  async function handleAddStage() {
    if (!selectedProjectId) return;
    const name = window.prompt('输入新阶段名称：');
    if (!name?.trim()) return;
    try {
      await api.createStage({
        project_id: selectedProjectId,
        name: name.trim(),
        sort_order: stages.length,
        parallel_group: 0,
      });
      await loadStages();
      toast.success('阶段已新增');
    } catch (e: any) {
      toast.error('新增阶段失败: ' + e);
    }
  }

  function canRenameStage(stage: any) {
    if (isAdmin) return true;
    return stage.status !== '已完结' && stage.status !== '有增补';
  }
  function canDeleteStage(stage: any) {
    if (isAdmin) return true;
    if (stage.status === '进行中') return false;
    if (stage.status === '已完结') return false;
    if (stage.status === '有增补') return false;
    return true;
  }

  function sortedTasks(tasks: any[]) {
    return [...tasks].sort((a, b) => {
      const orderA = STATUS_SORT_ORDER[a.status] ?? 9;
      const orderB = STATUS_SORT_ORDER[b.status] ?? 9;
      if (orderA !== orderB) return orderA - orderB;
      return (a.sort_order ?? 0) - (b.sort_order ?? 0);
    });
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      {stages.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-5">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>
            </svg>
          </div>
          <h3 className="text-base font-medium text-gray-500 mb-1.5">项目暂无阶段</h3>
          <p className="text-sm text-gray-400 mb-8 max-w-xs">
            使用模板创建的项目会自动生成阶段，也可以由管理员手动添加
          </p>
          {isAdmin ? (
            <button onClick={handleAddStage} className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 active:scale-95 transition-all text-sm font-medium shadow-sm">
              <Plus size={18} /> 创建第一个阶段
            </button>
          ) : (
            <p className="text-xs text-gray-400">请切换为管理员后添加阶段</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {stages.map((stage: any) => {
            const isExpanded = expandedStage === stage.id;
            const tasks = tasksByStage[stage.id] || [];
            const stats = stageTaskStats[stage.id];
            const statusColor = STATUS_COLOR[stage.status] || 'bg-white';
            const isDone = stage.status === '已完结' || stage.status === '有增补';

            return (
              <div key={stage.id} className={`border rounded-lg ${statusColor} transition-shadow hover:shadow-sm`}>
                <div className="flex items-center justify-between px-4 py-3 cursor-pointer select-none" onClick={() => setExpandedStage(isExpanded ? null : stage.id)}>
                  <div className="flex items-center gap-2.5">
                    <span className="shrink-0">
                      {stage.status === '未解锁' ? <Lock size={15} className="text-gray-400" />
                        : stage.status === '有增补' ? <Clock size={15} className="text-orange-500" />
                        : isDone ? <CheckCircle size={15} className="text-green-500" />
                        : <ArrowRight size={15} className="text-blue-500" />}
                    </span>
                    <span className="font-medium text-sm">{stage.name}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white/70 text-gray-500">{stage.status}</span>
                    {stats && <span className="text-xs text-gray-400">({stats.done + stats.skipped}/{stats.total})</span>}
                  </div>
                  <div className="flex gap-0.5">
                    {canRenameStage(stage) && (
                      <button onClick={(e) => { e.stopPropagation(); handleRenameStage(stage.id, stage.name); }} className="p-1.5 hover:bg-gray-200/70 rounded-md transition-colors">
                        <MoreHorizontal size={14} />
                      </button>
                    )}
                    {canDeleteStage(stage) && (
                      <button onClick={(e) => { e.stopPropagation(); setDeleteStageId(stage.id); }} className="p-1.5 hover:bg-red-100 rounded-md text-red-400 hover:text-red-600 transition-colors">×</button>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t px-4 py-2.5 bg-white/60 rounded-b-lg">
                    <div className="space-y-0.5">
                      {sortedTasks(tasks).map((task: any) => (
                        <TaskItem key={task.id} task={task} stage={stage} isAdmin={isAdmin} onEdit={handleEditTask} onDelete={setDeleteTaskId} onSetStatus={(status: string) => handleSetTaskStatus(task, status)} />
                      ))}
                    </div>
                    <button onClick={() => handleAddTask(stage.id)} className="mt-2.5 flex items-center gap-1.5 text-xs text-blue-500 hover:text-blue-600 transition-colors font-medium">
                      <Plus size={14} /> 新增任务
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {isAdmin && (
            <button onClick={handleAddStage} className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-400 hover:text-blue-500 hover:border-blue-400 hover:bg-blue-50/50 text-sm flex items-center justify-center gap-2 transition-all font-medium">
              <Plus size={16} /> 新增阶段
            </button>
          )}
        </div>
      )}

      {showTaskDialog && (
        <TaskDialog
          open={showTaskDialog}
          stageId={addingToStage}
          task={editingTask}
          stageStatus={stages.find((s: any) => s.id === (addingToStage || editingTask?.stage_id))?.status}
          isAdmin={isAdmin}
          onClose={async () => {
            setShowTaskDialog(false);
            await reloadTasksForStage();
            if (selectedProjectId) {
              await api.recalculateStageStatus(selectedProjectId);
              await loadStages();
            }
          }}
        />
      )}

      {deleteTaskId && (
        <ConfirmDialog open={!!deleteTaskId} title="删除任务" message="确定要删除这个任务吗？" onConfirm={() => handleDeleteTask(deleteTaskId)} onCancel={() => setDeleteTaskId(null)} />
      )}

      {deleteStageId && (
        <ConfirmDialog open={!!deleteStageId} title="删除阶段" message="确定要删除这个阶段吗？相关任务也会一并删除。" onConfirm={() => handleDeleteStage(deleteStageId)} onCancel={() => setDeleteStageId(null)} />
      )}
    </div>
  );
}
