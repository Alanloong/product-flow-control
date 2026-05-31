import { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../utils/api';
import { toast } from 'react-hot-toast';
import TemplateDialog from './TemplateDialog';
import SettingsDialog from './SettingsDialog';
import LogDialog from './LogDialog';
import { Shield, Settings, RefreshCw, FileText, Plus } from 'lucide-react';

export default function TopBar() {
  const { isAdmin, setPermission, welcomeMessage } = useAppStore();
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [permLoading, setPermLoading] = useState(false);
  const [showPwdDialog, setShowPwdDialog] = useState(false);
  const [pwdInput, setPwdInput] = useState('');

  async function togglePermission() {
    if (isAdmin) {
      setPermLoading(true);
      try {
        const res = await api.setPermission();
        setPermission(res.is_admin);
        toast.success('已切换为普通用户');
      } catch (e: any) {
        toast.error('操作失败: ' + e);
      } finally {
        setPermLoading(false);
      }
    } else {
      setPwdInput('');
      setShowPwdDialog(true);
    }
  }

  async function submitPassword() {
    if (!pwdInput) return;
    setPermLoading(true);
    try {
      const res = await api.setPermission(pwdInput);
      if (res.is_admin) {
        setPermission(true);
        toast.success('已切换为管理员');
        setShowPwdDialog(false);
      } else {
        toast.error(res.message);
      }
    } catch (e: any) {
      toast.error('操作失败: ' + e);
    } finally {
      setPermLoading(false);
    }
  }

  async function handleRefresh() {
    try {
      const tree = await api.getProjectTree();
      useAppStore.getState().setProjectTree(tree);
      const { selectedProjectId } = useAppStore.getState();
      if (selectedProjectId) {
        const stages = await api.getStages(selectedProjectId);
        useAppStore.getState().setStages(stages);
      }
      toast.success('刷新完成');
    } catch (e: any) {
      toast.error('刷新失败: ' + e);
    }
  }

  return (
    <>
      <div className="h-12 bg-white border-b border-gray-200 flex items-center px-4 gap-2 shrink-0">
        <div className="font-bold text-lg mr-4 select-none">产品开发流程管控</div>

        <button onClick={() => setShowTemplates(true)} className="flex items-center gap-1 px-3 py-1 rounded hover:bg-gray-100 text-sm">
          <FileText size={16} /> 模板库
        </button>

        <button onClick={() => setShowSettings(true)} className="flex items-center gap-1 px-3 py-1 rounded hover:bg-gray-100 text-sm">
          <Settings size={16} /> 系统设置
        </button>

        <button onClick={() => setShowLogs(true)} className="flex items-center gap-1 px-3 py-1 rounded hover:bg-gray-100 text-sm">
          操作日志
        </button>

        <button onClick={handleRefresh} className="flex items-center gap-1 px-3 py-1 rounded hover:bg-gray-100 text-sm">
          <RefreshCw size={16} /> 刷新
        </button>

        <div className="flex-1" />

        <button
          onClick={togglePermission}
          disabled={permLoading}
          className={`flex items-center gap-1 px-3 py-1 rounded text-sm ${
            isAdmin
              ? 'bg-red-100 text-red-700 hover:bg-red-200'
              : 'bg-green-100 text-green-700 hover:bg-green-200'
          }`}
        >
          <Shield size={16} /> {isAdmin ? '管理员' : '普通用户'}
        </button>
      </div>

      {showTemplates && <TemplateDialog open={showTemplates} onClose={() => setShowTemplates(false)} />}
      {showSettings && <SettingsDialog open={showSettings} onClose={() => setShowSettings(false)} />}
      {showLogs && <LogDialog open={showLogs} onClose={() => setShowLogs(false)} />}

      {showPwdDialog && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setShowPwdDialog(false)}>
          <div className="bg-white rounded-lg shadow-xl p-6 w-96" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-semibold mb-4">切换管理员</h3>
            <input
              type="password"
              autoFocus
              value={pwdInput}
              onChange={e => setPwdInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') submitPassword(); }}
              placeholder="请输入管理员密码"
              className="w-full px-3 py-2 border border-gray-300 rounded mb-4 focus:outline-none focus:border-blue-500"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowPwdDialog(false)} className="px-4 py-2 rounded bg-gray-200 hover:bg-gray-300">取消</button>
              <button
                onClick={submitPassword}
                disabled={permLoading || !pwdInput}
                className="px-4 py-2 rounded bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-50"
              >
                {permLoading ? '处理中...' : '确认'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
