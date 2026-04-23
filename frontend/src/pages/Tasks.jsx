import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { Filter, ChevronRight, ChevronDown, MoreVertical, AlignLeft, Plus, X, Pencil, Trash2, MessageCircle, Send } from 'lucide-react';
import axios from 'axios';
import { socket } from '../socket';

import { STATUS_MAP, PRIORITY_MAP } from '../utils/constants';

const Tasks = () => {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [formData, setFormData] = useState({ 
    title: '', description: '', project: '', priority: 'MEDIUM', column: 'To Do', deadline: '', assignee: '' 
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter state
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({ project: '', priority: '', status: '', deadline: '', sort: '', assignedToMe: false });
  const [appliedFilters, setAppliedFilters] = useState({ project: '', priority: '', status: '', deadline: '', sort: '', assignedToMe: false });
  const [activeFilterCount, setActiveFilterCount] = useState(0);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [metrics, setMetrics] = useState({ totalActive: 0, completed: 0, dueToday: 0 });

  // Comments state
  const [showComments, setShowComments] = useState(null);

  const fetchTasks = async (appliedFilters = {}, page = 1) => {
    try {
      // Build query string dynamically
      const params = new URLSearchParams();
      if (appliedFilters.project) params.append('project', appliedFilters.project);
      if (appliedFilters.priority) params.append('priority', appliedFilters.priority);
      if (appliedFilters.status) params.append('status', appliedFilters.status);
      if (appliedFilters.deadline) params.append('deadline', appliedFilters.deadline);
      if (appliedFilters.sort) params.append('sort', appliedFilters.sort);
      if (appliedFilters.assignedToMe) params.append('assignedToMe', 'true');
      params.append('page', page.toString());
      params.append('limit', '10');

      const url = `http://localhost:5000/api/tasks?${params.toString()}`;

      console.log('[Tasks] Fetching:', url);
      const { data } = await axios.get(url);
      // Backend returns { tasks, page, totalPages, totalCount, limit, metrics }
      setTasks(data.tasks || data);
      setCurrentPage(data.page || 1);
      setTotalPages(data.totalPages || 1);
      setTotalCount(data.totalCount || 0);
      if (data.metrics) setMetrics(data.metrics);
      console.log('[Tasks] Page', data.page, '/', data.totalPages, '| Showing', (data.tasks || data).length, '/', data.totalCount);
    } catch (error) {
      console.error('Error fetching tasks:', error);
    }
  };

  const handleTaskUpdate = (updatedTask) => {
    setTasks(prev => prev.map(t => t._id === updatedTask._id ? updatedTask : t));
    if (showComments && showComments._id === updatedTask._id) {
      setShowComments(updatedTask);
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
    fetchTasks(filters, currentPage);
    fetchProjects();

    socket.on('taskCreated', (task) => {
      setTasks(prev => {
        if (prev.some(t => t._id === task._id)) return prev;
        return [task, ...prev];
      });
    });

    socket.on('taskUpdated', (task) => {
      setTasks(prev => prev.map(t => t._id === task._id ? task : t));
    });

    socket.on('taskDeleted', (taskId) => {
      setTasks(prev => prev.filter(t => t._id !== taskId));
    });

    socket.on('commentAdded', (updatedTask) => {
      setTasks(prev => prev.map(t => t._id === updatedTask._id ? updatedTask : t));
    });

    socket.on('activityAdded', (activity) => {
      // If activity is for a task, we might want to update the tasks list if it contains some data
      // but primarily this is for the timeline. 
      // If the timeline/comments panel is open for this task/project, it will listen to it.
      console.log('[Socket] Activity added:', activity);
    });

    socket.on('projectUpdated', (updatedProject) => {
      setProjects(prev => prev.map(p => p._id === updatedProject._id ? updatedProject : p));
    });

    return () => {
      socket.off('taskCreated');
      socket.off('taskUpdated');
      socket.off('taskDeleted');
      socket.off('commentAdded');
      socket.off('activityAdded');
    };
  }, []); // Initial load only

  useEffect(() => {
    if (projects.length > 0) {
      projects.forEach(p => socket.emit('joinProject', p._id));
    }
  }, [projects]);

  useEffect(() => {
    fetchTasks(appliedFilters, currentPage);
  }, [currentPage, appliedFilters]);

  const goToPage = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    fetchTasks(filters, page);
  };

  const applyFilters = () => {
    console.log('[Tasks] Applying filters:', filters);
    const count = Object.values(filters).filter(v => v !== '' && v !== false).length;
    setActiveFilterCount(count);
    setCurrentPage(1);
    setAppliedFilters(filters);
    setShowFilters(false);
  };

  const clearFilters = () => {
    const cleared = { project: '', priority: '', status: '', deadline: '', sort: '', assignedToMe: false };
    setFilters(cleared);
    setAppliedFilters(cleared);
    setActiveFilterCount(0);
    setCurrentPage(1);
    setShowFilters(false);
  };

  const openCreateModal = () => {
    setEditingTask(null);
    setFormData({ title: '', description: '', project: '', priority: 'MEDIUM', column: 'To Do', deadline: '', assignee: '' });
    setShowModal(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setFormData({
      title: task.title,
      description: task.description || '',
      project: task.project?._id || '',
      priority: task.priority || 'MEDIUM',
      column: task.column || 'To Do',
      deadline: task.deadline ? new Date(task.deadline).toISOString().split('T')[0] : '',
      assignee: task.assignee?._id || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!formData.title.trim()) return;
    setIsSubmitting(true);
    const status = formData.column;

    try {
      if (editingTask) {
        const payload = {
          title: formData.title,
          description: formData.description,
          priority: formData.priority,
          column: formData.column,
          status,
          deadline: formData.deadline || undefined,
        };
        if (formData.project) payload.project = formData.project;
        if (formData.assignee) payload.assignee = formData.assignee;

        console.log('[Tasks] Updating task:', editingTask._id, payload);
        const { data } = await axios.put(`http://localhost:5000/api/tasks/${editingTask._id}`, payload);
        setTasks(prev => prev.map(t => t._id === data._id ? data : t));
      } else {
        const payload = {
          title: formData.title,
          description: formData.description,
          priority: formData.priority,
          column: formData.column,
          status,
          date: formData.deadline || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        };
        payload.project = formData.project;
        if (formData.assignee) payload.assignee = formData.assignee;
        if (formData.deadline) payload.deadline = formData.deadline;

        console.log('[Tasks] Creating task:', payload);
        const { data } = await axios.post('http://localhost:5000/api/tasks', payload);
        setTasks(prev => {
          if (prev.some(t => t._id === data._id)) return prev;
          return [data, ...prev];
        });
      }

      setShowModal(false);
      setEditingTask(null);
      setFormData({ title: '', description: '', project: '', priority: 'MEDIUM', column: 'To Do', deadline: '', assignee: '' });
    } catch (error) {
      console.error('Error saving task:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`http://localhost:5000/api/tasks/${id}`);
      setTasks(prev => prev.filter(t => t._id !== id));
    } catch (error) {
      console.error('Error deleting task:', error);
    }
  };

  // Metrics derived from backend global stats
  const completedCount = metrics.completed;
  const dueTodayCount = metrics.dueToday;
  const totalActiveCount = metrics.totalActive;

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
        <div className="text-xs font-bold text-indigo-600 tracking-wider uppercase mb-2">WORKSPACE / PROJECTS</div>
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 mb-2">Task Ecosystem</h1>
            <p className="text-slate-500 text-sm max-w-xl">Manage complex workflows with architectural precision. Nested tasks and real-time status tracking for high-performance teams.</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="relative">
              <button 
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-lg border shadow-sm transition-colors ${
                  activeFilterCount > 0 
                    ? 'text-indigo-700 bg-indigo-50 border-indigo-200' 
                    : 'text-slate-600 hover:text-slate-900 bg-white border-slate-200'
                }`}
              >
                <Filter size={16} /> Filter
                {activeFilterCount > 0 && (
                  <span className="w-5 h-5 bg-indigo-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">{activeFilterCount}</span>
                )}
              </button>

              {/* Filter Dropdown Panel */}
              {showFilters && (
                <div className="absolute right-0 top-12 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-5" onClick={e => e.stopPropagation()}>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-sm font-bold text-slate-900">Filter Tasks</h3>
                    <button onClick={() => setShowFilters(false)} className="text-slate-400 hover:text-slate-700"><X size={16} /></button>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Project</label>
                      <select 
                        value={filters.project} 
                        onChange={e => setFilters({...filters, project: e.target.value})}
                        className="w-full border border-slate-200 rounded-lg p-2.5 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                      >
                        <option value="">All Projects</option>
                        {projects.map(p => <option key={p._id} value={p._id}>{p.title}</option>)}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Priority</label>
                        <select 
                          value={filters.priority} 
                          onChange={e => setFilters({...filters, priority: e.target.value})}
                          className="w-full border border-slate-200 rounded-lg p-2.5 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        >
                          <option value="">All</option>
                          <option value="HIGH">High</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="LOW">Low</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Status</label>
                        <select 
                          value={filters.status} 
                          onChange={e => setFilters({...filters, status: e.target.value})}
                          className="w-full border border-slate-200 rounded-lg p-2.5 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        >
                          <option value="">All</option>
                          <option value="To Do">To Do</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Done">Done</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Due Before</label>
                        <input 
                          type="date" 
                          value={filters.deadline} 
                          onChange={e => setFilters({...filters, deadline: e.target.value})}
                          className="w-full border border-slate-200 rounded-lg p-2.5 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Sort By</label>
                        <select 
                          value={filters.sort} 
                          onChange={e => setFilters({...filters, sort: e.target.value})}
                          className="w-full border border-slate-200 rounded-lg p-2.5 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        >
                          <option value="">Newest First</option>
                          <option value="deadline_asc">Deadline ↑</option>
                          <option value="deadline_desc">Deadline ↓</option>
                          <option value="priority">Priority</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <label className="flex items-center gap-3 cursor-pointer group">
                      <div className="relative">
                        <input 
                          type="checkbox" 
                          checked={filters.assignedToMe}
                          onChange={e => setFilters({...filters, assignedToMe: e.target.checked})}
                          className="sr-only peer"
                        />
                        <div className="w-10 h-5 bg-slate-200 rounded-full peer peer-checked:bg-indigo-600 transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5"></div>
                      </div>
                      <span className="text-sm font-bold text-slate-700 group-hover:text-indigo-600 transition-colors">Assigned to me</span>
                    </label>
                  </div>

                  <div className="flex gap-2 mt-5 pt-4 border-t border-slate-100">
                    <button 
                      onClick={clearFilters}
                      className="flex-1 px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-50 transition-colors border border-slate-200"
                    >
                      Clear All
                    </button>
                    <button 
                      onClick={applyFilters}
                      className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
                    >
                      Apply Filters
                    </button>
                  </div>
                </div>
              )}
            </div>
            <button 
              onClick={openCreateModal}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors"
            >
              New Task
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-1">TOTAL ACTIVE</p>
            <h2 className="text-3xl font-extrabold text-slate-900">{totalActiveCount} Tasks</h2>
          </div>
        </div>
        <div className="bg-[#EEF2FF] p-6 rounded-2xl border border-indigo-50 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase font-bold tracking-wider text-indigo-600 mb-1">DUE TODAY</p>
            <h2 className="text-3xl font-extrabold text-indigo-700">{dueTodayCount} Urgent</h2>
          </div>
        </div>
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
             <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-1">COMPLETED</p>
             <h2 className="text-3xl font-extrabold text-slate-900">{completedCount} Total</h2>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl shadow-sm mb-8 overflow-hidden">
         <div className="grid grid-cols-12 px-6 py-4 border-b border-slate-100 items-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <div className="col-span-4">TASK TITLE</div>
            <div className="col-span-2">PROJECT</div>
            <div className="col-span-1">PRIORITY</div>
            <div className="col-span-2 pl-4">STATUS</div>
            <div className="col-span-1">ASSIGNEE</div>
            <div className="col-span-2 flex justify-between">
              <span>DEADLINE</span>
              <span>ACTIONS</span>
            </div>
         </div>

         <div className="divide-y divide-slate-50 text-sm">
            {tasks.map(task => (
              <TaskRow 
                key={task._id}
                task={task}
                onDelete={handleDelete}
                onEdit={openEditModal}
                onOpenComments={setShowComments}
              />
            ))}
            {tasks.length === 0 && (
              <div className="px-6 py-12 text-center text-slate-400">
                <p className="font-medium">No tasks yet. Click "New Task" to create one.</p>
              </div>
            )}
         </div>
         
         <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between text-sm text-slate-500 bg-slate-50/50">
          SHOWING {tasks.length} OF {totalCount} TASKS
          <div className="flex items-center gap-1">
             <button 
               onClick={() => goToPage(currentPage - 1)}
               disabled={currentPage <= 1}
               className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${currentPage <= 1 ? 'text-slate-300 cursor-not-allowed' : 'hover:bg-slate-200 text-slate-600'}`}
             >&lt;</button>
             {Array.from({ length: totalPages }, (_, i) => i + 1).map(pg => (
               <button 
                 key={pg}
                 onClick={() => goToPage(pg)}
                 className={`w-8 h-8 flex items-center justify-center rounded-lg font-bold text-sm transition-colors ${
                   pg === currentPage 
                     ? 'text-white bg-indigo-600 shadow-sm border border-indigo-600' 
                     : 'text-slate-600 hover:bg-slate-200'
                 }`}
               >{pg}</button>
             ))}
             <button 
               onClick={() => goToPage(currentPage + 1)}
               disabled={currentPage >= totalPages}
               className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${currentPage >= totalPages ? 'text-slate-300 cursor-not-allowed' : 'hover:bg-slate-200 text-slate-600'}`}
             >&gt;</button>
          </div>
        </div>
      </div>

      {/* Create / Edit Task Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => { setShowModal(false); setEditingTask(null); }}>
          <div className="bg-white rounded-3xl p-8 w-full max-w-lg shadow-2xl border border-slate-100" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-extrabold text-slate-900">{editingTask ? 'Edit Task' : 'New Task'}</h2>
              <button onClick={() => { setShowModal(false); setEditingTask(null); }} className="text-slate-400 hover:text-slate-700 transition-colors"><X size={20} /></button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Task Title *</label>
                <input 
                  type="text" value={formData.title} 
                  onChange={e => setFormData({...formData, title: e.target.value})}
                  placeholder="e.g. Design homepage wireframe"
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow" 
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Description</label>
                <textarea 
                  value={formData.description} 
                  onChange={e => setFormData({...formData, description: e.target.value})}
                  placeholder="Task details..."
                  rows={3}
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow resize-none" 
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
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Priority</label>
                  <select 
                    value={formData.priority} 
                    onChange={e => setFormData({...formData, priority: e.target.value})}
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                  >
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Status</label>
                  <select 
                    value={formData.column} 
                    onChange={e => setFormData({...formData, column: e.target.value})}
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Done">Done</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Deadline</label>
                  <input 
                    type="date" value={formData.deadline} 
                    onChange={e => setFormData({...formData, deadline: e.target.value})}
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow" 
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Assignee</label>
                <select 
                  value={formData.assignee} 
                  onChange={e => setFormData({...formData, assignee: e.target.value})}
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                >
                  <option value="">Assign to Me (Default)</option>
                  {users.map(u => <option key={u._id} value={u._id}>{u.name} ({u.email})</option>)}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-8">
              <button onClick={() => { setShowModal(false); setEditingTask(null); }} className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-50 transition-colors">Cancel</button>
              <button 
                onClick={handleSubmit} 
                disabled={isSubmitting || !formData.title.trim() || !formData.project}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    {editingTask ? 'Saving...' : 'Creating...'}
                  </span>
                ) : editingTask ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Comments Slide-over Panel */}
      {showComments && (
        <CommentsPanel 
          task={showComments} 
          onClose={() => setShowComments(null)} 
          onTaskUpdate={handleTaskUpdate}
        />
      )}
    </Layout>
  );
};

const TaskRow = ({ task, onDelete, onEdit, onOpenComments }) => {
  const [showMenu, setShowMenu] = useState(false);

  const statusInfo = STATUS_MAP[task.status] || STATUS_MAP[task.column] || { label: task.status || task.column, color: 'bg-indigo-600' };
  const priorityInfo = PRIORITY_MAP[task.priority] || { label: task.priority, color: 'text-indigo-700 bg-indigo-50' };
  const projectName = task.project?.title || '';
  const commentCount = task.comments?.length || 0;

  return (
    <div className="grid grid-cols-12 px-6 py-4 items-center hover:bg-slate-50 transition-colors group border-transparent border-l-2 hover:border-indigo-500 cursor-pointer">
      <div className="col-span-4 flex items-center gap-3 relative group/title">
         <ChevronRight size={18} className="text-slate-400 flex-shrink-0" />
         <div className="min-w-0">
           <span className="font-bold text-slate-900 truncate block">{task.title}</span>
           {task.description && (
             <div className="absolute left-8 top-full mt-1 w-72 bg-slate-900 text-white text-xs font-medium rounded-xl px-4 py-3 shadow-xl z-50 opacity-0 invisible group-hover/title:opacity-100 group-hover/title:visible transition-all duration-200 translate-y-1 group-hover/title:translate-y-0 pointer-events-none leading-relaxed">
               <div className="absolute -top-1 left-4 w-2 h-2 bg-slate-900 rotate-45"></div>
               {task.description}
             </div>
           )}
         </div>
      </div>
      <div className="col-span-2">
        {projectName ? (
          <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-2 py-1 rounded-md truncate inline-block max-w-full">{projectName}</span>
        ) : (
          <span className="text-xs text-slate-300 italic">No project</span>
        )}
      </div>
      <div className="col-span-1">
        <span className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border border-transparent shadow-sm ${priorityInfo.color}`}>{priorityInfo.label}</span>
      </div>
      <div className="col-span-2 flex items-center gap-2 pl-4">
         <span className={`w-2 h-2 rounded-full ${statusInfo.color}`}></span>
         <span className="text-slate-700 font-medium">{statusInfo.label}</span>
      </div>
      <div className="col-span-1">
        <div className="flex -space-x-2">
          {task.assignee?.avatar ? (
            <img className="w-8 h-8 rounded-full border-2 border-white bg-slate-200 shadow-sm" src={task.assignee.avatar} alt="M" />
          ) : (
            <div className="w-8 h-8 rounded-full border-2 border-white bg-indigo-100 flex items-center justify-center text-[10px] font-bold text-indigo-700 shadow-sm">
              {task.assignee?.name ? task.assignee.name[0] : '?'}
            </div>
          )}
        </div>
      </div>
      <div className="col-span-2 flex justify-between items-center text-slate-600 font-medium relative">
        <span className="text-sm">{task.date || '—'}</span>
        <button 
          onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
        >
          <MoreVertical size={16} />
        </button>
        {showMenu && (
          <div className="absolute right-0 top-8 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-50 w-44">
            <button 
              onClick={(e) => { e.stopPropagation(); onEdit(task); setShowMenu(false); }}
              className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2"
            >
              <Pencil size={14} /> Edit Task
            </button>
            <div className="h-px bg-slate-100 mx-2"></div>
            <button 
              onClick={(e) => { e.stopPropagation(); onOpenComments(task); setShowMenu(false); }}
              className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2"
            >
              <MessageCircle size={14} /> Comments
              {commentCount > 0 && (
                <span className="ml-auto w-5 h-5 bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-full flex items-center justify-center">{commentCount}</span>
              )}
            </button>
            <div className="h-px bg-slate-100 mx-2"></div>
            <button 
              onClick={(e) => { e.stopPropagation(); onDelete(task._id); setShowMenu(false); }}
              className="w-full text-left px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
            >
              <Trash2 size={14} /> Delete Task
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const CommentsPanel = ({ task, onClose, onTaskUpdate }) => {
  const [activeTab, setActiveTab] = useState('comments'); // 'comments' | 'activity'
  const [activities, setActivities] = useState([]);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [isSending, setIsSending] = useState(false);
  const comments = task.comments || [];

  useEffect(() => {
    if (activeTab === 'activity') {
      fetchActivity();
    }
  }, [activeTab, task._id]);

  useEffect(() => {
    const handleActivity = (activity) => {
      if (activity.task === task._id || (!activity.task && activity.project === task.project?._id)) {
        setActivities(prev => [activity, ...prev]);
      }
    };

    socket.on('activityAdded', handleActivity);
    return () => socket.off('activityAdded', handleActivity);
  }, [task._id, task.project?._id]);

  const fetchActivity = async () => {
    setIsLoadingActivity(true);
    try {
      const { data } = await axios.get(`http://localhost:5000/api/tasks/${task._id}/activity`);
      setActivities(data);
    } catch (error) {
      console.error('Error fetching activity:', error);
    } finally {
      setIsLoadingActivity(false);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) return;
    setIsSending(true);
    try {
      const { data } = await axios.put(`http://localhost:5000/api/tasks/${task._id}`, {
        comment: newComment.trim()
      });
      onTaskUpdate(data);
      setNewComment('');
    } catch (error) {
      console.error('Error adding comment:', error);
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const { data } = await axios.put(`http://localhost:5000/api/tasks/${task._id}`, {
        deleteCommentId: commentId
      });
      onTaskUpdate(data);
    } catch (error) {
      console.error('Error deleting comment:', error);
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
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex justify-end" onClick={onClose}>
      <div 
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in"
        onClick={e => e.stopPropagation()}
        style={{ animation: 'slideIn 0.25s ease-out' }}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-2 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Task Timeline</h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5 truncate max-w-[280px]">{task.title}</p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-700 transition-colors p-1 rounded-lg hover:bg-slate-100">
              <X size={20} />
            </button>
          </div>
          
          <div className="flex gap-6">
            <button 
              onClick={() => setActiveTab('comments')}
              className={`pb-3 text-xs font-bold uppercase tracking-wider transition-colors relative ${activeTab === 'comments' ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Comments
              {comments.length > 0 && <span className="ml-2 px-1.5 py-0.5 bg-slate-100 rounded text-[10px]">{comments.length}</span>}
              {activeTab === 'comments' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600 rounded-full"></div>}
            </button>
            <button 
              onClick={() => setActiveTab('activity')}
              className={`pb-3 text-xs font-bold uppercase tracking-wider transition-colors relative ${activeTab === 'activity' ? 'text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
            >
              Activity Log
              {activeTab === 'activity' && <div className="absolute bottom-0 left-0 w-full h-0.5 bg-indigo-600 rounded-full"></div>}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {activeTab === 'comments' ? (
            <div className="space-y-6">
              {comments.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <MessageCircle size={40} className="mb-3 opacity-30" />
                  <p className="text-sm font-semibold">No comments yet</p>
                  <p className="text-xs mt-1">Be the first to leave a comment</p>
                </div>
              )}
              {comments.map((c, i) => (
                <div key={c._id || i} className="group/comment flex gap-3">
                  <div className="flex-shrink-0 mt-0.5">
                    {c.user?.avatar ? (
                      <img src={c.user.avatar} className="w-8 h-8 rounded-full border border-slate-100" alt="" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-[10px] font-bold text-indigo-700 border border-indigo-200">
                        {c.user?.name ? c.user.name[0] : '?'}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-bold text-slate-900">{c.user?.name || 'Unknown'}</span>
                      <span className="text-[10px] text-slate-400 font-medium">{formatTime(c.timestamp)}</span>
                      <button 
                        onClick={() => handleDeleteComment(c._id)}
                        className="ml-auto opacity-0 group-hover/comment:opacity-100 transition-opacity text-slate-300 hover:text-red-500 p-0.5"
                        title="Delete comment"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <div className="bg-slate-50 rounded-2xl rounded-tl-none px-4 py-3 border border-slate-100">
                      <p className="text-sm text-slate-600 leading-relaxed">{c.message}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-6 relative">
              <div className="absolute left-4 top-2 bottom-2 w-px bg-slate-100"></div>
              {isLoadingActivity ? (
                <div className="flex justify-center py-12">
                   <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                </div>
              ) : activities.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <Clock size={40} className="mb-3 opacity-30" />
                  <p className="text-sm font-semibold">No activity recorded</p>
                </div>
              ) : (
                activities.map((a, i) => (
                  <div key={a._id || i} className="relative flex gap-4 pl-0.5">
                    <div className="flex-shrink-0 z-10">
                      {a.user?.avatar ? (
                        <img src={a.user.avatar} className="w-8 h-8 rounded-full border-2 border-white ring-1 ring-slate-100" alt="" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 border-2 border-white ring-1 ring-slate-100">
                          {a.user?.name ? a.user.name[0] : '?'}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 pt-0.5">
                       <p className="text-sm text-slate-600 leading-snug">
                         <span className="font-bold text-slate-900">{a.user?.name || 'Someone'}</span>{' '}
                         {renderMessage(a.message)}
                       </p>
                       <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider">{formatTime(a.createdAt)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Input (only for comments) */}
        {activeTab === 'comments' && (
          <div className="px-6 py-4 border-t border-slate-100 flex-shrink-0 bg-slate-50/30">
            <div className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddComment(); } }}
                placeholder="Write a comment..."
                className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow bg-white"
              />
              <button 
                onClick={handleAddComment}
                disabled={isSending || !newComment.trim()}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors disabled:opacity-40 flex-shrink-0 shadow-sm shadow-indigo-100"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}</style>
    </div>
  );
};

export default Tasks;
