import { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../utils/api';
import { toast } from 'react-hot-toast';
import ConfirmDialog from './ConfirmDialog';
import { FileText, Trash2 } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function LogDialog({ open, onClose }: Props) {
  const { logs, setLogs } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<'selected' | 'range' | 'all' | null>(null);

  useEffect(() => {
    if (open) { loadLogs(); setSelectedIds(new Set()); setFromDate(''); setToDate(''); }
  }, [open]);

  async function loadLogs() {
    setLoading(true);
    try {
      const data = await api.getOperationLogs(100);
      setLogs(data);
    } catch (e: any) {
      toast.error('加载日志失败: ' + e);
    } finally {
      setLoading(false);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === logs.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(logs.map((l: any) => l.id)));
    }
  }

  async function handleDeleteSelected() {
    try {
      await api.deleteOperationLogs({ ids: Array.from(selectedIds) });
      toast.success(`已删除 ${selectedIds.size} 条日志`);
      setSelectedIds(new Set());
      await loadLogs();
    } catch (e: any) {
      toast.error('删除失败: ' + e);
    } finally {
      setConfirmDelete(null);
    }
  }

  async function handleDeleteByDate() {
    if (!fromDate || !toDate) { toast.error('请选择日期范围'); return; }
    try {
      await api.deleteOperationLogs({ fromDate: fromDate + ' 00:00:00', toDate: toDate + ' 23:59:59' });
      toast.success('已按日期范围删除');
      await loadLogs();
    } catch (e: any) {
      toast.error('删除失败: ' + e);
    } finally {
      setConfirmDelete(null);
    }
  }

  async function handleClearAll() {
    try {
      await api.deleteOperationLogs({ clearAll: true });
      toast.success('已清空全部日志');
      await loadLogs();
    } catch (e: any) {
      toast.error('清空失败: ' + e);
    } finally {
      setConfirmDelete(null);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl w-[640px] max-h-[85vh] overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="p-4 border-b flex items-center justify-between">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <FileText size={18} /> 操作日志
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">×</button>
        </div>

        {/* 工具栏 */}
        <div className="px-4 py-2 border-b bg-gray-50 flex items-center gap-3 flex-wrap">
          <label className="flex items-center gap-1 text-xs text-gray-600">
            <input type="checkbox" checked={logs.length > 0 && selectedIds.size === logs.length} onChange={toggleSelectAll} /> 全选
          </label>
          <span className="text-xs text-gray-400">|</span>
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="px-2 py-0.5 border rounded text-xs" />
          <span className="text-xs text-gray-400">至</span>
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="px-2 py-0.5 border rounded text-xs" />
          <div className="flex-1" />
          <button onClick={() => selectedIds.size > 0 && setConfirmDelete('selected')} disabled={selectedIds.size === 0} className="flex items-center gap-1 px-2 py-1 text-xs text-red-500 hover:bg-red-50 rounded disabled:opacity-30">
            <Trash2 size={12} /> 删除选中
          </button>
          <button onClick={() => setConfirmDelete('range')} className="flex items-center gap-1 px-2 py-1 text-xs text-red-500 hover:bg-red-50 rounded">
            <Trash2 size={12} /> 按日期删除
          </button>
          <button onClick={() => setConfirmDelete('all')} className="flex items-center gap-1 px-2 py-1 text-xs text-red-500 hover:bg-red-50 rounded">
            <Trash2 size={12} /> 清空全部
          </button>
        </div>

        {/* 日志列表 */}
        <div className="overflow-y-auto p-4" style={{ maxHeight: '55vh' }}>
          {loading ? (
            <div className="text-center text-gray-400 py-4">加载中...</div>
          ) : logs.length === 0 ? (
            <div className="text-center text-gray-400 py-4">暂无日志</div>
          ) : (
            <div className="space-y-1">
              {logs.map((log: any) => (
                <div key={log.id} className={`text-xs border-b pb-1.5 last:border-0 flex items-start gap-2 ${selectedIds.has(log.id) ? 'bg-blue-50' : ''}`}>
                  <input type="checkbox" checked={selectedIds.has(log.id)} onChange={() => toggleSelect(log.id)} className="mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-blue-600">{log.action}</span>
                      <span className="text-gray-500">{log.target_type}</span>
                      {log.target_name && <span className="text-gray-700">{log.target_name}</span>}
                    </div>
                    {log.detail && <div className="text-gray-400 ml-0">{log.detail}</div>}
                    <div className="text-gray-300">{log.created_at}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 确认弹窗 */}
        {confirmDelete === 'selected' && (
          <ConfirmDialog open={true} title="删除选中日志" message={`确定删除选中的 ${selectedIds.size} 条日志吗？`} onConfirm={handleDeleteSelected} onCancel={() => setConfirmDelete(null)} />
        )}
        {confirmDelete === 'range' && (
          <ConfirmDialog open={true} title="按日期删除日志" message={`确定删除 ${fromDate || '?'} 至 ${toDate || '?'} 的所有日志吗？`} onConfirm={handleDeleteByDate} onCancel={() => setConfirmDelete(null)} />
        )}
        {confirmDelete === 'all' && (
          <ConfirmDialog open={true} title="清空全部日志" message="确定要清空全部操作日志吗？此操作不可恢复。" onConfirm={handleClearAll} onCancel={() => setConfirmDelete(null)} />
        )}
      </div>
    </div>
  );
}
