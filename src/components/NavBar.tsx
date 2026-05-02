import { NavLink } from 'react-router-dom';
import { BarChart2, CheckSquare, FlaskConical, Home, Settings } from 'lucide-react';

const links = [
  { to: '/', icon: Home, label: 'Command Center' },
  { to: '/tasks', icon: CheckSquare, label: 'Task Board' },
  { to: '/demo', icon: FlaskConical, label: 'Demo Lab' },
  { to: '/stats', icon: BarChart2, label: 'Stats' },
  { to: '/settings', icon: Settings, label: 'Settings' }
];

export default function NavBar() {
  return (
    <nav className="flex w-48 flex-col gap-1 border-r border-border bg-card p-3">
      {links.map(({ to, icon: Icon, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex items-center gap-2 rounded px-3 py-2 text-sm transition-colors ${
              isActive ? 'bg-primary/10 text-primary' : 'text-secondary hover:bg-border'
            }`
          }
        >
          <Icon size={16} /> {label}
        </NavLink>
      ))}
    </nav>
  );
}
