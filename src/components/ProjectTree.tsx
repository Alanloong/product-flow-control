import { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { api } from '../utils/api';
import { toast } from 'react-hot-toast';
import ConfirmDialog from './ConfirmDialog';
import { Plus, ChevronDown, ChevronRight, Edit2, Trash2, GripVertical } from 'lucide-react';
import ProjectDialog from './ProjectDialog';
import {
  DndContext, closestCenter, DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

function SortableItem({ node, depth, onSelect, onToggle, onEdit, onDelete, expanded, editing, editValue, setEditValue, onRename }: any) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: node.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = expanded[node.id];
  const isSelected = useAppStore((s) => s.selectedProjectId) === node.id;
  const isAdmin = useAppStore((s) => s.isAdmin);

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <div
        className={`flex items-center gap-1 px-2 py-1 cursor-pointer hover:bg-gray-100 rounded ${
          isSelected ? 'bg-blue-50 border-r-2 border-blue-500' : ''
        }`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        <span {...listeners} className="p-0.5 cursor-grab text-gray-300 hover:text-gray-500">
          <GripVertical size={12} />
        </span>
        {hasChildren && (
          <button onClick={() => onToggle(node.id)} className="p-0.5">
            {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        )}
        {!hasChildren && <span className="w-5" />}
        {editing?.id === node.id ? (
          <input
            autoFocus
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => onRename(node.id)}
            onKeyDown={(e) => e.key === 'Enter' && onRename(node.id)}
            className="flex-1 px-1 py-0.5 border rounded text-sm"
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className="flex-1 text-sm truncate" onClick={() => onSelect(node.id)}>
            {node.name}
          </span>
        )}
        {isAdmin && editing?.id !== node.id && (
          <span className="flex gap-1">
            <button onClick={(e) => { e.stopPropagation(); onEdit(node); }} className="p-0.5 hover:bg-gray-200 rounded">
              <Edit2 size={12} />
            </button>
            <button onClick={(e) => { e.stopPropagation(); onDelete(node.id); }} className="p-0.5 hover:bg-red-100 rounded">
              <Trash2 size={12} />
            </button>
          </span>
        )}
      </div>
      {hasChildren && isExpanded && node.children.map((child: any) => (
        <SortableItem
          key={child.id}
          node={child}
          depth={depth + 1}
          onSelect={onSelect}
          onToggle={onToggle}
          onEdit={onEdit}
          onDelete={onDelete}
          expanded={expanded}
          editing={editing}
          editValue={editValue}
          setEditValue={setEditValue}
          onRename={onRename}
        />
      ))}
    </div>
  );
}

export default function ProjectTree() {
  const { projectTree, setSelectedProject, setProjectTree, setLoading } = useAppStore();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [editValue, setEditValue] = useState('');

  function toggleExpand(id: string) {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleSelect(id: string) {
    setSelectedProject(id);
    try {
      const stages = await api.getStages(id);
      useAppStore.getState().setStages(stages);
    } catch (e: any) {
      toast.error('加载项目失败: ' + e);
    }
  }

  async function handleDelete(id: string) {
    setLoading(true);
    try {
      await api.deleteProject(id);
      const tree = await api.getProjectTree();
      setProjectTree(tree);
      if (useAppStore.getState().selectedProjectId === id) setSelectedProject(null);
      toast.success('项目已删除');
    } catch (e: any) {
      toast.error('删除失败: ' + e);
    } finally {
      setDeleteId(null);
      setLoading(false);
    }
  }

  async function handleRename(id: string) {
    if (!editValue.trim()) return;
    try {
      await api.updateProject({ id, name: editValue.trim() });
      const tree = await api.getProjectTree();
      setProjectTree(tree);
      toast.success('已重命名');
    } catch (e: any) {
      toast.error('重命名失败: ' + e);
    } finally {
      setEditing(null);
    }
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = projectTree.map((n: any) => n.id);
    const oldIndex = ids.indexOf(active.id as string);
    const newIndex = ids.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;
    const newIds = [...ids];
    newIds.splice(oldIndex, 1);
    newIds.splice(newIndex, 0, active.id as string);
    try {
      await api.reorderProjects(newIds);
      const tree = await api.getProjectTree();
      setProjectTree(tree);
    } catch (e: any) {
      toast.error('排序失败: ' + e);
    }
  }

  const topLevelIds = projectTree.map((n: any) => n.id);

  return (
    <div className="w-64 bg-white border-r border-gray-200 flex flex-col h-full overflow-y-auto">
      <div className="p-3 border-b border-gray-200 flex items-center justify-between">
        <span className="font-semibold text-sm">项目列表</span>
        <button onClick={() => setShowNew(true)} className="p-1 hover:bg-gray-100 rounded">
          <Plus size={16} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {projectTree.length === 0 ? (
          <div className="text-center text-gray-400 text-sm mt-4">暂无项目</div>
        ) : (
          <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={topLevelIds} strategy={verticalListSortingStrategy}>
              {projectTree.map((node: any) => (
                <SortableItem
                  key={node.id}
                  node={node}
                  depth={0}
                  onSelect={handleSelect}
                  onToggle={toggleExpand}
                  onEdit={(n: any) => { setEditing({ id: n.id, name: n.name }); setEditValue(n.name); }}
                  onDelete={setDeleteId}
                  expanded={expanded}
                  editing={editing}
                  editValue={editValue}
                  setEditValue={setEditValue}
                  onRename={() => handleRename(editing!.id)}
                />
              ))}
            </SortableContext>
          </DndContext>
        )}
      </div>
      {showNew && <ProjectDialog open={showNew} onClose={() => setShowNew(false)} />}
      {deleteId && (
        <ConfirmDialog
          open={!!deleteId}
          title="删除项目"
          message="确定要删除这个项目吗？此操作不可恢复。"
          onConfirm={() => handleDelete(deleteId)}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}
