import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { MoreHorizontal, Plus, Clock, CheckCircle2, X } from 'lucide-react';
import axios from 'axios';
import { socket } from '../socket';
import { PRIORITY_MAP, STATUS_MAP } from '../utils/constants';

const KanbanBoard = () => {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [modalColumn, setModalColumn] = useState('To Do');
  const [formData, setFormData] = useState({ title: '', project: '', priority: 'MEDIUM', assignee: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draggedTask, setDraggedTask] = useState(null);

  const fetchTasks = async () => {
    try {
      const { data } = await axios.get('http://localhost:5000/api/tasks?limit=1000');
      setTasks(data.tasks || data);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  const fetchProjects = async () => {
    try {
      const [{ data: projData }, { data: usersData }] = await Promise.all([
        axios.get('http://localhost:5000/api/projects'),
        axios.get('http://localhost:5000/api/users')
      ]);
      setProjects(projData.projects || projData);
      setUsers(usersData);
    } catch (error) {
      console.error('Error fetching modal data:', error);
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchProjects();

    socket.on('taskCreated', (newTask) => {
      setTasks(prev => {
        if (prev.some(t => t._id === newTask._id)) return prev;
        return [...prev, newTask];
      });
    });

    socket.on('taskUpdated', (updatedTask) => {
      setTasks(prev => prev.map(t => t._id === updatedTask._id ? updatedTask : t));
    });

    socket.on('taskDeleted', (taskId) => {
      setTasks(prev => prev.filter(t => t._id !== taskId));
    });

    socket.on('projectCreated', (project) => {
      setProjects(prev => {
        if (prev.some(p => p._id === project._id)) return prev;
        return [...prev, project];
      });
    });

    socket.on('projectDeleted', (projectId) => {
      setProjects(prev => prev.filter(p => p._id !== projectId));
    });

    return () => {
      socket.off('taskCreated');
      socket.off('taskUpdated');
      socket.off('taskDeleted');
      socket.off('projectCreated');
      socket.off('projectUpdated');
      socket.off('projectDeleted');
    };
  }, []);

  useEffect(() => {
    if (projects.length > 0) {
      projects.forEach(p => {
        socket.emit('joinProject', p._id);
      });
    }
  }, [projects]);

  const todoTasks = tasks.filter(t => t.column === 'To Do');
  const inProgressTasks = tasks.filter(t => t.column === 'In Progress');
  const doneTasks = tasks.filter(t => t.column === 'Done');

  const handleCreate = async () => {
    if (!formData.title.trim()) return;
    setIsSubmitting(true);
    try {
      const payload = {
        title: formData.title,
        column: modalColumn,
        priority: formData.priority,
        status: modalColumn === 'Done' ? 'Completed' : 'In Progress',
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      };
      payload.project = formData.project;
      if (formData.assignee) payload.assignee = formData.assignee;

      const { data } = await axios.post('http://localhost:5000/api/tasks', payload);
      setTasks(prev => [...prev, data]);
      setShowModal(false);
      setFormData({ title: '', project: '', priority: 'MEDIUM', assignee: '' });
    } catch (error) {
      console.error('Error creating task:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDrop = async (targetColumn) => {
    if (!draggedTask || draggedTask.column === targetColumn) {
      setDraggedTask(null);
      return;
    }
    try {
      await axios.put(`http://localhost:5000/api/tasks/${draggedTask._id}/column`, { column: targetColumn });
      setTasks(prev => prev.map(t => t._id === draggedTask._id ? { ...t, column: targetColumn } : t));
    } catch (error) {
      console.error('Error updating task column:', error);
    } finally {
      setDraggedTask(null);
    }
  };

  const openAddModal = (column) => {
    setModalColumn(column);
    setShowModal(true);
  };

  return (
    <Layout>
      <div className="mb-8 flex justify-between items-end">
        <div>
           <div className="text-[10px] font-bold text-indigo-600 tracking-wider uppercase mb-2">PROJECTS &gt; TASK BOARD</div>
           <h1 className="text-3xl font-extrabold text-slate-900">Kanban Board</h1>
        </div>
      </div>

      <div className="flex items-start gap-6 overflow-x-auto pb-8 snap-x">
        {/* TO DO COLUMN */}
        <div 
          className="w-80 flex-shrink-0 snap-center"
          onDragOver={e => e.preventDefault()}
          onDrop={() => handleDrop('To Do')}
        >
          <div className="flex items-center justify-between mb-4 px-1">
             <div className="flex items-center gap-2">
               <div className="w-2 h-2 rounded-full bg-slate-300"></div>
               <h3 className="font-bold text-slate-800 text-sm tracking-wider uppercase">TO DO</h3>
               <span className="bg-white border border-slate-200 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">{String(todoTasks.length).padStart(2, '0')}</span>
             </div>
             <button className="text-slate-400 hover:text-slate-700"><MoreHorizontal size={18} /></button>
          </div>
          
          <div className="space-y-4">
            {todoTasks.map(task => (
              <KanbanCard 
                key={task._id}
                task={task}
                priority={`${task.priority} PRIORITY`}
                urgencyColor={PRIORITY_MAP[task.priority]?.color || 'text-indigo-700 bg-indigo-50'}
                title={task.title}
                date={task.date}
                onDragStart={() => setDraggedTask(task)}
              />
            ))}
            
            <button 
              onClick={() => openAddModal('To Do')}
              className="w-full py-4 border-2 border-dashed border-slate-200 text-slate-400 font-semibold text-sm rounded-2xl hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/50 transition-colors flex items-center justify-center gap-2"
            >
              <Plus size={18} /> Add New Task
            </button>
          </div>
        </div>

        {/* IN PROGRESS COLUMN */}
        <div 
          className="w-80 flex-shrink-0 snap-center"
          onDragOver={e => e.preventDefault()}
          onDrop={() => handleDrop('In Progress')}
        >
          <div className="flex items-center justify-between mb-4 px-1">
             <div className="flex items-center gap-2">
               <div className="w-2 h-2 rounded-full bg-indigo-600"></div>
               <h3 className="font-bold text-slate-800 text-sm tracking-wider uppercase">IN PROGRESS</h3>
               <span className="bg-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full">{String(inProgressTasks.length).padStart(2, '0')}</span>
             </div>
             <button className="text-slate-400 hover:text-slate-700"><MoreHorizontal size={18} /></button>
          </div>
          
          <div className="space-y-4">
            {inProgressTasks.map(task => (
              <KanbanCard 
                key={task._id}
                task={task}
                priority={`${task.priority} PRIORITY`}
                urgencyColor={PRIORITY_MAP[task.priority]?.color || 'text-indigo-700 bg-indigo-50'}
                title={task.title}
                date={task.date}
                isActive
                onDragStart={() => setDraggedTask(task)}
              />
            ))}
            
            <button 
              onClick={() => openAddModal('In Progress')}
              className="w-full py-4 border-2 border-dashed border-slate-200 text-slate-400 font-semibold text-sm rounded-2xl hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/50 transition-colors flex items-center justify-center gap-2"
            >
              <Plus size={18} /> Add New Task
            </button>
          </div>
        </div>

         {/* DONE COLUMN */}
         <div 
          className="w-80 flex-shrink-0 snap-center"
          onDragOver={e => e.preventDefault()}
          onDrop={() => handleDrop('Done')}
        >
          <div className="flex items-center justify-between mb-4 px-1 opacity-80">
             <div className="flex items-center gap-2">
               <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
               <h3 className="font-bold text-slate-800 text-sm tracking-wider uppercase">DONE</h3>
               <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full">{String(doneTasks.length).padStart(2, '0')}</span>
             </div>
             <button className="text-slate-400 hover:text-slate-700"><MoreHorizontal size={18} /></button>
          </div>
          
          <div className="space-y-4">
            {doneTasks.map(task => (
              <CompletedCard 
                key={task._id}
                task={task}
                title={task.title}
                time={task.date || 'Completed'}
                onDragStart={() => setDraggedTask(task)}
              />
            ))}
            {doneTasks.length === 0 && (
              <div className="bg-slate-50/50 border-2 border-dashed border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center text-slate-400 uppercase tracking-widest text-[10px] font-bold h-32">
                 <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mb-2 opacity-50"><path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h14"/><path d="m14 14 6-6"/><path d="m15 8 6 6"/></svg>
                 ARCHIVE IS EMPTY
              </div>
            )}
            <button 
              onClick={() => openAddModal('Done')}
              className="w-full py-4 border-2 border-dashed border-slate-200 text-slate-400 font-semibold text-sm rounded-2xl hover:border-slate-300 hover:text-slate-600 transition-colors flex items-center justify-center gap-2"
            >
              <Plus size={18} /> Add New Task
            </button>
          </div>
        </div>
      </div>

      {/* Create Task Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl border border-slate-100" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-extrabold text-slate-900">Add to {modalColumn}</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 transition-colors"><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Task Title *</label>
                <input 
                  type="text" value={formData.title} 
                  onChange={e => setFormData({...formData, title: e.target.value})}
                  placeholder="e.g. Design checkout flow"
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow" 
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Project</label>
                <select 
                  value={formData.project} 
                  onChange={e => setFormData({...formData, project: e.target.value})}
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                >
                  <option value="" disabled>Select Project *</option>
                  {projects.map(p => <option key={p._id} value={p._id}>{p.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Priority</label>
                <select 
                  value={formData.priority} 
                  onChange={e => setFormData({...formData, priority: e.target.value})}
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                >
                  <option value="HIGH">High Priority</option>
                  <option value="MEDIUM">Medium Priority</option>
                  <option value="LOW">Low Priority</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Assignee</label>
                <select 
                  value={formData.assignee} 
                  onChange={e => setFormData({...formData, assignee: e.target.value})}
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                >
                  <option value="">Assign to Me (Default)</option>
                  {users.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-8">
              <button onClick={() => setShowModal(false)} className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-50 transition-colors">Cancel</button>
              <button 
                onClick={handleCreate} 
                disabled={isSubmitting || !formData.title.trim() || !formData.project}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
              >
                {isSubmitting ? 'Adding...' : 'Add Task'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

const KanbanCard = ({ task, priority, urgencyColor, title, date, isActive, onDragStart }) => (
  <div 
    draggable
    onDragStart={onDragStart}
    className={`relative overflow-hidden bg-white p-5 rounded-2xl border shadow-sm hover:shadow-md transition-shadow group cursor-grab active:cursor-grabbing ${isActive ? 'border-indigo-500 shadow-lg shadow-indigo-100' : 'border-slate-100'}`}
  >
    {isActive && <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500 rounded-l-2xl pointer-events-none"></div>}
    <div className="flex justify-between items-start mb-3">
        <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded border border-transparent shadow-sm ${urgencyColor}`}>{priority}</span>
        <button className="text-slate-300 hover:text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity"><svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="1" stroke="currentColor" strokeWidth="2"/><circle cx="19" cy="12" r="1" stroke="currentColor" strokeWidth="2"/><circle cx="5" cy="12" r="1" stroke="currentColor" strokeWidth="2"/></svg></button>
    </div>
    <h4 className="font-bold text-slate-900 leading-snug mb-5 text-[15px]">{title}</h4>
    <div className="flex justify-between items-center text-slate-400">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
          <span className="text-slate-500">{date}</span>
        </div>
        {task?.assignee?.avatar ? (
          <img src={task.assignee.avatar} className="w-6 h-6 rounded-full bg-slate-200" alt="User" />
        ) : (
          <div className="w-6 h-6 rounded-full border-2 border-dashed border-slate-300"></div>
        )}
    </div>
  </div>
);

const CompletedCard = ({ task, title, time, onDragStart }) => (
  <div 
    draggable
    onDragStart={onDragStart}
    className="bg-slate-50 p-5 rounded-2xl border border-slate-100 opacity-75 grayscale-[20%] transition-opacity hover:opacity-100 cursor-grab active:cursor-grabbing"
  >
    <div className="flex justify-between items-start mb-2">
        <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600 mb-2">
          <CheckCircle2 size={12} className="fill-emerald-100" /> COMPLETED
        </span>
    </div>
    <h4 className="font-bold text-slate-400 line-through decoration-slate-300 leading-snug mb-4 text-[15px]">{title}</h4>
    <div className="flex justify-between items-center">
        <span className="text-xs font-semibold text-slate-400 italic">{time}</span>
        {task?.assignee?.avatar ? (
          <img src={task.assignee.avatar} className="w-6 h-6 rounded-full opacity-60" alt="User" />
        ) : (
          <div className="w-6 h-6 rounded-full bg-slate-200 opacity-60"></div>
        )}
    </div>
  </div>
);

export default KanbanBoard;
