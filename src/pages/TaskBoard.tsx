import { useState } from 'react';
import { motion } from 'framer-motion';
import { Flag, Plus, Trash2 } from 'lucide-react';
import { Task, useStore } from '../store';

const WORK_BLOCKS = [15, 25, 45, 60];

export default function TaskBoard() {
  const tasks = useStore((s) => s.tasks);
  const addTask = useStore((s) => s.addTask);
  const updateTask = useStore((s) => s.updateTask);
  const deleteTask = useStore((s) => s.deleteTask);
  const setActiveTask = useStore((s) => s.setActiveTask);

  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [workBlock, setWorkBlock] = useState(25);
  const [dueDate, setDueDate] = useState('');
  const [showForm, setShowForm] = useState(false);

  const submit = () => {
    if (!title.trim()) return;
    addTask({ title: title.trim(), priority, workBlock, dueDate, checklist: [], active: false });
    setTitle('');
    setShowForm(false);
  };

  const priorityColor = { low: '#8b8ba3', medium: '#ffbe57', high: '#ff5757' };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl">Task Board</h2>
        <button onClick={() => setShowForm(!showForm)} className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-bg hover:bg-primary/90">
          <Plus size={16} /> New Task
        </button>
      </div>

      {showForm && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-4 rounded-xl border border-border bg-card p-5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title..."
            className="w-full rounded border border-border bg-bg px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
          <div className="flex flex-wrap gap-4">
            <div className="flex gap-2">
              {(['low', 'medium', 'high'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className={`rounded px-3 py-1 text-xs uppercase tracking-wider transition-all ${priority === p ? 'border' : 'bg-border text-secondary'}`}
                  style={{ color: priority === p ? priorityColor[p] : undefined, borderColor: priority === p ? priorityColor[p] : undefined }}
                >
                  <Flag size={12} className="mr-1 inline" />
                  {p}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              {WORK_BLOCKS.map((w) => (
                <button key={w} onClick={() => setWorkBlock(w)} className={`rounded px-3 py-1 text-xs ${workBlock === w ? 'border border-primary/40 bg-primary/20 text-primary' : 'bg-border text-secondary'}`}>
                  {w}m
                </button>
              ))}
            </div>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="rounded border border-border bg-bg px-3 py-1 text-sm focus:border-primary focus:outline-none" />
          </div>
          <button onClick={submit} className="rounded bg-primary px-4 py-2 text-sm text-bg">
            Add Task
          </button>
        </motion.div>
      )}

      <div className="space-y-2">
        {tasks.length === 0 && <p className="text-sm text-secondary">No tasks yet. Add one above.</p>}
        {tasks.map((task, i) => (
          <TaskCard key={task.id} task={task} index={i} onUpdate={updateTask} onDelete={deleteTask} onSetActive={setActiveTask} />
        ))}
      </div>
    </div>
  );
}

function TaskCard({
  task,
  index,
  onDelete
}: {
  task: Task;
  index: number;
  onUpdate: (id: string, updates: Partial<Task>) => void;
  onDelete: (id: string) => void;
  onSetActive: (id: string | null) => void;
}) {
  const startFocusBlock = useStore((s) => s.startFocusBlock);
  const activeTaskId = useStore((s) => s.activeTaskId);
  const setActiveTask = useStore((s) => s.setActiveTask);

  const isActive = task.id === activeTaskId;
  const isOverdue = task.dueDate && new Date(task.dueDate) < new Date();
  const done = task.checklist.length > 0 && task.checklist.every((c) => c.done);
  const priorityColor = { low: '#8b8ba3', medium: '#ffbe57', high: '#ff5757' };

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0, transition: { delay: index * 0.05 } }}
      className={`rounded-xl border bg-card p-4 ${isActive ? 'border-primary/40' : 'border-border'} ${isOverdue ? 'border-accent/40' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Flag size={14} style={{ color: priorityColor[task.priority] }} />
            <span className={`text-sm ${done ? 'text-secondary line-through' : ''}`}>{task.title}</span>
            {isActive && <span className="rounded bg-primary/20 px-2 py-0.5 text-xs text-primary">Active</span>}
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs text-secondary">
            {task.dueDate && <span className={isOverdue ? 'text-accent' : ''}>Due: {task.dueDate}</span>}
            {task.checklist.length > 0 && <span>{task.checklist.filter((c) => c.done).length}/{task.checklist.length}</span>}
            <span>{task.workBlock}m block</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setActiveTask(isActive ? null : task.id)} className="rounded border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary hover:bg-primary/20">
            {isActive ? 'Unpin' : 'Pin'}
          </button>
          <button onClick={() => startFocusBlock(task.id, task.workBlock)} className="rounded border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary hover:bg-primary/20">
            Focus
          </button>
          <button onClick={() => onDelete(task.id)} className="p-1 text-secondary hover:text-accent">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
