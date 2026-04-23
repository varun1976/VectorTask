import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Folder, 
  ClipboardList, 
  Columns,
  BarChart2,
  Settings,
  Plus,
  User as UserIcon,
  LogOut
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Sidebar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Projects', path: '/projects', icon: Folder },
    { name: 'Tasks', path: '/tasks', icon: ClipboardList },
    { name: 'Kanban', path: '/kanban', icon: Columns },
    { name: 'Reports', path: '/reports', icon: BarChart2 },
  ];

  const bottomItems = [
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-[#F8F9FB] border-r border-gray-200 flex flex-col h-screen sticky top-0">
      <div className="p-6">
        <div className="flex items-center gap-3 mb-10">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">
            A
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">The Architect</h1>
            <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Premium Edition</p>
          </div>
        </div>

        <nav className="space-y-1 mb-8">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                {item.name}
              </NavLink>
            );
          })}
        </nav>

        <div className="h-px bg-slate-200 my-4" />

        <nav className="space-y-1">
          {bottomItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.name}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                {item.name}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto p-6 space-y-4">
        {user?.role === 'Admin' && (
          <button 
            onClick={() => navigate('/projects')}
            className="w-full bg-[#4F46E5] hover:bg-indigo-700 text-white flex items-center justify-center gap-2 py-3 rounded-xl font-medium transition-colors shadow-sm shadow-indigo-200"
          >
            <Plus className="w-5 h-5" />
            New Project
          </button>
        )}

        <div className="flex items-center gap-3 p-3 bg-white rounded-xl shadow-sm border border-slate-100">
          {user?.avatar ? (
            <img 
              src={user.avatar} 
              alt="User" 
              className="w-10 h-10 rounded-full bg-slate-200 object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <UserIcon size={20} />
            </div>
          )}
          
          <div className="flex-1 overflow-hidden">
            <h4 className="text-sm font-semibold text-slate-900 truncate">{user?.name || "User"}</h4>
            <p className="text-xs text-slate-500 truncate">{user?.role === 'Admin' ? 'Lead Engineer' : 'Team Member'}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={logout} className="p-2 text-slate-400 hover:text-red-600 transition-colors" title="Log out">
               <LogOut size={16} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
