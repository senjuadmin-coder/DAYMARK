<<<<<<< Updated upstream
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
=======
import { useEffect, useMemo, useRef, useState } from 'react';
>>>>>>> Stashed changes
import {
  AgendaAnchor,
  AppScreen,
  DailyEntry,
  FolioProject,
  TaskItem,
  TimerState,
} from './types';
import { toISODate } from './utils/dateUtils';
<<<<<<< Updated upstream
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  createAnchorRecord,
  createFolioRecord,
  createTaskRecord,
  deleteAnchorRecord,
  deleteFolioRecord,
  deleteTaskRecord,
  fetchWorkspaceData,
  seedSampleWorkspace,
  updateAnchorRecord,
  updateFolioRecord,
  updateTaskRecord,
  upsertDailyEntryRecord,
  WorkspacePayload,
} from './lib/daymarkApi';
import { AuthGate } from './components/AuthGate';
=======
import { api } from './lib/api';
import { createBrowserSupabaseFromConfig } from './lib/supabase';
>>>>>>> Stashed changes
import { TopBar } from './components/TopBar';
import { ReferenceRail } from './components/ReferenceRail';
import { TodayStudio } from './components/TodayStudio';
import { WeekSpread } from './components/WeekSpread';
import { FolioView } from './components/FolioView';
import { ArchiveView } from './components/ArchiveView';
import { TaskInspectorDrawer } from './components/TaskInspectorDrawer';
import { QuickCaptureModal } from './components/QuickCaptureModal';
import { ToastBanner, ToastMessage } from './components/ToastBanner';

const PREFS_STORAGE_KEY = 'daymark_ui_prefs_v1';

type SyncMode = 'connecting' | 'supabase' | 'local';

const TIMER_DURATIONS: Record<'focus' | 'deep' | 'break', number> = {
  focus: 25 * 60,
  deep: 50 * 60,
  break: 15 * 60,
};

interface UiPreferences {
  activeScreen?: AppScreen;
  timerMode?: 'focus' | 'deep' | 'break';
}

function loadUiPreferences(): UiPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as UiPreferences;
  } catch {
    return {};
  }
}

const EMPTY_WORKSPACE: WorkspacePayload = {
  tasks: [],
  folios: [],
  anchors: [],
  dailyEntries: {},
};

