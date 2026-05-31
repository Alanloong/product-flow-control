import { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../utils/api';
import { toast } from 'react-hot-toast';
import ConfirmDialog from './ConfirmDialog';
import { Plus, Trash2 } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function TemplateDialog({ open, onClose }: Props) {
  const { templates, setTemplates, setSelectedTemplateStages } = useAppStore();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editing, setEditing] = useState<any>(null);
  const [stages, setStages] = useState<any[]>([]);
  const [stageName, setStageName] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteStageId, setDeleteStageId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  async function loadTemplates() {
    const list = await api.getTemplates();
    setTemplates(list);
  }

  useEffect(() => {
    if (open) loadTemplates();
  }, [open]);

  async function selectTemplate(id: string) {
    setSelectedId(id);
    try {
      const [tpl, stgs] = await api.getTemplateWithStages(id);
      setSelectedTemplateStages(stgs);
      setStages(stgs);
    } catch (e: any) {
      toast.error('加载模板失败: ' + e);
    }
  }

  async function handleCreate() {
    if (!name.trim()) return;
    try {
      await api.createTemplate(name.trim(), description || undefined);
      toast.success('模板已创建');
      setName('');
      setDescription('');
      await loadTemplates();
    } catch (e: any) {
      toast.error('创建失败: ' + e);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteTemplate(id);
      toast.success('模板已删除');
      setSelectedId(null);
      setStages([]);
      await loadTemplates();
    } catch (e: any) {
      toast.error('删除失败: ' + e);
    } finally {
      setDeleteId(null);
    }
  }

  async function handleAddStage() {
    if (!stageName.trim() || !selectedId) return;
    try {
      await api.createTemplateStage({
        templateId: selectedId,
        name: stageName.trim(),
        sortOrder: stages.length,
        parallelGroup: 0,
      });
      setStageName('');
      const [, stgs] = await api.getTemplateWithStages(selectedId);
      setStages(stgs);
    } catch (e: any) {
      toast.error('添加阶段失败: ' + e);
    }
  }

  async function handleParallelGroupChange(stageId: string, value: string) {
    const num = parseInt(value) || 0;
    try {
      await api.updateTemplateStage({ id: stageId, parallelGroup: num });
      const [, stgs] = await api.getTemplateWithStages(selectedId!);
      setStages(stgs);
    } catch (e: any) {
      toast.error('修改并行组失败: ' + e);
    }
  }

  async function handleDeleteStage(id: string) {
    try {
      await api.deleteTemplateStage(id);
      toast.success('阶段已删除');
      if (selectedId) {
        const [, stgs] = await api.getTemplateWithStages(selectedId);
        setStages(stgs);
      }
    } catch (e: any) {
      toast.error('删除失败: ' + e);
    } finally {
      setDeleteStageId(null);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl w-[600px] max-h-[80vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="text-lg font-semibold">模板库</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">×</button>
        </div>
        <div className="flex h-[60vh]">
          {/* 左侧模板列表 */}
          <div className="w-1/3 border-r overflow-y-auto p-2">
            <div className="mb-2 flex gap-1">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="模板名称"
                className="flex-1 px-2 py-1 border rounded text-sm"
              />
              <button onClick={handleCreate} className="p-1 bg-blue-500 text-white rounded">
                <Plus size={14} />
              </button>
            </div>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="描述（可选）"
              className="w-full px-2 py-1 border rounded text-sm mb-2"
            />
            {templates.map((t: any) => (
              <div
                key={t.id}
                onClick={() => selectTemplate(t.id)}
                className={`p-2 rounded cursor-pointer text-sm flex items-center justify-between ${
                  selectedId === t.id ? 'bg-blue-50 border border-blue-200' : 'hover:bg-gray-50'
                }`}
              >
                <span className="truncate">{t.name}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); setDeleteId(t.id); }}
                  className="p-0.5 hover:bg-red-100 rounded text-red-500"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>

          {/* 右侧阶段列表 */}
          <div className="flex-1 overflow-y-auto p-3">
            {selectedId ? (
              <>
                <div className="mb-3 flex gap-1">
                  <input
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value)}
                    placeholder="阶段名称"
                    className="flex-1 px-2 py-1 border rounded text-sm"
                  />
                  <button onClick={handleAddStage} className="px-3 py-1 bg-blue-500 text-white rounded text-sm">
                    添加
                  </button>
                </div>
                <div className="space-y-1">
                  {stages.map((s: any) => (
                    <div key={s.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded text-sm">
                      <span className="flex-1">{s.name}</span>
                      <span className="text-xs text-gray-400">并行组</span>
                      <input
                        type="number"
                        min="0"
                        max="99"
                        value={s.parallel_group || 0}
                        onChange={(e) => handleParallelGroupChange(s.id, e.target.value)}
                        className="w-12 px-1 py-0.5 border rounded text-xs text-center"
                        title="相同编号=可同时进行。0=不参与并行"
                      />
                      <button
                        onClick={() => setDeleteStageId(s.id)}
                        className="p-0.5 hover:bg-red-100 rounded text-red-500"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                  {stages.length === 0 && (
                    <div className="text-center text-gray-400 text-sm mt-4">暂无阶段，请添加</div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-center text-gray-400 text-sm mt-8">请选择或创建一个模板</div>
            )}
          </div>
        </div>
        {deleteId && (
          <ConfirmDialog
            open={!!deleteId}
            title="删除模板"
            message="确定删除这个模板吗？"
            onConfirm={() => handleDelete(deleteId)}
            onCancel={() => setDeleteId(null)}
          />
        )}
        {deleteStageId && (
          <ConfirmDialog
            open={!!deleteStageId}
            title="删除阶段"
            message="确定删除这个模板阶段吗？"
            onConfirm={() => handleDeleteStage(deleteStageId)}
            onCancel={() => setDeleteStageId(null)}
          />
        )}
      </div>
    </div>
  );
}
