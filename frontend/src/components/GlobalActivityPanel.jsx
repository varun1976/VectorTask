import React, { useState, useEffect } from 'react';
import { X, Clock, History, AlertCircle } from 'lucide-react';
import axios from 'axios';
import { socket } from '../socket';

const GlobalActivityPanel = ({ isOpen, onClose }) => {
  const [activities, setActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchActivities();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleNewActivity = (activity) => {
      setActivities(prev => [activity, ...prev].slice(0, 50));
    };

    socket.on('activityAdded', handleNewActivity);
    return () => socket.off('activityAdded', handleNewActivity);
  }, []);

  const fetchActivities = async () => {
    setIsLoading(true);
    try {
      const { data } = await axios.get('http://localhost:5000/api/projects/all/activity');
      setActivities(data);
    } catch (error) {
      console.error('Error fetching global activities:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (ts) => {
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

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300" 
        onClick={onClose}
      />
      
      {/* Panel */}
      <div 
        className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 ease-out"
        style={{ animation: 'slideIn 0.3s ease-out' }}
      >
        <div className="px-6 py-6 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <History size={20} />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 leading-tight">Global Activity</h2>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Real-time audit trail</p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-8 space-y-8 custom-scrollbar">
          {isLoading && activities.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
               <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mb-4"></div>
               <p className="text-xs font-bold uppercase tracking-widest">Loading history...</p>
            </div>
          ) : activities.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400 text-center">
              <Clock size={48} className="mb-4 opacity-20" />
              <p className="text-sm font-bold text-slate-600 uppercase tracking-wider mb-1">No activities recorded</p>
              <p className="text-xs max-w-[200px]">Once users start interacting with tasks, the logs will appear here.</p>
            </div>
          ) : (
            <div className="relative">
              {/* Timeline Line */}
              <div className="absolute left-4 top-2 bottom-2 w-px bg-slate-100"></div>
              
              <div className="space-y-8">
                {activities.map((act, i) => (
                  <div key={act._id || i} className="relative flex gap-5 pl-0.5 group">
                    <div className="flex-shrink-0 z-10">
                      {act.user?.avatar ? (
                        <img 
                          src={act.user.avatar} 
                          className="w-9 h-9 rounded-full border-2 border-white ring-1 ring-slate-100 shadow-sm" 
                          alt="" 
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border-2 border-white ring-1 ring-slate-100 shadow-sm">
                          {act.user?.name ? act.user.name[0] : '?'}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 pt-0.5">
                       <div className="flex items-center gap-2 mb-1">
                         <span className="text-sm font-bold text-slate-900">{act.user?.name || 'Someone'}</span>
                         <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                         <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{formatTime(act.createdAt)}</span>
                       </div>
                       <p className="text-sm text-slate-600 leading-relaxed bg-slate-50/50 p-3 rounded-2xl border border-slate-100 group-hover:bg-slate-50 transition-colors">
                         {renderMessage(act.message)}
                         {act.task && (
                           <span className="block mt-2 text-[10px] font-extrabold text-indigo-600 uppercase tracking-widest">
                             Task: {act.task.title}
                           </span>
                         )}
                         {act.project && !act.task && (
                           <span className="block mt-2 text-[10px] font-extrabold text-indigo-600 uppercase tracking-widest">
                             Project: {act.project.title}
                           </span>
                         )}
                       </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 text-center">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Showing last 50 activities</p>
        </div>
      </div>

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}</style>
    </div>
  );
};

export default GlobalActivityPanel;