export default function App() {
  const todayIso = useMemo(() => toISODate(new Date()), []);
<<<<<<< Updated upstream
  const initialPrefs = useMemo(() => loadUiPreferences(), []);
=======
  const [state, setState] = useState<PersistedState>(() => loadInitialState(todayIso));
  const [syncMode, setSyncMode] = useState<SyncMode>('connecting');
  const [activeKeySource, setActiveKeySource] = useState<string>('none');
  const [syncError, setSyncError] = useState<string | null>(null);
>>>>>>> Stashed changes

  // Auth Session State
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);

  // Supabase Workspace State
  const [workspace, setWorkspace] = useState<WorkspacePayload>(EMPTY_WORKSPACE);
  const [workspaceLoading, setWorkspaceLoading] = useState<boolean>(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [pendingOps, setPendingOps] = useState<number>(0);
  const [isSeedingSample, setIsSeedingSample] = useState<boolean>(false);

  // UI Navigation & Modal State
  const [activeScreen, setActiveScreen] = useState<AppScreen>(
    initialPrefs.activeScreen ?? 'today'
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [weekAnchorDate, setWeekAnchorDate] = useState<string>(todayIso);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [isQuickCaptureOpen, setIsQuickCaptureOpen] = useState(false);

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const initialTimerMode = initialPrefs.timerMode ?? 'focus';
  const [timer, setTimer] = useState<TimerState>(() => ({
    mode: initialTimerMode,
    secondsRemaining: TIMER_DURATIONS[initialTimerMode],
    totalSeconds: TIMER_DURATIONS[initialTimerMode],
    isRunning: false,
    boundTaskId: null,
  }));

<<<<<<< Updated upstream
  // Persist non-sensitive UI preferences in localStorage
=======
  // Debounce refs for high-frequency text edits (tasks, folios, daily entries)
  const taskPatchQueueRef = useRef<Record<string, Partial<TaskItem>>>({});
  const taskPatchTimersRef = useRef<Record<string, number>>({});
  const folioPatchQueueRef = useRef<Record<string, Partial<FolioProject>>>({});
  const folioPatchTimersRef = useRef<Record<string, number>>({});
  const entryPatchQueueRef = useRef<Record<string, Partial<DailyEntry>>>({});
  const entryPatchTimersRef = useRef<Record<string, number>>({});
  const syncModeRef = useRef<SyncMode>(syncMode);
  syncModeRef.current = syncMode;

  // Hydrate workspace from Express backend / Supabase on mount
  useEffect(() => {
    let cancelled = false;

    async function hydrateFromBackend() {
      try {
        const [health, config] = await Promise.all([
          api.getHealth(),
          api.getConfig().catch(() => null),
        ]);

        if (cancelled) return;

        if (config?.configured) {
          createBrowserSupabaseFromConfig(config);
        }

        if (health.supabase.configured && health.supabase.connected) {
          setActiveKeySource(health.supabase.activeKeySource);
          const workspace = await api.getWorkspace(todayIso);
          if (cancelled) return;
          setState(workspace);
          setSyncMode('supabase');
          setSyncError(null);
          setTimer((prev) => ({
            ...prev,
            boundTaskId:
              prev.boundTaskId && workspace.tasks.some((t) => t.id === prev.boundTaskId)
                ? prev.boundTaskId
                : workspace.tasks.find((t) => !t.completed)?.id ?? null,
          }));
        } else {
          setSyncMode('local');
          if (health.supabase.configured && health.supabase.error) {
            setSyncError(`Supabase error: ${health.supabase.error}`);
          }
        }
      } catch {
        if (!cancelled) {
          setSyncMode('local');
        }
      }
    }

    hydrateFromBackend();
    return () => {
      cancelled = true;
    };
  }, [todayIso]);

  // Persist local mirror in localStorage
>>>>>>> Stashed changes
  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          activeScreen,
          timerMode: timer.mode,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [activeScreen, timer.mode]);

  // Listen to Supabase Auth Session
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          pushToast('error', error.message);
        }
        setSession(data.session ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setWorkspace(EMPTY_WORKSPACE);
        setSelectedTaskId(null);
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [pushToast]);

  const loadWorkspace = useCallback(async (userId: string) => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const data = await fetchWorkspaceData(userId);
      setWorkspace(data);
      setTimer((prev) => ({
        ...prev,
        boundTaskId:
          prev.boundTaskId && data.tasks.some((t) => t.id === prev.boundTaskId)
            ? prev.boundTaskId
            : data.tasks.find((t) => !t.completed)?.id ?? null,
      }));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to load workspace from Supabase.';
      setWorkspaceError(msg);
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      void loadWorkspace(session.user.id);
    }
  }, [session?.user?.id, loadWorkspace]);

  // Global Cmd+K / Ctrl+K shortcut for Quick Capture
  useEffect(() => {
    if (!session) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickCaptureOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session]);

  // Live focus timer countdown (pure state update)
  useEffect(() => {
    if (!timer.isRunning) return;
    const interval = window.setInterval(() => {
      setTimer((prev) => {
        if (!prev.isRunning) return prev;
        if (prev.secondsRemaining <= 1) {
<<<<<<< Updated upstream
=======
          if (prev.mode !== 'break' && prev.boundTaskId) {
            const boundId = prev.boundTaskId;
            setState((s) => {
              const target = s.tasks.find((t) => t.id === boundId);
              const nextSessions = (target?.focusSessions ?? 0) + 1;
              if (syncModeRef.current === 'supabase' && target) {
                api
                  .updateTask(boundId, { focusSessions: nextSessions })
                  .catch((err) => setSyncError(err.message));
              }
              return {
                ...s,
                tasks: s.tasks.map((t) =>
                  t.id === boundId ? { ...t, focusSessions: nextSessions } : t
                ),
              };
            });
          }
>>>>>>> Stashed changes
          return {
            ...prev,
            secondsRemaining: 0,
            isRunning: false,
          };
        }
        return {
          ...prev,
          secondsRemaining: prev.secondsRemaining - 1,
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timer.isRunning]);

<<<<<<< Updated upstream
  // Handle focus timer completion cleanly outside state updater
  const handlingCompletionRef = useRef(false);
  useEffect(() => {
    if (timer.secondsRemaining !== 0 || timer.isRunning || handlingCompletionRef.current) {
      return;
    }
    handlingCompletionRef.current = true;
    const completedMode = timer.mode;
    const boundTaskId = timer.boundTaskId;

    setTimer((prev) => ({
      ...prev,
      secondsRemaining: prev.totalSeconds,
      isRunning: false,
    }));

    if (completedMode !== 'break' && boundTaskId && session?.user?.id) {
      const target = workspace.tasks.find((t) => t.id === boundTaskId);
      if (target) {
        const nextSessions = target.focusSessions + 1;
        setPendingOps((n) => n + 1);
        updateTaskRecord(session.user.id, boundTaskId, { focusSessions: nextSessions })
          .then((updated) => {
            setWorkspace((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
            }));
            pushToast('success', 'Focus session recorded.');
          })
          .catch((err) => {
            pushToast(
              'error',
              err instanceof Error ? err.message : 'Failed to log focus session.'
            );
          })
          .finally(() => {
            setPendingOps((n) => Math.max(0, n - 1));
            handlingCompletionRef.current = false;
          });
        return;
      }
    }

    pushToast(
      'success',
      completedMode === 'break' ? 'Rest interval complete.' : 'Focus interval complete.'
    );
    handlingCompletionRef.current = false;
  }, [
    timer.secondsRemaining,
    timer.isRunning,
    timer.mode,
    timer.boundTaskId,
    session?.user?.id,
    workspace.tasks,
    pushToast,
  ]);

  const userId = session?.user?.id ?? null;

  // Task CRUD Handlers
  const handleAddTask = async (
    draft: Omit<TaskItem, 'id' | 'createdAt' | 'focusSessions' | 'subtasks'>
  ) => {
    if (!userId) return;
    setPendingOps((n) => n + 1);
    try {
      const created = await createTaskRecord(userId, draft);
      setWorkspace((prev) => ({
        ...prev,
        tasks: [created, ...prev.tasks],
      }));
      pushToast('success', 'Commitment saved to ledger.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save commitment.';
      pushToast('error', msg);
      throw err;
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
    }
  };

  const handleToggleComplete = async (taskId: string) => {
    if (!userId) return;
    const target = workspace.tasks.find((t) => t.id === taskId);
    if (!target) return;

    const nextCompleted = !target.completed;
    const nextCompletedAt = nextCompleted ? new Date().toISOString() : undefined;

    setWorkspace((prev) => ({
=======
  // Task Handlers (CRUD)
  const handleAddTask = (
    draft: Omit<TaskItem, 'id' | 'createdAt' | 'focusSessions' | 'subtasks'>
  ) => {
    const newTask: TaskItem = {
      ...draft,
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      subtasks: [],
      focusSessions: 0,
      createdAt: todayIso,
    };
    setState((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }));

    if (syncMode === 'supabase') {
      api
        .createTask(newTask)
        .then(({ task }) => {
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === newTask.id ? task : t)),
          }));
          setSyncError(null);
        })
        .catch((err) => setSyncError(err.message));
    }
  };

  const handleToggleComplete = (taskId: string) => {
    const existing = state.tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const nextCompleted = !existing.completed;
    const nextCompletedAt = nextCompleted ? new Date().toISOString() : undefined;

    setState((prev) => ({
>>>>>>> Stashed changes
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? { ...t, completed: nextCompleted, completedAt: nextCompletedAt }
          : t
      ),
    }));

<<<<<<< Updated upstream
    setPendingOps((n) => n + 1);
    try {
      const updated = await updateTaskRecord(userId, taskId, {
        completed: nextCompleted,
        completedAt: nextCompletedAt,
      });
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
      }));
    } catch (err) {
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === target.id ? target : t)),
      }));
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update commitment.'
      );
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
=======
    if (syncMode === 'supabase') {
      api
        .updateTask(taskId, {
          completed: nextCompleted,
          completedAt: nextCompletedAt,
        })
        .then(() => setSyncError(null))
        .catch((err) => setSyncError(err.message));
>>>>>>> Stashed changes
    }
  };

  const handleUpdateTask = async (taskId: string, patch: Partial<TaskItem>) => {
    if (!userId) return;
    const previous = workspace.tasks.find((t) => t.id === taskId);
    if (!previous) return;

    setWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    }));

