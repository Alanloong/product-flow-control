import { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../utils/api';
import { toast } from 'react-hot-toast';

interface Props {
  open: boolean;
  stageId?: string | null;
  task?: any | null;
  stageStatus?: string;
  isAdmin?: boolean;
  onClose: () => void;
}

export default function TaskDialog({ open, stageId, task, stageStatus, isAdmin: propIsAdmin, onClose }: Props) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('未开始');
  const isAdmin = propIsAdmin ?? useAppStore((s) => s.isAdmin);
  const selectedProjectId = useAppStore((s) => s.selectedProjectId);

  const isEditing = !!task;
  const isBacklog = task?.task_type === '回溯增补';
  const isDoneStage = stageStatus === '已完结';
  // PRD 7.3：已完结阶段-原生已完成任务：禁止编辑
  const isNativeDone = isEditing && !isBacklog && task?.status === '已完成' && isDoneStage;
  const canEditContent = isAdmin || !isNativeDone;
  const canEditStatus = isAdmin || !isDoneStage || task?.status === '已跳过' || isBacklog;


  useEffect(() => {
    if (task) {
      setName(task.name || '');
      setDescription(task.description || '');
      setStatus(task.status || '未开始');
    } else {
      setName('');
      setDescription('');
      setStatus('未开始');
    }
  }, [task, open]);

  if (!open) return null;

  async function handleSave() {
    if (!name.trim()) {
      toast.error('请输入任务名称');
      return;
    }
    try {
      if (isEditing) {
        await api.updateTask({
          id: task.id,
          name: name.trim(),
          description: description || undefined,
          status: canEditStatus ? status : undefined,
        });
        toast.success('任务已更新');
      } else {
        if (!stageId || !selectedProjectId) return;
        const stages = useAppStore.getState().stages;
        const age = stages.find((s: any) => s.id === stageId);
        const sortOrder = (useAppStore.getState().tasksByStage[stageId] || []).length;

        await api.createTask({
          stage_id: stageId,
          name: name.trim(),
          description: description || undefined,
          sort_order: sortOrder,
        });
        toast.success('任务已创建');
      }
      onClose();
    } catch (e: any) {
      toast.error('保存失败: ' + e);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl p-6 w-96" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold mb-4">
          {isEditing ? '编辑任务' : '新增任务'}
          {isBacklog && <span className="ml-2 text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded">回溯增补</span>}
          {isNativeDone && <span className="ml-2 text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">只读</span>}
        </h3>
        <div className="space-y-3">
          <div>
            <label className="text-sm text-gray-600">任务名称</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!canEditContent}
              className={`w-full mt-1 px-3 py-1.5 border rounded text-sm ${!canEditContent ? 'bg-gray-100 cursor-not-allowed' : ''}`}
              placeholder="输入任务名称"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600">描述（可选）</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!canEditContent}
              className={`w-full mt-1 px-3 py-1.5 border rounded text-sm ${!canEditContent ? 'bg-gray-100 cursor-not-allowed' : ''}`}
              rows={3}
              placeholder="输入任务描述"
            />
          </div>
          {isEditing && (
            <div>
              <label className="text-sm text-gray-600">状态</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={!canEditStatus}
                className={`w-full mt-1 px-3 py-1.5 border rounded text-sm ${!canEditStatus ? 'bg-gray-100 cursor-not-allowed' : ''}`}
              >
                <option value="未开始">未开始</option>
                <option value="进行中">进行中</option>
                <option value="已完成">已完成</option>
                <option value="已跳过">已跳过</option>
              </select>
            </div>
          )}
          {isNativeDone && (
            <p className="text-xs text-gray-400">已完结阶段的原生已完成任务不可编辑</p>
          )}
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 text-sm">取消</button>
          {canEditContent && (
            <button onClick={handleSave} className="px-4 py-2 rounded bg-blue-500 text-white hover:bg-blue-600 text-sm">
              {isEditing ? '保存' : '创建'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
