import { useEffect, useState } from 'react';
import { useAppStore } from './store/useAppStore';
import { api } from './utils/api';
import TopBar from './components/TopBar';
import ProjectTree from './components/ProjectTree';
import StagePanel from './components/StagePanel';
import WelcomeScreen from './components/WelcomeScreen';
import toast, { Toaster } from 'react-hot-toast';

export default function App() {
  const {
    setProjectTree, setSelectedProject, setStages, clearProjectData,
    setTemplates, setPermission, setWelcomeMessage, setLoading,
    projectTree, selectedProjectId, stages, welcomeMessage, isAdmin, loading
  } = useAppStore();

  const [initDone, setInitDone] = useState(false);

  // 初始化
  useEffect(() => {
    async function init() {
      try {
        setLoading(true);
        await api.initDatabase();
        const [tree, templates, perm, welcome] = await Promise.all([
          api.getProjectTree(),
          api.getTemplates(),
          api.getPermission(),
          api.getSetting('welcome_message'),
        ]);
        setProjectTree(tree);
        setTemplates(templates);
        setPermission(perm.is_admin);
        if (welcome) setWelcomeMessage(welcome);
      } catch (e: any) {
        toast.error('初始化失败: ' + e);
      } finally {
        setLoading(false);
        setInitDone(true);
      }
    }
    init();
  }, []);

  // 选中项目时加载阶段
  useEffect(() => {
    if (!selectedProjectId) {
      clearProjectData();
      return;
    }
    async function loadStages() {
      try {
        const stages = await api.getStages(selectedProjectId!);
        setStages(stages);
      } catch (e: any) {
        toast.error('加载阶段失败: ' + e);
      }
    }
    loadStages();
  }, [selectedProjectId]);

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      <Toaster position="top-right" />
      <TopBar />
      <div className="flex flex-1 overflow-hidden">
        <ProjectTree />
        <div className="flex-1 overflow-auto">
          {!selectedProjectId ? (
            <WelcomeScreen message={welcomeMessage} />
          ) : (
            <StagePanel />
          )}
        </div>
      </div>
      {loading && (
        <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50">
          <div className="bg-white px-6 py-3 rounded-lg shadow-lg">加载中...</div>
        </div>
      )}
    </div>
  );
}