<<<<<<< Updated upstream
    setPendingOps((n) => n + 1);
    try {
      const updated = await updateTaskRecord(userId, taskId, patch);
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === updated.id ? updated : t)),
      }));
    } catch (err) {
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === previous.id ? previous : t)),
      }));
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update commitment.'
      );
      throw err;
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!userId) return;
    setPendingOps((n) => n + 1);
    try {
      await deleteTaskRecord(userId, taskId);
      setWorkspace((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
      }));
      setTimer((prev) =>
        prev.boundTaskId === taskId ? { ...prev, boundTaskId: null } : prev
      );
      setSelectedTaskId((curr) => (curr === taskId ? null : curr));
      pushToast('success', 'Commitment removed.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete commitment.'
      );
      throw err;
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
    }
  };

  // Anchor CRUD Handlers
  const handleAddAnchor = async (draft: Omit<AgendaAnchor, 'id'>) => {
    if (!userId) return;
    setPendingOps((n) => n + 1);
    try {
      const created = await createAnchorRecord(userId, draft);
      setWorkspace((prev) => ({
        ...prev,
        anchors: [...prev.anchors, created],
      }));
      pushToast('success', 'Agenda anchor recorded.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to save agenda anchor.'
      );
      throw err;
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
    }
  };

  const handleToggleAnchor = async (id: string) => {
    if (!userId) return;
    const target = workspace.anchors.find((a) => a.id === id);
    if (!target) return;

    const nextCompleted = !target.completed;
    setWorkspace((prev) => ({
=======
    if (syncMode !== 'supabase') return;

    taskPatchQueueRef.current[taskId] = {
      ...taskPatchQueueRef.current[taskId],
      ...patch,
    };
    if (taskPatchTimersRef.current[taskId]) {
      window.clearTimeout(taskPatchTimersRef.current[taskId]);
    }
    taskPatchTimersRef.current[taskId] = window.setTimeout(() => {
      const queued = taskPatchQueueRef.current[taskId];
      delete taskPatchQueueRef.current[taskId];
      delete taskPatchTimersRef.current[taskId];
      if (!queued) return;
      api
        .updateTask(taskId, queued)
        .then(() => setSyncError(null))
        .catch((err) => setSyncError(err.message));
    }, 350);
  };

  const handleDeleteTask = (taskId: string) => {
    if (taskPatchTimersRef.current[taskId]) {
      window.clearTimeout(taskPatchTimersRef.current[taskId]);
      delete taskPatchTimersRef.current[taskId];
      delete taskPatchQueueRef.current[taskId];
    }

    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
    setTimer((prev) =>
      prev.boundTaskId === taskId ? { ...prev, boundTaskId: null } : prev
    );

    if (syncMode === 'supabase') {
      api
        .deleteTask(taskId)
        .then(() => setSyncError(null))
        .catch((err) => setSyncError(err.message));
    }
  };

  // Anchor Handlers (CRUD)
  const handleAddAnchor = (draft: Omit<AgendaAnchor, 'id'>) => {
    const newAnchor: AgendaAnchor = {
      ...draft,
      id: `anc-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      anchors: [...prev.anchors, newAnchor],
    }));

    if (syncMode === 'supabase') {
      api
        .createAnchor(newAnchor)
        .then(({ anchor }) => {
          setState((prev) => ({
            ...prev,
            anchors: prev.anchors.map((a) => (a.id === newAnchor.id ? anchor : a)),
          }));
          setSyncError(null);
        })
        .catch((err) => setSyncError(err.message));
    }
  };

  const handleToggleAnchor = (id: string) => {
    const existing = state.anchors.find((a) => a.id === id);
    if (!existing) return;
    const nextCompleted = !existing.completed;

    setState((prev) => ({
>>>>>>> Stashed changes
      ...prev,
      anchors: prev.anchors.map((a) =>
        a.id === id ? { ...a, completed: nextCompleted } : a
      ),
    }));

<<<<<<< Updated upstream
    setPendingOps((n) => n + 1);
    try {
      const updated = await updateAnchorRecord(userId, id, {
        completed: nextCompleted,
      });
      setWorkspace((prev) => ({
        ...prev,
        anchors: prev.anchors.map((a) => (a.id === updated.id ? updated : a)),
      }));
    } catch (err) {
      setWorkspace((prev) => ({
        ...prev,
        anchors: prev.anchors.map((a) => (a.id === target.id ? target : a)),
      }));
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update agenda anchor.'
      );
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
=======
    if (syncMode === 'supabase') {
      api
        .updateAnchor(id, { completed: nextCompleted })
        .then(() => setSyncError(null))
        .catch((err) => setSyncError(err.message));
>>>>>>> Stashed changes
    }
  };

  const handleDeleteAnchor = async (id: string) => {
    if (!userId) return;
    const previous = workspace.anchors;
    setWorkspace((prev) => ({
      ...prev,
      anchors: prev.anchors.filter((a) => a.id !== id),
    }));

<<<<<<< Updated upstream
    setPendingOps((n) => n + 1);
    try {
      await deleteAnchorRecord(userId, id);
      pushToast('success', 'Agenda anchor removed.');
    } catch (err) {
      setWorkspace((prev) => ({
        ...prev,
        anchors: previous,
      }));
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete agenda anchor.'
      );
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
    }
  };

  // Daily Entry Handlers
  const currentDailyEntry: DailyEntry = workspace.dailyEntries[selectedDate] || {
=======
    if (syncMode === 'supabase') {
      api
        .deleteAnchor(id)
        .then(() => setSyncError(null))
        .catch((err) => setSyncError(err.message));
    }
  };

  // Daily Entry Handlers (CRUD)
  const currentDailyEntry: DailyEntry = state.dailyEntries[selectedDate] || {
>>>>>>> Stashed changes
    date: selectedDate,
    intention: '',
    reflection: '',
    promptIndex: 0,
  };

  const handleUpdateDailyEntry = async (date: string, patch: Partial<DailyEntry>) => {
    if (!userId) return;
    const existing: DailyEntry = workspace.dailyEntries[date] || {
      date,
      intention: '',
      reflection: '',
      promptIndex: 0,
    };
    const merged: DailyEntry = { ...existing, ...patch, date };

    setWorkspace((prev) => ({
      ...prev,
      dailyEntries: {
        ...prev.dailyEntries,
        [date]: merged,
      },
    }));

    setPendingOps((n) => n + 1);
    try {
      const saved = await upsertDailyEntryRecord(userId, merged);
      setWorkspace((prev) => ({
        ...prev,
        dailyEntries: {
          ...prev.dailyEntries,
          [date]: saved,
        },
<<<<<<< Updated upstream
      }));
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to save daily entry.'
      );
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
    }
  };

  // Folio CRUD Handlers
  const handleAddFolio = async (
    draft: Omit<FolioProject, 'id' | 'indexLabel' | 'updatedAt'>
  ) => {
    if (!userId) return;
    const maxNum = workspace.folios.reduce((max, f) => {
      const match = /(\d+)/.exec(f.indexLabel);
      return match ? Math.max(max, Number(match[1])) : max;
    }, workspace.folios.length);
    const indexLabel = `Folio ${String(maxNum + 1).padStart(2, '0')}`;

    setPendingOps((n) => n + 1);
    try {
      const created = await createFolioRecord(userId, draft, indexLabel);
      setWorkspace((prev) => ({
        ...prev,
        folios: [...prev.folios, created],
      }));
      pushToast('success', `${created.indexLabel} opened.`);
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to create folio.'
      );
      throw err;
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
=======
      };
    });

    if (syncMode !== 'supabase') return;

    entryPatchQueueRef.current[date] = {
      ...entryPatchQueueRef.current[date],
      ...patch,
    };
    if (entryPatchTimersRef.current[date]) {
      window.clearTimeout(entryPatchTimersRef.current[date]);
    }
    entryPatchTimersRef.current[date] = window.setTimeout(() => {
      const queued = entryPatchQueueRef.current[date];
      delete entryPatchQueueRef.current[date];
      delete entryPatchTimersRef.current[date];
      if (!queued) return;
      api
        .upsertDailyEntry(date, queued)
        .then(() => setSyncError(null))
        .catch((err) => setSyncError(err.message));
    }, 400);
  };

  // Folio Handlers (CRUD)
  const handleAddFolio = (
    draft: Omit<FolioProject, 'id' | 'indexLabel' | 'updatedAt'>
  ) => {
    const nextNum = String(state.folios.length + 1).padStart(2, '0');
    const newFolio: FolioProject = {
      ...draft,
      id: `folio-${Date.now()}`,
      indexLabel: `Folio ${nextNum}`,
      updatedAt: todayIso,
    };
    setState((prev) => ({
      ...prev,
      folios: [...prev.folios, newFolio],
    }));

    if (syncMode === 'supabase') {
      api
        .createFolio(newFolio)
        .then(({ folio }) => {
          setState((prev) => ({
            ...prev,
            folios: prev.folios.map((f) => (f.id === newFolio.id ? folio : f)),
          }));
          setSyncError(null);
        })
        .catch((err) => setSyncError(err.message));
>>>>>>> Stashed changes
    }
  };

  const handleUpdateFolio = async (id: string, patch: Partial<FolioProject>) => {
    if (!userId) return;
    const previous = workspace.folios.find((f) => f.id === id);
    if (!previous) return;

    setWorkspace((prev) => ({
      ...prev,
      folios: prev.folios.map((f) =>
        f.id === id ? { ...f, ...patch, updatedAt: todayIso } : f
      ),
    }));

<<<<<<< Updated upstream
    setPendingOps((n) => n + 1);
    try {
      const updated = await updateFolioRecord(userId, id, patch);
      setWorkspace((prev) => ({
        ...prev,
        folios: prev.folios.map((f) => (f.id === updated.id ? updated : f)),
      }));
    } catch (err) {
      setWorkspace((prev) => ({
        ...prev,
        folios: prev.folios.map((f) => (f.id === previous.id ? previous : f)),
      }));
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update folio.'
      );
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
    }
  };

  const handleDeleteFolio = async (id: string) => {
    if (!userId) return;
    setPendingOps((n) => n + 1);
    try {
      await deleteFolioRecord(userId, id);
      setWorkspace((prev) => ({
        ...prev,
        folios: prev.folios.filter((f) => f.id !== id),
        tasks: prev.tasks.map((t) =>
          t.folioId === id ? { ...t, folioId: undefined } : t
        ),
      }));
      pushToast('success', 'Folio removed.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete folio.'
      );
      throw err;
    } finally {
      setPendingOps((n) => Math.max(0, n - 1));
    }
  };

  const handleSeedSample = async () => {
    if (!userId) return;
    setIsSeedingSample(true);
    try {
      const seeded = await seedSampleWorkspace(userId, todayIso);
      setWorkspace(seeded);
      setTimer((prev) => ({
        ...prev,
        boundTaskId: seeded.tasks.find((t) => !t.completed)?.id ?? null,
      }));
      pushToast('success', 'Sample studio ledger added to Supabase.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Failed to populate sample data.'
      );
    } finally {
      setIsSeedingSample(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      pushToast('error', error.message);
      return;
    }
    setWorkspace(EMPTY_WORKSPACE);
    setSelectedTaskId(null);
=======
    if (syncMode !== 'supabase') return;

    folioPatchQueueRef.current[id] = {
      ...folioPatchQueueRef.current[id],
      ...patch,
      updatedAt: todayIso,
    };
    if (folioPatchTimersRef.current[id]) {
      window.clearTimeout(folioPatchTimersRef.current[id]);
    }
    folioPatchTimersRef.current[id] = window.setTimeout(() => {
      const queued = folioPatchQueueRef.current[id];
      delete folioPatchQueueRef.current[id];
      delete folioPatchTimersRef.current[id];
      if (!queued) return;
      api
        .updateFolio(id, queued)
        .then(() => setSyncError(null))
        .catch((err) => setSyncError(err.message));
    }, 350);
  };

  const handleDeleteFolio = (id: string) => {
    if (folioPatchTimersRef.current[id]) {
      window.clearTimeout(folioPatchTimersRef.current[id]);
      delete folioPatchTimersRef.current[id];
      delete folioPatchQueueRef.current[id];
    }

    setState((prev) => ({
      ...prev,
      folios: prev.folios.filter((f) => f.id !== id),
      tasks: prev.tasks.map((t) => (t.folioId === id ? { ...t, folioId: undefined } : t)),
    }));

    if (syncMode === 'supabase') {
      api
        .deleteFolio(id)
        .then(() => setSyncError(null))
        .catch((err) => setSyncError(err.message));
    }
>>>>>>> Stashed changes
  };

  // Timer Handlers
  const handleToggleTimer = () => {
    setTimer((prev) => ({ ...prev, isRunning: !prev.isRunning }));
  };

  const handleResetTimer = () => {
    setTimer((prev) => ({
      ...prev,
      secondsRemaining: prev.totalSeconds,
      isRunning: false,
    }));
  };

  const handleChangeTimerMode = (mode: 'focus' | 'deep' | 'break') => {
    const duration = TIMER_DURATIONS[mode];
    setTimer((prev) => ({
      ...prev,
      mode,
      totalSeconds: duration,
      secondsRemaining: duration,
      isRunning: false,
    }));
  };

  const handleBindFocusTask = (taskId: string) => {
    setTimer((prev) => {
      if (prev.boundTaskId === taskId) {
        return { ...prev, isRunning: !prev.isRunning };
      }
      const focusDuration = TIMER_DURATIONS.focus;
      return {
        mode: prev.mode === 'break' ? 'focus' : prev.mode,
        totalSeconds: prev.mode === 'break' ? focusDuration : prev.totalSeconds,
        secondsRemaining: prev.mode === 'break' ? focusDuration : prev.totalSeconds,
        isRunning: true,
        boundTaskId: taskId,
      };
    });
  };

  // Derived collections
  const tasksForSelectedDate = workspace.tasks.filter((t) => t.date === selectedDate);
  const anchorsForSelectedDate = workspace.anchors.filter((a) => a.date === selectedDate);

  const tasksByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of workspace.tasks) {
      if (!t.completed) {
        map[t.date] = (map[t.date] || 0) + 1;
      }
    }
    return map;
  }, [workspace.tasks]);

  const selectedTask = workspace.tasks.find((t) => t.id === selectedTaskId) || null;
  const boundTask = workspace.tasks.find((t) => t.id === timer.boundTaskId);

  const handleOpenDay = (iso: string) => {
    setSelectedDate(iso);
    setActiveScreen('today');
  };

  // Gate 1: Initial auth check
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] text-[#5E5A54]">
        <div className="flex items-center gap-3 font-serif italic text-[18px]">
          <Loader2 className="w-5 h-5 animate-spin text-[#C85A32]" aria-hidden="true" />
          <span>Opening studio ledger…</span>
        </div>
      </div>
    );
  }

  // Gate 2: Supabase unconfigured or user not authenticated
  if (!isSupabaseConfigured || !session) {
    return (
      <>
        <AuthGate />
        <ToastBanner toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const canSeedSample =
    workspace.tasks.length === 0 &&
    workspace.folios.length === 0 &&
    workspace.anchors.length === 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#181715]">
      <TopBar
        activeScreen={activeScreen}
        onNavigate={setActiveScreen}
        onOpenQuickCapture={() => setIsQuickCaptureOpen(true)}
        userEmail={session.user.email}
        isSyncing={pendingOps > 0}
        onSignOut={handleSignOut}
      />

      {syncError && (
        <div className="bg-[#FFF4EF] border-b border-[#E5C2B4] px-5 sm:px-10 py-2 text-[12px] text-[#9F3C16] flex items-center justify-between gap-4">
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-5 sm:px-10 py-8 sm:py-10">
        {workspaceLoading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#5E5A54]">
            <Loader2 className="w-5 h-5 animate-spin text-[#C85A32]" aria-hidden="true" />
            <p className="font-serif italic text-[18px]">
              Retrieving your broadsheet from Supabase…
            </p>
          </div>
        ) : workspaceError ? (
          <div className="max-w-xl mx-auto my-12 bg-[#F8F6F0] border border-[#BA1A1A]/40 rounded-sm p-8 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle
                className="w-5 h-5 text-[#BA1A1A] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <h1 className="font-serif text-[22px] font-semibold text-[#181715]">
                  Unable to Load Workspace
                </h1>
                <p className="mt-1 text-[14px] leading-[22px] text-[#5E5A54]">
                  {workspaceError}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadWorkspace(session.user.id)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#181715] text-[#FAF8F5] hover:bg-[#C85A32] rounded-sm text-[13px] font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Connection</span>
            </button>
          </div>
        ) : (
          <>
            {activeScreen === 'today' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
                {/* 3-Column Reference Rail */}
                <div className="lg:col-span-4 xl:col-span-3 order-2 lg:order-1">
                  <ReferenceRail
                    selectedDate={selectedDate}
                    todayIso={todayIso}
                    onSelectDate={setSelectedDate}
                    tasksByDate={tasksByDate}
                    anchors={anchorsForSelectedDate}
                    onAddAnchor={handleAddAnchor}
                    onToggleAnchor={handleToggleAnchor}
                    onDeleteAnchor={handleDeleteAnchor}
                    timer={timer}
                    boundTask={boundTask}
                    onToggleTimer={handleToggleTimer}
                    onResetTimer={handleResetTimer}
                    onChangeTimerMode={handleChangeTimerMode}
                  />
                </div>

                {/* 9-Column Work Studio */}
                <div className="lg:col-span-8 xl:col-span-9 order-1 lg:order-2">
                  <TodayStudio
                    selectedDate={selectedDate}
                    todayIso={todayIso}
                    onSelectDate={setSelectedDate}
                    tasks={tasksForSelectedDate}
                    folios={workspace.folios}
                    dailyEntry={currentDailyEntry}
                    onUpdateDailyEntry={handleUpdateDailyEntry}
                    onAddTask={handleAddTask}
                    onToggleComplete={handleToggleComplete}
                    selectedTaskId={selectedTaskId}
                    onSelectTask={setSelectedTaskId}
                    timer={timer}
                    onBindFocusTask={handleBindFocusTask}
                    canSeedSample={canSeedSample}
                    isSeedingSample={isSeedingSample}
                    onSeedSample={handleSeedSample}
                  />
                </div>
              </div>
            )}

            {activeScreen === 'week' && (
              <WeekSpread
                anchorDate={weekAnchorDate}
                todayIso={todayIso}
                tasks={workspace.tasks}
                anchors={workspace.anchors}
                folios={workspace.folios}
                dailyEntries={workspace.dailyEntries}
                onShiftWeek={setWeekAnchorDate}
                onOpenDay={handleOpenDay}
                onToggleComplete={handleToggleComplete}
                onSelectTask={setSelectedTaskId}
                onAddTask={handleAddTask}
              />
            )}

            {activeScreen === 'folio' && (
              <FolioView
                folios={workspace.folios}
                tasks={workspace.tasks}
                todayIso={todayIso}
                onAddFolio={handleAddFolio}
                onUpdateFolio={handleUpdateFolio}
                onDeleteFolio={handleDeleteFolio}
                onAddTask={handleAddTask}
                onToggleComplete={handleToggleComplete}
                selectedTaskId={selectedTaskId}
                onSelectTask={setSelectedTaskId}
                timer={timer}
                onBindFocusTask={handleBindFocusTask}
              />
            )}

<<<<<<< Updated upstream
            {activeScreen === 'archive' && (
              <ArchiveView
                tasks={workspace.tasks}
                folios={workspace.folios}
                dailyEntries={workspace.dailyEntries}
                onRestoreTask={handleToggleComplete}
                onOpenDay={handleOpenDay}
              />
            )}
          </>
=======
        {activeScreen === 'week' && (
          <WeekSpread
            anchorDate={weekAnchorDate}
            todayIso={todayIso}
            tasks={state.tasks}
            anchors={state.anchors}
            folios={state.folios}
            dailyEntries={state.dailyEntries}
            onShiftWeek={setWeekAnchorDate}
            onOpenDay={handleOpenDay}
            onToggleComplete={handleToggleComplete}
            onSelectTask={setSelectedTaskId}
            onAddTask={handleAddTask}
          />
        )}

        {activeScreen === 'folio' && (
          <FolioView
            folios={state.folios}
            tasks={state.tasks}
            todayIso={todayIso}
            onAddFolio={handleAddFolio}
            onUpdateFolio={handleUpdateFolio}
            onDeleteFolio={handleDeleteFolio}
            onAddTask={handleAddTask}
            onToggleComplete={handleToggleComplete}
            selectedTaskId={selectedTaskId}
            onSelectTask={setSelectedTaskId}
            timer={timer}
            onBindFocusTask={handleBindFocusTask}
          />
        )}

        {activeScreen === 'archive' && (
          <ArchiveView
            tasks={state.tasks}
            folios={state.folios}
            dailyEntries={state.dailyEntries}
            onRestoreTask={handleToggleComplete}
            onOpenDay={handleOpenDay}
          />
>>>>>>> Stashed changes
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E5E1D8] bg-[#FAF8F5]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-[#9C968B]">
          <div className="flex items-center gap-3">
            <span className="font-serif italic text-[#5E5A54]">
              Daymark — Quiet studio ledger &amp; daily broadsheet
            </span>
            <span aria-hidden="true">·</span>
            <span
              className="inline-flex items-center gap-1.5 text-[11px]"
              title={
                syncMode === 'supabase'
                  ? `Connected via ${activeKeySource} key`
                  : 'Using local browser storage fallback'
              }
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncMode === 'supabase'
                    ? 'bg-[#6B7F6E]'
                    : syncMode === 'connecting'
                    ? 'bg-[#9C968B]'
                    : 'bg-[#C85A32]'
                }`}
              />
              <span>
                {syncMode === 'supabase'
                  ? 'Supabase Connected'
                  : syncMode === 'connecting'
                  ? 'Connecting…'
                  : 'Local Ledger'}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsQuickCaptureOpen(true)}
              className="hover:text-[#181715] transition-colors cursor-pointer"
            >
              Quick Capture (⌘K)
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setActiveScreen('archive')}
              className="hover:text-[#181715] transition-colors cursor-pointer"
            >
              Archival Digest
            </button>
          </div>
        </div>
      </footer>

      {/* Task Inspector Drawer */}
      <TaskInspectorDrawer
        task={selectedTask}
        folios={workspace.folios}
        onClose={() => setSelectedTaskId(null)}
        onUpdateTask={handleUpdateTask}
        onDeleteTask={handleDeleteTask}
        onBindFocusTask={handleBindFocusTask}
      />

      {/* Quick Capture Modal */}
      <QuickCaptureModal
        isOpen={isQuickCaptureOpen}
        defaultDate={selectedDate}
        folios={workspace.folios}
        onClose={() => setIsQuickCaptureOpen(false)}
        onAddTask={handleAddTask}
        onAddAnchor={handleAddAnchor}
      />

      <ToastBanner toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
