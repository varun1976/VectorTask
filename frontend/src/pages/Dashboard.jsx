import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { socket } from '../socket';
import { 
  FolderIcon, 
  ListChecks, 
  CheckCircle2, 
  AlertTriangle,
  HelpCircle,
  Clock,
  TrendingUp,
  ArrowRight
} from 'lucide-react';

const Dashboard = () => {
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [activities, setActivities] = useState([]);
  const [completionRate, setCompletionRate] = useState(0);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isGlobalAdmin = user?.role === 'Admin';

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [projRes, taskRes, actRes] = await Promise.all([
          axios.get('http://localhost:5000/api/projects'),
          axios.get('http://localhost:5000/api/tasks?limit=1000'),
          axios.get('http://localhost:5000/api/projects/all/activity')
        ]);
        setProjects(projRes.data.projects || projRes.data);
        setCompletionRate(projRes.data.completionRate || 0);
        setTasks(taskRes.data.tasks || taskRes.data);
        setActivities(actRes.data);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      }
    };
    fetchData();

    const handleNewActivity = (activity) => {
      setActivities(prev => [activity, ...prev].slice(0, 20));
    };

    socket.on('activityAdded', handleNewActivity);

    socket.on('projectCreated', (project) => {
      setProjects(prev => {
        if (prev.some(p => p._id === project._id)) return prev;
        return [...prev, project];
      });
    });

    socket.on('projectUpdated', (project) => {
      setProjects(prev => prev.map(p => p._id === project._id ? project : p));
    });

    socket.on('projectDeleted', (projectId) => {
      setProjects(prev => prev.filter(p => p._id !== projectId));
    });

    return () => {
      socket.off('activityAdded', handleNewActivity);
      socket.off('projectCreated');
      socket.off('projectUpdated');
      socket.off('projectDeleted');
    };
  }, []);

  const formatRelativeTime = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    const diffMs = now - d;
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const activeTasks = tasks.filter(t => t.column !== 'Done').length;
  const completedTasks = tasks.filter(t => t.column === 'Done').length;
  const overdueTasks = tasks.filter(t => {
    if (!t.deadline) return false;
    return new Date(t.deadline) < new Date() && t.column !== 'Done';
  }).length;

  const renderMessage = (msg) => {
    if (!msg) return '';
    const parts = msg.split(/(".*?")/);
    return parts.map((part, i) => {
      if (part.startsWith('"') && part.endsWith('"')) {
        return (
          <span key={i} className="text-indigo-600 font-bold">
            {part.replace(/"/g, '')}
          </span>
        );
      }
      return part;
    });
  };

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">Executive Dashboard</h1>
        <p className="text-slate-500 text-sm">Strategic overview of the Studio's active workspace.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <StatCard title="TOTAL PROJECTS" value={projects.length.toString()} icon={<FolderIcon size={20} />} trend={`${projects.length}`} trendText="total projects" color="text-indigo-600" bg="bg-indigo-100" />
        <StatCard title="ACTIVE TASKS" value={activeTasks.toString()} icon={<ListChecks size={20} />} trend={`${activeTasks}`} trendText="in progress" trendColor="text-emerald-600" trendBg="bg-emerald-50" color="text-violet-600" bg="bg-violet-100" />
        <StatCard title="COMPLETED TASKS" value={completedTasks.toString()} icon={<CheckCircle2 size={20} />} trend={`${completionRate}%`} trendText="completion rate" trendColor="text-emerald-600" trendBg="bg-emerald-50" color="text-emerald-600" bg="bg-emerald-100" />
        <StatCard title="OVERDUE" value={overdueTasks.toString()} icon={<AlertTriangle size={20} />} isAlert trend="Priority" trendText="requires action" trendColor="text-red-700" trendBg="bg-red-50" color="text-amber-600" bg="bg-amber-100" />
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        <div className="flex-1 w-full space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Recent Projects</h3>
              <p className="text-xs text-slate-500 mt-1 font-medium">Projects you've worked on recently.</p>
            </div>
            <button onClick={() => navigate('/projects')} className="px-4 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all border border-indigo-100">View All</button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {projects.slice(0, 4).map(proj => (
              <ProjectCard 
                key={proj._id}
                title={proj.title} 
                desc={proj.sub} 
                badge={proj.badge} 
                progress={proj.progress || 0} 
                daysLeft={proj.dateSub || '—'}
                icon="bg-indigo-50 text-indigo-600" 
              />
            ))}
            {projects.length === 0 && (
              <div className="col-span-full bg-slate-50 rounded-3xl p-16 text-center border-2 border-dashed border-slate-200">
                <p className="text-slate-400 font-bold uppercase tracking-wider text-sm mb-4">No active projects found</p>
                {isGlobalAdmin && (
                  <button onClick={() => navigate('/projects')} className="px-6 py-3 bg-indigo-600 text-white rounded-2xl text-sm font-bold shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">Create First Project</button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity Section */}
        <div className="w-full lg:w-96 flex-shrink-0 lg:sticky lg:top-24">
          <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm p-8 flex flex-col h-auto max-h-[calc(100vh-160px)]">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-bold text-slate-900">Timeline</h3>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Live Updates</span>
              </div>
            </div>
            
            <div className="flex-1 space-y-8 overflow-y-auto pr-2 custom-scrollbar">
              {activities.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400 text-center">
                  <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4">
                    <ListChecks size={24} className="opacity-20" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">No activity yet</p>
                </div>
              ) : (
                activities.map((act, i) => (
                  <div key={act._id || i} className="flex gap-4 group relative">
                    {i !== activities.length - 1 && <div className="absolute left-[17px] top-9 bottom-[-32px] w-px bg-slate-100"></div>}
                    <div className="flex-shrink-0 z-10">
                      {act.user?.avatar ? (
                        <img src={act.user.avatar} className="w-9 h-9 rounded-full border-2 border-white shadow-sm" alt="" />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-indigo-50 flex items-center justify-center text-[11px] font-bold text-indigo-600 border-2 border-white shadow-sm">
                          {act.user?.name ? act.user.name[0] : '?'}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] text-slate-600 leading-snug">
                        <span className="font-bold text-slate-900">{act.user?.name || 'Someone'}</span>{' '}
                        {renderMessage(act.message)}
                        {act.task && (
                          <span className="block mt-1.5 text-[10px] font-extrabold text-indigo-600 uppercase tracking-widest">
                            Task: {act.task.title}
                          </span>
                        )}
                        {act.project && !act.task && (
                          <span className="block mt-1.5 text-[10px] font-extrabold text-indigo-600 uppercase tracking-widest">
                            Project: {act.project.title}
                          </span>
                        )}
                      </p>
                      <p className="text-[10px] font-bold text-slate-400 mt-1.5 uppercase tracking-widest">
                        {formatRelativeTime(act.createdAt)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

const StatCard = ({ title, value, icon, trend, trendText, color, bg, trendColor = "text-emerald-700", trendBg = "bg-emerald-50", isAlert }) => (
  <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
    <div className="flex justify-between items-start mb-4">
      <div>
        <p className="text-[11px] uppercase font-bold tracking-wider text-slate-500 mb-1">{title}</p>
        <h2 className="text-4xl font-extrabold text-slate-900 tracking-tight">{value}</h2>
      </div>
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${bg} ${color}`}>
        {icon}
      </div>
    </div>
    <div className="flex items-center gap-2">
      <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${trendBg} ${trendColor}`}>{trend}</span>
      <span className="text-xs text-slate-400 font-medium">{trendText}</span>
    </div>
  </div>
);

const ProjectCard = ({ title, desc, badge, badgeColor = "text-indigo-700 bg-indigo-50", progress, daysLeft, statusText, statusColor = "text-slate-500", icon }) => (
  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all">
    <div className="flex justify-between items-start mb-4">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${icon}`}>
        <span className="text-lg font-bold">{title ? title[0] : 'P'}</span>
      </div>
      <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${badgeColor}`}>{badge}</span>
    </div>
    <h4 className="text-lg font-bold text-slate-900 mb-1">{title}</h4>
    <p className="text-sm text-slate-500 mb-6 line-clamp-1">{desc}</p>
    
    <div className="mb-6">
      <div className="flex justify-between text-xs font-bold mb-2">
        <span className="tracking-wider uppercase text-slate-700 text-[10px]">PROGRESS</span>
        <span className="text-slate-900">{progress}%</span>
      </div>
      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full bg-[#4F46E5] rounded-full" style={{ width: `${progress}%` }}></div>
      </div>
    </div>
    
    <div className="flex justify-between items-center">
      <div className="flex -space-x-2">
        <div className="w-6 h-6 rounded-full border-2 border-white bg-indigo-100 flex items-center justify-center text-[10px] font-bold text-indigo-700">
          {title ? title[0] : 'P'}
        </div>
      </div>
      <span className={`text-xs font-medium ${statusText ? statusColor : 'text-slate-500'}`}>
        {statusText || `${daysLeft}`}
      </span>
    </div>
  </div>
);

export default Dashboard;
