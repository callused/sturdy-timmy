import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import TitleBar from './components/TitleBar';
import NavBar from './components/NavBar';
import CommandCenter from './pages/CommandCenter';
import TaskBoard from './pages/TaskBoard';
import DemoLab from './pages/DemoLab';
import Settings from './pages/Settings';
import Stats from './pages/Stats';
import { useStore } from './store';

export default function App() {
  const init = useStore((s) => s.initialize);

  useEffect(() => {
    init();
  }, [init]);

  return (
    <BrowserRouter>
      <div className="flex h-screen flex-col bg-bg">
        <TitleBar />
        <div className="flex flex-1 overflow-hidden">
          <NavBar />
          <main className="flex-1 overflow-y-auto p-6">
            <Routes>
              <Route path="/" element={<CommandCenter />} />
              <Route path="/tasks" element={<TaskBoard />} />
              <Route path="/demo" element={<DemoLab />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}
