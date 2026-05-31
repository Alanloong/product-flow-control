import { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../utils/api';
import { toast } from 'react-hot-toast';
import type { PermissionConfigItem } from '../store/types';

interface Props {
  open: boolean;
  onClose: () => void;
}

const PERM_GROUPS: Record<string, { label: string; keys: string[] }> = {
  '任务管理': { label: '任务管理', keys: ['unlocked_stage_edit', 'unlocked_stage_progress', 'done_stage_native_lock', 'done_stage_backlog_free'] },
  '阶段操作': { label: '阶段操作', keys: ['unlocked_stage_edit', 'unlocked_stage_progress'] },
  '项目管理': { label: '项目管理', keys: [] },
  '模板与系统': { label: '模板与系统', keys: ['template_manage_admin_only', 'export_admin_only', 'settings_admin_only'] },
};

export default function SettingsDialog({ open, onClose }: Props) {
  const { welcomeMessage, setWelcomeMessage, isAdmin } = useAppStore();
  const [tab, setTab] = useState<'general' | 'permissions'>('general');
  const [msg, setMsg] = useState(welcomeMessage);
  const [pwd, setPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [loading, setLoading] = useState(false);

  // 权限配置
  const [permConfig, setPermConfig] = useState<PermissionConfigItem[]>([]);
  const [permLoading, setPermLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setMsg(welcomeMessage);
      setPwd('');
      setNewPwd('');
      setTab('general');
      if (isAdmin) loadPermConfig();
    }
  }, [open, welcomeMessage, isAdmin]);

  async function loadPermConfig() {
    try {
      const configs = await api.getPermissionConfig();
      setPermConfig(configs);
    } catch (e: any) {
      toast.error('加载权限配置失败: ' + e);
    }
  }

  function togglePerm(key: string) {
    setPermConfig(prev => prev.map(p => p.key === key ? { ...p, value: p.value === 'true' ? 'false' : 'true' } : p));
  }

  async function savePermConfig() {
    setPermLoading(true);
    try {
      for (const item of permConfig) {
        await api.setPermissionConfig(item.key, item.value);
      }
      toast.success('权限配置已保存');
    } catch (e: any) {
      toast.error('保存失败: ' + e);
    } finally {
      setPermLoading(false);
    }
  }

  async function resetPermConfig() {
    setPermLoading(true);
    try {
      await api.resetPermissionConfig();
      await loadPermConfig();
      toast.success('已恢复默认权限配置');
    } catch (e: any) {
      toast.error('恢复失败: ' + e);
    } finally {
      setPermLoading(false);
    }
  }

  if (!open) return null;

  async function handleSaveWelcome() {
    if (!msg.trim()) return;
    setLoading(true);
    try {
      await api.setSetting('welcome_message', msg.trim());
      setWelcomeMessage(msg.trim());
      toast.success('欢迎语已更新');
    } catch (e: any) {
      toast.error('保存失败: ' + e);
    } finally {
      setLoading(false);
    }
  }

  async function handleChangePwd() {
    if (!pwd || !newPwd) {
      toast.error('请填写完整');
      return;
    }
    setLoading(true);
    try {
      const saved = await api.getSetting('admin_password');
      if (pwd !== saved) {
        toast.error('原密码错误');
        return;
      }
      await api.setSetting('admin_password', newPwd);
      toast.success('密码已修改');
      setPwd('');
      setNewPwd('');
    } catch (e: any) {
      toast.error('修改失败: ' + e);
    } finally {
      setLoading(false);
    }
  }

  async function handleExport() {
    try {
      const json = await api.exportAllData();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `数据备份_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('导出成功');
    } catch (e: any) {
      toast.error('导出失败: ' + e);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg shadow-xl w-[520px]" onClick={e => e.stopPropagation()}>
        <div className="p-4 border-b flex items-center justify-between">
          <div className="flex gap-4">
            <button
              onClick={() => setTab('general')}
              className={`text-sm font-medium pb-0.5 border-b-2 ${tab === 'general' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
            >通用设置</button>
            {isAdmin && (
              <button
                onClick={() => setTab('permissions')}
                className={`text-sm font-medium pb-0.5 border-b-2 ${tab === 'permissions' ? 'border-blue-500 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
              >权限管理</button>
            )}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">×</button>
        </div>

        {tab === 'general' ? (
          <div className="p-4 space-y-4">
            <div>
              <label className="text-sm text-gray-600">欢迎语</label>
              <div className="flex gap-1 mt-1">
                <input value={msg} onChange={e => setMsg(e.target.value)} className="flex-1 px-3 py-1.5 border rounded text-sm" />
                <button onClick={handleSaveWelcome} disabled={loading} className="px-3 py-1.5 bg-blue-500 text-white rounded text-sm disabled:opacity-50">保存</button>
              </div>
            </div>
            <div className="border-t pt-3">
              <h4 className="text-sm font-medium mb-2">修改管理员密码</h4>
              <div className="space-y-2">
                <input type="password" value={pwd} onChange={e => setPwd(e.target.value)} placeholder="原密码" className="w-full px-3 py-1.5 border rounded text-sm" />
                <input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="新密码" className="w-full px-3 py-1.5 border rounded text-sm" />
                <button onClick={handleChangePwd} disabled={loading} className="w-full py-1.5 bg-blue-500 text-white rounded text-sm disabled:opacity-50">修改密码</button>
              </div>
            </div>
            <div className="border-t pt-3">
              <h4 className="text-sm font-medium mb-2">数据管理</h4>
              <button onClick={handleExport} className="w-full py-1.5 bg-green-500 text-white rounded text-sm hover:bg-green-600">导出全量数据（JSON）</button>
            </div>
          </div>
        ) : (
          <div className="p-4" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
            <div className="space-y-4">
              {permConfig.map(item => (
                <div key={item.key} className="flex items-center justify-between py-2 border-b last:border-0" title={item.description}>
                  <div className="flex-1">
                    <span className="text-sm text-gray-700">{item.description}</span>
                  </div>
                  <button
                    onClick={() => togglePerm(item.key)}
                    className={`relative w-10 h-5 rounded-full transition-colors ${item.value === 'true' ? 'bg-blue-500' : 'bg-gray-300'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${item.value === 'true' ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 mt-4 pt-3 border-t">
              <button onClick={resetPermConfig} disabled={permLoading} className="px-3 py-1.5 bg-gray-200 hover:bg-gray-300 rounded text-sm disabled:opacity-50">恢复默认</button>
              <button onClick={savePermConfig} disabled={permLoading} className="px-3 py-1.5 bg-blue-500 text-white hover:bg-blue-600 rounded text-sm disabled:opacity-50">保存设置</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
