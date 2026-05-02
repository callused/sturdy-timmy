import { create } from 'zustand';

export type TimmyState = 'Idle' | 'Focused' | 'Suspicious' | 'Agitated' | 'Intervention' | 'Proud';

export interface Task {
  id: string;
  title: string;
  priority: 'low' | 'medium' | 'high';
  dueDate?: string;
  checklist: { id: string; text: string; done: boolean }[];
  workBlock: number;
  active: boolean;
  createdAt: string;
}

export interface FocusBlock {
  id: string;
  taskId: string;
  duration: number;
  startedAt: string;
  completed: boolean;
  points: number;
}

export interface Intervention {
  id: string;
  trigger: string;
  timestamp: string;
  dismissed: boolean;
  ruthlessness: boolean;
}

interface Store {
  shieldActive: boolean;
  ruthlessMode: boolean;
  healthScore: number;
  clutterScore: number;
  sturdyPoints: number;
  activeTaskId: string | null;
  focusBlock: FocusBlock | null;
  timerSeconds: number;
  recentEvents: string[];
  timmyState: TimmyState;
  tasks: Task[];
  interventions: Intervention[];
  focusBlocks: FocusBlock[];
  sessionHistory: { date: string; interventions: number; focusBlocks: number }[];

  initialize: () => void;
  toggleShield: () => void;
  toggleRuthless: () => void;
  addTask: (t: Omit<Task, 'id' | 'createdAt'>) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  setActiveTask: (id: string | null) => void;
  startFocusBlock: (taskId: string, duration: number) => void;
  stopFocusBlock: (completed: boolean) => void;
  tickTimer: () => void;
  triggerIntervention: (trigger: string, ruthlessness?: boolean) => void;
  dismissIntervention: (id: string) => void;
  addEvent: (msg: string) => void;
  setTimmyState: (s: TimmyState) => void;
  computeTimmyState: () => void;
  connectExtension: () => void;
}

const STORAGE_KEY = 'sturdy_v1';

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${key}`);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, val: unknown) {
  localStorage.setItem(`${STORAGE_KEY}_${key}`, JSON.stringify(val));
}

function uuid() {
  return crypto.randomUUID();
}

export const useStore = create<Store>((set, get) => ({
  shieldActive: true,
  ruthlessMode: false,
  healthScore: 72,
  clutterScore: 28,
  sturdyPoints: 0,
  activeTaskId: null,
  focusBlock: null,
  timerSeconds: 0,
  recentEvents: [],
  timmyState: 'Focused',
  tasks: [],
  interventions: [],
  focusBlocks: [],
  sessionHistory: [],

  initialize: () => {
    const tasks = loadFromStorage<Task[]>('tasks', []);
    const sturdyPoints = loadFromStorage<number>('sturdyPoints', 0);
    const focusBlocks = loadFromStorage<FocusBlock[]>('focusBlocks', []);
    const interventions = loadFromStorage<Intervention[]>('interventions', []);
    const shieldActive = loadFromStorage<boolean>('shieldActive', true);
    const ruthlessMode = loadFromStorage<boolean>('ruthlessMode', false);
    const healthScore = loadFromStorage<number>('healthScore', 72);
    set({ tasks, sturdyPoints, focusBlocks, interventions, shieldActive, ruthlessMode, healthScore });
    get().computeTimmyState();
  },

  toggleShield: () =>
    set((s) => {
      const next = !s.shieldActive;
      save('shieldActive', next);
      return { shieldActive: next };
    }),

  toggleRuthless: () =>
    set((s) => {
      const next = !s.ruthlessMode;
      save('ruthlessMode', next);
      return { ruthlessMode: next };
    }),

  addTask: (task) => {
    const t: Task = { ...task, id: uuid(), createdAt: new Date().toISOString() };
    const tasks = [...get().tasks, t];
    set({ tasks });
    save('tasks', tasks);
  },

  updateTask: (id, updates) => {
    const tasks = get().tasks.map((t) => (t.id === id ? { ...t, ...updates } : t));
    set({ tasks });
    save('tasks', tasks);
  },

  deleteTask: (id) => {
    const tasks = get().tasks.filter((t) => t.id !== id);
    set({ tasks });
    save('tasks', tasks);
  },

  setActiveTask: (id) => set({ activeTaskId: id }),

  startFocusBlock: (taskId, duration) => {
    const fb: FocusBlock = {
      id: uuid(),
      taskId,
      duration,
      startedAt: new Date().toISOString(),
      completed: false,
      points: 0
    };
    set({ focusBlock: fb, timerSeconds: duration * 60 });
    get().setTimmyState('Focused');
    get().addEvent('Focus block started');
  },

  stopFocusBlock: (completed) => {
    const fb = get().focusBlock;
    if (!fb) return;
    const pts = completed ? 10 : 0;
    const blocks = [...get().focusBlocks, { ...fb, completed, points: pts }];
    const points = get().sturdyPoints + pts;
    set({ focusBlock: null, timerSeconds: 0, focusBlocks: blocks, sturdyPoints: points });
    save('focusBlocks', blocks);
    save('sturdyPoints', points);
    if (completed) {
      get().setTimmyState('Proud');
      get().addEvent('Focus block complete! +10 SP');
    } else {
      get().setTimmyState('Suspicious');
      get().addEvent('Focus block abandoned');
    }
  },

  tickTimer: () => {
    const { timerSeconds, stopFocusBlock } = get();
    if (timerSeconds <= 1) {
      stopFocusBlock(true);
      return;
    }
    set({ timerSeconds: timerSeconds - 1 });
  },

  triggerIntervention: (trigger, ruthlessness = false) => {
    const int: Intervention = {
      id: uuid(),
      trigger,
      timestamp: new Date().toISOString(),
      dismissed: false,
      ruthlessness
    };
    const interventions = [...get().interventions, int];
    set({ interventions });
    save('interventions', interventions);
    get().setTimmyState('Intervention');
    get().addEvent(`Intervened: ${trigger}`);
    if (ruthlessness) {
      const points = get().sturdyPoints + 15;
      set({ sturdyPoints: points });
      save('sturdyPoints', points);
    }
  },

  dismissIntervention: (id) => {
    const interventions = get().interventions.map((i) => (i.id === id ? { ...i, dismissed: true } : i));
    set({ interventions });
    save('interventions', interventions);
    get().computeTimmyState();
    get().addEvent('Intervention resolved');
  },

  addEvent: (msg) => {
    const events = [msg, ...get().recentEvents].slice(0, 8);
    set({ recentEvents: events });
  },

  setTimmyState: (s) => set({ timmyState: s }),

  computeTimmyState: () => {
    const { healthScore } = get();
    let s: TimmyState = 'Focused';
    if (healthScore >= 85) s = 'Proud';
    else if (healthScore >= 65) s = 'Focused';
    else if (healthScore >= 45) s = 'Suspicious';
    else if (healthScore >= 25) s = 'Agitated';
    else s = 'Intervention';
    set({ timmyState: s });
  },

  connectExtension: () => {
    get().addEvent('Demo mode: simulated awareness test started');
    let count = 0;
    const sim = setInterval(() => {
      count += 1;
      const healthScore = Math.max(20, Math.min(100, 72 + (Math.random() - 0.5) * 35));
      const clutterScore = Math.max(0, Math.min(100, 100 - healthScore));
      set({ healthScore, clutterScore });
      save('healthScore', healthScore);
      get().computeTimmyState();
      if (count >= 8) {
        clearInterval(sim);
        get().addEvent('Demo mode: simulated awareness test finished');
      }
    }, 1000);
  }
}));
