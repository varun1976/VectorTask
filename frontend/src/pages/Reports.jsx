import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { Users, TimerReset, CheckCircle, TrendingUp, MoreHorizontal } from 'lucide-react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const Reports = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    avgTaskTime: '—',
    completionRate: '0%',
    productivityLift: '—',
    activeCollaborators: 0,
    totalTasks: 0,
    completedTasks: 0,
    todoTasks: 0,
    inProgressTasks: 0,
    projects: [],
    trendData: [30, 45, 38, 52, 48, 65],
    labels: ['WK 1', 'WK 2', 'WK 3', 'WK 4', 'WK 5', 'CURRENT']
  });
  const [timeRange, setTimeRange] = useState(30); // days

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [projRes, taskRes, analyticsRes] = await Promise.all([
          axios.get('http://localhost:5000/api/projects'),
          axios.get('http://localhost:5000/api/tasks?limit=1000'),
          axios.get(`http://localhost:5000/api/tasks/analytics?range=${timeRange}`)
        ]);
        const projects = projRes.data.projects || projRes.data;
        const tasks = taskRes.data.tasks || taskRes.data;
        const { labels, data: trendDataRaw } = analyticsRes.data;

        // Filter tasks by time range for top blocks
        const now = new Date();
        const cutoff = new Date();
        cutoff.setDate(now.getDate() - (timeRange - 1));
        cutoff.setHours(0,0,0,0);
        
        const filteredTasks = tasks.filter(t => new Date(t.createdAt) >= cutoff);

        const totalTasks = filteredTasks.length;
        const completedTasks = filteredTasks.filter(t => t.column === 'Done').length;
        const todoTasks = filteredTasks.filter(t => t.column === 'To Do').length;
        const inProgressTasks = filteredTasks.filter(t => t.column === 'In Progress').length;
        const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

        // Normalize points to height 150 for SVG
        const maxVal = Math.max(...trendDataRaw, 1);
        const normalizedTrend = trendDataRaw.map(v => 150 - (v / maxVal * 120));

        // Format labels for UI (e.g. "Mon" or "Oct 12")
        const formattedLabels = labels.map(l => {
          const d = new Date(l);
          return timeRange <= 7 
            ? d.toLocaleDateString('en-US', { weekday: 'short' })
            : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        });

        // Avg task time: average days from creation to now for completed tasks
        let avgDays = 0;
        const completedTasksList = filteredTasks.filter(t => t.column === 'Done');
        if (completedTasksList.length > 0) {
          const totalDays = completedTasksList.reduce((acc, t) => {
            const created = new Date(t.createdAt);
            const updated = new Date(t.updatedAt);
            const diff = (updated - created) / (1000 * 60 * 60 * 24);
            return acc + Math.max(diff, 0.1);
          }, 0);
          avgDays = (totalDays / completedTasksList.length).toFixed(1);
        }

        // Collect unique collaborators from task assignees
        const uniqueUsers = new Set();
        filteredTasks.forEach(t => {
          if (t.assignee?._id) uniqueUsers.add(t.assignee._id);
        });
        projects.forEach(p => {
          if (p.members) {
            p.members.forEach(m => {
              const uid = m.user?._id || m.user;
              if (uid) uniqueUsers.add(uid.toString());
            });
          }
        });

        setStats({
          avgTaskTime: completedTasksList.length > 0 ? `${avgDays} days` : 'N/A',
          completionRate: `${completionRate}%`,
          productivityLift: completionRate >= 75 ? '+High' : completionRate >= 50 ? '+Med' : 'Low',
          activeCollaborators: uniqueUsers.size,
          totalTasks,
          completedTasks,
          todoTasks,
          inProgressTasks,
          projects,
          trendData: normalizedTrend,
          labels: formattedLabels
        });
      } catch (error) {
        console.error('Error fetching report stats:', error);
      }
    };
    fetchStats();
  }, [timeRange]);

  // Calculate distribution percentages
  const todoPct = stats.totalTasks === 0 ? 0 : Math.round((stats.todoTasks / stats.totalTasks) * 100);
  const inProgressPct = stats.totalTasks === 0 ? 0 : Math.round((stats.inProgressTasks / stats.totalTasks) * 100);
  const donePct = stats.totalTasks === 0 ? 0 : Math.round((stats.completedTasks / stats.totalTasks) * 100);

  // Donut chart calculations (circumference = 2 * pi * 40 = 251.2)
  const circumference = 251.2;
  const doneOffset = circumference - (circumference * donePct / 100);
  const inProgressOffset = circumference - (circumference * inProgressPct / 100);

  return (
    <Layout>
      <div className="mb-8">
        <div className="text-[10px] font-bold text-indigo-600 tracking-wider uppercase mb-2">INTELLIGENCE SUITE</div>
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 mb-2">Analytics & Reporting</h1>
            <p className="text-slate-500 text-sm max-w-lg leading-relaxed">Observe the trajectory of your studio's creative output. Real-time data mapped to architectural milestones.</p>
          </div>
          <div className="flex gap-2">
            <div className="flex bg-white rounded-lg p-1 border border-slate-200 shadow-sm mr-2">
              <button 
                onClick={() => setTimeRange(30)}
                className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors ${timeRange === 30 ? 'bg-indigo-50 text-indigo-700 shadow-sm border border-indigo-100' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Last 30 Days
              </button>
              <button 
                onClick={() => setTimeRange(7)}
                className={`px-4 py-1.5 text-xs font-bold rounded-md transition-colors ${timeRange === 7 ? 'bg-indigo-50 text-indigo-700 shadow-sm border border-indigo-100' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Last 7 Days
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <StatBlock icon={<TimerReset size={18} className="text-indigo-600" />} bg="bg-indigo-50" value={stats.avgTaskTime} label="AVERAGE TASK TIME" />
        <StatBlock icon={<CheckCircle size={18} className="text-emerald-600" />} bg="bg-emerald-50" value={stats.completionRate} label="COMPLETION RATE" />
        <StatBlock icon={<TrendingUp size={18} className="text-blue-600" />} bg="bg-blue-50" value={stats.productivityLift} label="PRODUCTIVITY LEVEL" />
        <StatBlock icon={<Users size={18} className="text-indigo-600" />} bg="bg-indigo-50" value={stats.activeCollaborators.toString()} label="ACTIVE COLLABORATORS" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex flex-col justify-between">
            <div className="flex justify-between items-start mb-8">
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-1 tracking-tight">Task Completion Rate</h3>
                <p className="text-sm text-slate-500">Progress trend over the last {timeRange} operational days</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-indigo-600 border border-indigo-200"></span>
                <span className="text-xs font-semibold text-slate-600">Standard Growth</span>
              </div>
            </div>
            {/* SVG mock graph */}
            <div className="w-full flex-1 min-h-[200px] relative">
               <svg preserveAspectRatio="none" viewBox="0 0 800 200" className="w-full h-full overflow-visible">
                 <defs>
                   <linearGradient id="blueGradient" x1="0" x2="0" y1="0" y2="1">
                     <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.2" />
                     <stop offset="100%" stopColor="#4F46E5" stopOpacity="0" />
                   </linearGradient>
                 </defs>
                 {/* Main Line */}
                 <path 
                    d={stats.trendData.map((y, i) => {
                      const x = (i / (stats.trendData.length - 1)) * 800;
                      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                    }).join(' ')}
                    fill="none" stroke="#4F46E5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" 
                 />
                 {/* Area Fill */}
                 <path 
                    d={`${stats.trendData.map((y, i) => {
                      const x = (i / (stats.trendData.length - 1)) * 800;
                      return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                    }).join(' ')} V 200 H 0 Z`}
                    fill="url(#blueGradient)" 
                 />
                 {/* Data Points (only show circles if 7 points or less for clarity) */}
                 {stats.trendData.length <= 7 && stats.trendData.map((y, i) => (
                   <circle key={i} cx={(i / (stats.trendData.length - 1)) * 800} cy={y} r="6" fill="white" stroke="#4F46E5" strokeWidth="2" />
                 ))}
               </svg>
               <div className="absolute bottom-0 w-full flex justify-between text-[10px] font-bold text-slate-400 mt-4 translate-y-6">
                 {stats.labels.map((l, i) => {
                   // Only show all labels for 7 days, otherwise show every 7th label or first/last
                   const shouldShow = timeRange <= 7 || i === 0 || i === stats.labels.length - 1 || i % 7 === 0;
                   return (
                     <span key={i} className={shouldShow ? 'opacity-100' : 'opacity-0'}>{l}</span>
                   );
                 })}
               </div>
            </div>
            <div className="h-6"></div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm flex flex-col justify-between items-center text-center">
            <div className="self-start text-left w-full">
              <h3 className="text-lg font-bold text-slate-900 mb-1 tracking-tight">Task Distribution</h3>
              <p className="text-sm text-slate-500 mb-6">Tasks allocated per status</p>
            </div>
            <div className="relative w-48 h-48 mb-6">
               <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                  <circle cx="50" cy="50" r="40" stroke="#f1f5f9" strokeWidth="16" fill="none" />
                  <circle cx="50" cy="50" r="40" stroke="#4F46E5" strokeWidth="16" fill="none" strokeDasharray={circumference} strokeDashoffset={doneOffset} className="transition-all duration-1000" />
                  <circle cx="50" cy="50" r="40" stroke="#93C5FD" strokeWidth="16" fill="none" strokeDasharray={circumference} strokeDashoffset={inProgressOffset} className="transition-all duration-1000" />
               </svg>
               <div className="absolute inset-0 flex flex-col items-center justify-center">
                 <span className="text-2xl font-extrabold text-slate-900">{stats.totalTasks}</span>
                 <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">TOTAL TASKS</span>
               </div>
            </div>
            <div className="w-full space-y-3">
               <div className="flex justify-between items-center text-sm">
                 <div className="flex items-center gap-2 font-medium text-slate-600"><span className="w-3 h-3 rounded bg-indigo-600"></span>Done</div>
                 <span className="font-bold text-slate-900">{donePct}%</span>
               </div>
               <div className="flex justify-between items-center text-sm">
                 <div className="flex items-center gap-2 font-medium text-slate-600"><span className="w-3 h-3 rounded bg-indigo-500 opacity-80"></span>In Progress</div>
                 <span className="font-bold text-slate-900">{inProgressPct}%</span>
               </div>
               <div className="flex justify-between items-center text-sm">
                 <div className="flex items-center gap-2 font-medium text-slate-600"><span className="w-3 h-3 rounded bg-slate-200"></span>To Do</div>
                 <span className="font-bold text-slate-900">{todoPct}%</span>
               </div>
            </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-8 border border-slate-100 shadow-sm mb-6">
        <div className="flex justify-between items-center mb-8">
           <div>
              <h3 className="text-lg font-bold text-slate-900 mb-1 tracking-tight">Project Progress</h3>
              <p className="text-sm text-slate-500">Completion status across active projects</p>
           </div>
           <button className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">Sort by Progress <ChevronDown size={14} /></button>
        </div>
        <div className="space-y-6">
          {stats.projects.slice(0, 5).map(proj => (
            <ProgressBar 
              key={proj._id} 
              name={proj.title} 
              progress={proj.progress || 0}
              initial={proj.title ? proj.title[0] : 'P'}
            />
          ))}
          {stats.projects.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-4">No projects found</p>
          )}
        </div>
      </div>

      <div className="mb-4">
        <h3 className="text-lg font-bold text-slate-900 tracking-tight">Task Summary</h3>
      </div>
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
         <div className="grid grid-cols-4 px-6 py-4 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-500">
           <div>STATUS</div>
           <div>COUNT</div>
           <div>PERCENTAGE</div>
           <div>INDICATOR</div>
         </div>
         <div className="divide-y divide-slate-50">
            <SummaryRow label="To Do" count={stats.todoTasks} pct={todoPct} color="bg-slate-400" />
            <SummaryRow label="In Progress" count={stats.inProgressTasks} pct={inProgressPct} color="bg-indigo-600" />
            <SummaryRow label="Done" count={stats.completedTasks} pct={donePct} color="bg-emerald-600" />
         </div>
      </div>

    </Layout>
  );
};

const ChevronDown = ({size}) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>

const StatBlock = ({ icon, bg, value, label }) => (
  <div className="bg-[#FbFcFf] p-6 rounded-2xl border border-slate-100 shadow-sm">
     <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${bg}`}>
       {icon}
     </div>
     <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-1">{value}</h2>
     <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500">{label}</p>
  </div>
);

const ProgressBar = ({ name, progress, initial }) => (
  <div className="flex items-center gap-4">
    <div className="w-36 flex items-center gap-3">
       <div className="w-8 h-8 rounded-full shadow-sm bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-700">{initial}</div>
       <span className="font-semibold text-slate-900 text-sm whitespace-nowrap truncate">{name}</span>
    </div>
    <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden shadow-inner flex">
      <div className="h-full bg-indigo-600 rounded-full relative overflow-hidden" style={{ width: `${progress}%` }}>
         <div className="absolute top-0 right-0 bottom-0 w-8 bg-gradient-to-l from-white/20 to-transparent"></div>
      </div>
    </div>
    <span className="font-bold text-slate-900 w-10 text-right">{progress}%</span>
  </div>
);

const SummaryRow = ({ label, count, pct, color }) => (
  <div className="grid grid-cols-4 px-6 py-4 items-center hover:bg-slate-50 transition-colors text-sm">
    <div className="flex items-center gap-3">
      <span className={`w-2.5 h-2.5 rounded-full ${color}`}></span>
      <span className="font-bold text-slate-900">{label}</span>
    </div>
    <div className="font-semibold text-slate-700">{count}</div>
    <div className="font-semibold text-slate-700">{pct}%</div>
    <div className="flex-1">
      <div className="h-2 w-full max-w-[120px] bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }}></div>
      </div>
    </div>
  </div>
);

export default Reports;
