import { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../utils/api';
import { toast } from 'react-hot-toast';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function ProjectDialog({ open, onClose }: Props) {
  const { templates, projectTree, setProjectTree } = useAppStore();
  const [name, setName] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setSelectedTemplate('');
    }
  }, [open]);

  if (!open) return null;

  async function handleCreate() {
    if (!name.trim()) {
      toast.error('请输入项目名称');
      return;
    }
    setLoading(true);
    try {
      await api.createProject({
        name: name.trim(),
        sort_order: projectTree.length,
        template_id: selectedTemplate || undefined,
      });
      const tree = await api.getProjectTree();
      setProjectTree(tree);
      toast.success('项目已创建');
      onClose();
    } catch (e: any) {
      toast.error('创建失败: ' + e);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl p-6 w-96" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-semibold mb-4">新建项目</h3>
        <div className="space-y-3">
          <div>
            <label className="text-sm text-gray-600">项目名称</label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full mt-1 px-3 py-1.5 border rounded text-sm"
              placeholder="输入项目名称"
            />
          </div>
          <div>
            <label className="text-sm text-gray-600">选择模板（可选）</label>
            <select
              value={selectedTemplate}
              onChange={(e) => setSelectedTemplate(e.target.value)}
              className="w-full mt-1 px-3 py-1.5 border rounded text-sm"
            >
              <option value="">空白项目</option>
              {templates.map((t: any) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300 text-sm">取消</button>
          <button
            onClick={handleCreate}
            disabled={loading}
            className="px-4 py-2 rounded bg-blue-500 text-white hover:bg-blue-600 text-sm disabled:opacity-50"
          >
            {loading ? '创建中...' : '创建'}
          </button>
        </div>
      </div>
    </div>
  );
}
