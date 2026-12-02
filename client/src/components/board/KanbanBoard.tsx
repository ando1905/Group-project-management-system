import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, MessageSquare, Wrench, AlertCircle, CheckSquare } from 'lucide-react';
import type { TaskListItem, TaskStatus } from '../../types';
import { TASK_STATUSES } from '../../types';

const PRIORITY_BADGE: Record<string, string> = {
  HIGH: 'bg-rose-50 text-rose-700 border-rose-200',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200',
  LOW: 'bg-slate-100 text-slate-600 border-slate-200',
};

function KanbanCard({
  task,
  onSelect,
}: {
  task: TaskListItem;
  onSelect: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const isOverdue =
    task.status !== 'DONE' &&
    task.dueDate !== null &&
    new Date(task.dueDate).getTime() < Date.now();

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onSelect(task.id)}
      className={`rounded-xl bg-white border p-3 shadow-sm hover:border-indigo-300 cursor-grab active:cursor-grabbing transition space-y-2 ${
        isDragging ? 'opacity-60 ring-2 ring-indigo-500 z-20' : ''
      } ${isOverdue ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-slate-900 leading-snug">
          {task.title}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
            PRIORITY_BADGE[task.priority]
          }`}
        >
          {task.priority}
        </span>
        {task.milestone && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 truncate max-w-[140px]">
            {task.milestone.title.split('—')[0].trim()}
          </span>
        )}
        {isOverdue && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600">
            <AlertCircle className="w-3 h-3" /> Quá hạn
          </span>
        )}
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px] text-slate-500">
        <div className="flex items-center gap-2">
          {task.dueDate && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {new Date(task.dueDate).toLocaleDateString('vi-VN', {
                day: '2-digit',
                month: '2-digit',
              })}
            </span>
          )}
          <span className="inline-flex items-center gap-0.5">
            <MessageSquare className="w-3 h-3" />
            {task._count.comments}
          </span>
          <span className="inline-flex items-center gap-0.5">
            <Wrench className="w-3 h-3" />
            {task._count.toolUsages}
          </span>
          {task.subtasks && task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
              <CheckSquare className="w-3 h-3" />
              {task.subtasks.filter((s) => s.isDone).length}/{task.subtasks.length}
            </span>
          )}
        </div>

        {task.assignee ? (
          <span
            className="w-6 h-6 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0"
            style={{ backgroundColor: task.assignee.avatarColor }}
            title={task.assignee.name}
          >
            {task.assignee.name.slice(0, 1)}
          </span>
        ) : (
          <span className="text-[10px] text-slate-400 italic">Chưa giao</span>
        )}
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  label,
  tasks,
  onSelect,
}: {
  status: TaskStatus;
  label: string;
  tasks: TaskListItem[];
  onSelect: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className={`rounded-2xl p-3 flex flex-col min-h-[420px] border transition ${
        isOver
          ? 'bg-indigo-50/70 border-indigo-300'
          : 'bg-slate-100/80 border-slate-200/80'
      }`}
    >
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
          {label}
        </h3>
        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white text-slate-600 border border-slate-200">
          {tasks.length}
        </span>
      </div>

      <div className="space-y-2.5 flex-1">
        {tasks.map((t) => (
          <KanbanCard key={t.id} task={t} onSelect={onSelect} />
        ))}
      </div>
    </div>
  );
}

export function KanbanBoard({
  tasks,
  kanbanLabels,
  onMoveStatus,
  onSelectTask,
}: {
  tasks: TaskListItem[];
  kanbanLabels: Record<TaskStatus, string>;
  onMoveStatus: (taskId: string, nextStatus: TaskStatus) => void;
  onSelectTask: (taskId: string) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const nextStatus = over.id as TaskStatus;
    const current = tasks.find((t) => t.id === taskId);
    if (!current || current.status === nextStatus) return;
    onMoveStatus(taskId, nextStatus);
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {TASK_STATUSES.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            label={kanbanLabels[status] ?? status}
            tasks={tasks.filter((t) => t.status === status)}
            onSelect={onSelectTask}
          />
        ))}
      </div>
    </DndContext>
  );
}
