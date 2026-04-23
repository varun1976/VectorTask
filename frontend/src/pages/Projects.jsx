import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import { MoreHorizontal, Plus, X, Users, UserPlus, Search, Trash2 } from 'lucide-react';
import axios from 'axios';
import { socket } from '../socket';
import { useAuth } from '../context/AuthContext';
import { PROJECT_STYLE_MAP } from '../utils/constants';

const Projects = () => {
  const [projects, setProjects] = useState([]);
  const [completionRate, setCompletionRate] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ title: '', sub: '', badge: 'ACTIVE', date: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const { user } = useAuth();
  const isGlobalAdmin = user?.role === 'Admin';

  const fetchProjects = async () => {
    try {
      const { data } = await axios.get('http://localhost:5000/api/projects');
      setProjects(data.projects || data);
      setCompletionRate(data.completionRate || 0);
    } catch (error) {
      console.error('Error fetching projects:', error);
    }
  };

  useEffect(() => {
    fetchProjects();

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
      socket.off('projectCreated');
      socket.off('projectUpdated');
      socket.off('projectDeleted');
    };
  }, []);

  const handleCreate = async () => {
    if (!formData.title.trim()) return;
    setIsSubmitting(true);
    try {
      const { data } = await axios.post('http://localhost:5000/api/projects', {
        name: formData.title,
        title: formData.title,
        sub: formData.sub,
        badge: formData.badge,
        date: formData.date
      });
      // Re-fetch to get fresh computed progress for all projects
      await fetchProjects();
      setShowModal(false);
      setFormData({ title: '', sub: '', badge: 'ACTIVE', date: '' });
    } catch (error) {
      console.error('Error creating project:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`http://localhost:5000/api/projects/${id}`);
      // Re-fetch to get fresh completionRate
      await fetchProjects();
    } catch (error) {
      console.error('Error deleting project:', error);
    }
  };

  return (
    <Layout>
      <div className="mb-8 flex flex-col md:flex-row md:justify-between md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Projects</h1>
          <p className="text-slate-500 text-sm max-w-lg leading-relaxed">Manage your architectural workspace, track team progress, and monitor project lifecycles in high-fidelity.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-[#F8F9FB] rounded-3xl p-6 border border-slate-100 flex flex-col justify-center">
          <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-2">TOTAL ACTIVE</p>
          <div className="flex justify-between items-center w-full">
            <span className="text-[40px] leading-none font-extrabold text-slate-900">{projects.length}</span>
            <span className="text-sm font-bold text-indigo-600">{projects.filter(p => p.status === 'Active').length} active</span>
          </div>
        </div>
        <div className="bg-[#F8F9FB] rounded-3xl p-6 border border-slate-100 flex flex-col justify-center">
          <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-2">COMPLETION RATE</p>
          <div className="flex justify-between items-center w-full gap-6">
            <span className="text-[40px] leading-none font-extrabold text-slate-900">{completionRate}%</span>
            <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden shrink-0 mt-2">
               <div className="h-full bg-indigo-600 rounded-full shadow-inner" style={{ width: `${completionRate}%` }}></div>
            </div>
          </div>
        </div>
        <div className="bg-[#F8F9FB] rounded-3xl p-6 border border-slate-100 flex flex-col justify-center">
          <p className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-2">UPCOMING DEADLINES</p>
          <div className="flex justify-between items-center w-full text-slate-900">
            <span className="text-[40px] leading-none font-extrabold">{String(projects.filter(p => p.status !== 'Completed').length).padStart(2, '0')}</span>
            <span className="text-sm font-bold text-red-700 italic">Requires Attention</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[24px] border border-slate-100 shadow-sm mb-8 relative">
        <div className="overflow-x-auto rounded-[24px]">
          <table className="w-full text-left min-w-[950px] border-collapse">
            <thead>
              <tr className="border-b border-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-white">
                <th className="pl-8 py-5 font-bold whitespace-nowrap w-[28%]">PROJECT NAME</th>
                <th className="px-4 py-5 font-bold whitespace-nowrap w-[15%]">STATUS</th>
                <th className="px-4 py-5 font-bold whitespace-nowrap w-[12%]">TEAM</th>
                <th className="px-4 py-5 font-bold whitespace-nowrap w-[20%]">PROGRESS</th>
                <th className="px-4 py-5 font-bold whitespace-nowrap w-[15%]">DEADLINE</th>
                <th className="pr-8 py-5 font-bold text-center whitespace-nowrap w-[10%]">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {projects.map((proj) => (
                <ProjectRow 
                  key={proj._id}
                  id={proj._id}
                  icon={proj.icon}
                  title={proj.title} 
                  sub={proj.sub}
                  badge={proj.badge}
                  badgeColor={proj.badgeColor}
                  progress={proj.progress}
                  progressColor={proj.progressColor}
                  date={proj.date}
                  userRole={proj.userRole}
                  members={proj.members}
                  onDelete={handleDelete}
                  onManageTeam={(p) => { setSelectedProject(p); setShowTeamModal(true); }}
                />
              ))}
            </tbody>
          </table>
        </div>

        {showTeamModal && selectedProject && (
          <ManageTeamModal 
            project={selectedProject} 
            onClose={() => { setShowTeamModal(false); setSelectedProject(null); fetchProjects(); }} 
          />
        )}

        <div className="px-8 py-5 border-t border-slate-50 flex items-center justify-between text-[13px] font-medium text-slate-500 bg-white rounded-b-[24px]">
          Showing {projects.length} of {projects.length} projects
          <div className="flex items-center gap-2 pr-[60px]">
             <button className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors">&lt;</button>
             <button className="w-8 h-8 flex items-center justify-center rounded-lg font-bold text-slate-700 bg-white shadow-sm border border-slate-200 transition-colors">1</button>
             <button className="w-8 h-8 flex items-center justify-center rounded-lg font-bold hover:bg-slate-100 transition-colors">&gt;</button>
          </div>
        </div>
        
        {/* Floating Add Button connected to table corner - Only for Admins */}
        {isGlobalAdmin && (
          <button 
            onClick={() => setShowModal(true)}
            className="absolute -right-5 bottom-3 w-14 h-14 bg-indigo-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-600/30 hover:bg-indigo-700 hover:shadow-xl hover:-translate-y-1 transition-all z-10"
          >
            <Plus size={26} strokeWidth={2.5} />
          </button>
        )}
      </div>

      {/* Create Project Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <div className="bg-white rounded-3xl p-8 w-full max-w-lg shadow-2xl border border-slate-100" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-extrabold text-slate-900">New Project</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-700 transition-colors"><X size={20} /></button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Project Name *</label>
                <input 
                  type="text" value={formData.title} 
                  onChange={e => setFormData({...formData, title: e.target.value})}
                  placeholder="e.g. Website Redesign"
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow" 
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Description</label>
                <input 
                  type="text" value={formData.sub} 
                  onChange={e => setFormData({...formData, sub: e.target.value})}
                  placeholder="e.g. Complete frontend overhaul"
                  className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow" 
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Deadline</label>
                  <input 
                    type="date" value={formData.date} 
                    onChange={e => setFormData({...formData, date: e.target.value})}
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow" 
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Status</label>
                  <select 
                    value={formData.badge} 
                    onChange={e => setFormData({...formData, badge: e.target.value})}
                    className="w-full border border-slate-200 rounded-xl p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="IN REVIEW">In Review</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="ON HOLD">On Hold</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-8">
              <button onClick={() => setShowModal(false)} className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-50 transition-colors">Cancel</button>
              <button 
                onClick={handleCreate} 
                disabled={isSubmitting || !formData.title.trim()}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    Creating...
                  </span>
                ) : 'Create Project'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

const ProjectRow = ({ id, icon, title, sub, badge, progress, date, userRole, members, onDelete, onManageTeam }) => {
  const [showMenu, setShowMenu] = useState(false);
  const { user } = useAuth();
  const isGlobalAdmin = user?.role === 'Admin';
  const isAdmin = userRole === 'Admin';

  const projectData = { _id: id, title, members };
  const styles = PROJECT_STYLE_MAP[badge] || PROJECT_STYLE_MAP['ACTIVE'];

  return (
    <tr className="hover:bg-slate-50/50 transition-colors group">
      <td className="pl-8 py-6 align-middle">
        <div className="flex items-center gap-4">
           <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-lg shadow-sm border border-black/5 ${icon || 'bg-indigo-50 text-indigo-600'}`}>
             {title ? title[0] : 'P'}
           </div>
           <div className="flex flex-col min-w-0">
             <span className="font-bold text-slate-900 text-[15px] truncate max-w-[200px] leading-tight mb-0.5">{title}</span>
             <span className="text-[12px] font-medium text-slate-500 truncate max-w-[200px] uppercase tracking-wide">{sub}</span>
           </div>
        </div>
      </td>
      <td className="px-4 py-6 align-middle">
        <span className={`inline-flex items-center justify-center px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest rounded-full ${styles.badge} whitespace-nowrap`}>{badge}</span>
      </td>
      <td className="px-4 py-6 align-middle">
        <div className="flex -space-x-2.5 w-max">
          {(members || []).slice(0, 3).map((m, i) => (
            <div key={i} className="w-9 h-9 rounded-full border-[2px] border-white overflow-hidden shadow-sm">
               {m.user?.avatar ? (
                 <img src={m.user.avatar} alt="M" className="w-full h-full object-cover" />
               ) : (
                 <div className="w-full h-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 uppercase">
                    {m.user?.name ? m.user.name[0] : '?'}
                 </div>
               )}
            </div>
          ))}
          {(members || []).length > 3 && (
            <div className="w-9 h-9 rounded-full border-[2px] border-white bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-500 shadow-sm">
              +{(members || []).length - 3}
            </div>
          )}
          {(members || []).length === 0 && (
             <div className="w-9 h-9 rounded-full border-[2px] border-white bg-slate-50 flex items-center justify-center text-slate-300">
                <Users size={14} />
             </div>
          )}
        </div>
      </td>
      <td className="px-4 py-6 pr-10 align-middle">
        <div className="flex justify-between text-[11px] font-bold mb-1.5 text-slate-700">
          <span>{progress || 0}%</span>
        </div>
        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div className={`h-full rounded-full ${styles.progress}`} style={{ width: `${progress || 0}%` }}></div>
        </div>
      </td>
      <td className="px-4 py-6 align-middle">
        <div className="flex justify-between items-center w-full">
           <div className="flex flex-col gap-0.5">
              <div className="text-[14px] font-bold text-slate-900 whitespace-nowrap">{date || '—'}</div>
              <div className={`text-[11px] font-medium tracking-wide ${(() => {
                if (!date) return 'text-slate-400';
                const d = new Date(date);
                const now = new Date();
                now.setHours(0,0,0,0);
                const diff = d - now;
                return diff < 0 ? 'text-red-500 font-bold' : styles.dateSub;
              })()} whitespace-nowrap`}>
                {(() => {
                  if (!date) return '';
                  const d = new Date(date);
                  const now = new Date();
                  now.setHours(0,0,0,0);
                  const diffTime = d - now;
                  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                  
                  if (diffDays < 0) return `${Math.abs(diffDays)} days overdue`;
                  if (diffDays === 0) return 'Due today';
                  if (diffDays === 1) return '1 day left';
                  return `${diffDays} days left`;
                })()}
              </div>
           </div>
        </div>
      </td>
      <td className="pr-8 py-6 text-center align-middle relative">
        {isAdmin ? (
          <>
            <button 
              onClick={() => setShowMenu(!showMenu)}
              className="text-slate-400 hover:text-slate-800 transition-colors p-2 rounded-lg hover:bg-slate-100 inline-flex items-center justify-center"
            >
               <MoreHorizontal size={20} />
            </button>
            {showMenu && (
              <div className="absolute right-8 top-14 bg-white border border-slate-200 rounded-xl shadow-lg py-2 z-50 w-40 overflow-hidden">
                <button 
                  onClick={() => { onManageTeam(projectData); setShowMenu(false); }}
                  className="w-full text-left px-4 py-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2"
                >
                  <Users size={14} className="text-slate-400" /> Manage Team
                </button>
                <div className="h-px bg-slate-100 mx-2"></div>
                {isGlobalAdmin && (
                  <button 
                    onClick={() => { onDelete(id); setShowMenu(false); }}
                    className="w-full text-left px-4 py-2.5 text-[13px] font-bold text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
                  >
                    <Trash2 size={14} className="text-red-400" /> Delete Project
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <span className="text-xs font-medium text-slate-400 italic">Member</span>
        )}
      </td>
    </tr>
  );
};

// Manage Team Modal
const ManageTeamModal = ({ project, onClose }) => {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [members, setMembers] = useState(project.members || []);

  useEffect(() => {
    const fetchAllUsers = async () => {
      try {
        const { data } = await axios.get('http://localhost:5000/api/users');
        setUsers(data);
      } catch (e) {
        console.error('Error fetching users:', e);
      } finally {
        setIsLoading(false);
      }
    };
    fetchAllUsers();
  }, []);

  const handleAddMember = async (userId) => {
    try {
      const { data } = await axios.put(`http://localhost:5000/api/projects/${project._id}/members`, { userId });
      setMembers(data.members);
    } catch (e) {
      alert(e.response?.data?.message || 'Error adding member');
    }
  };

  const handleRemoveMember = async (userId) => {
    try {
      const { data } = await axios.delete(`http://localhost:5000/api/projects/${project._id}/members/${userId}`);
      setMembers(data.members);
    } catch (e) {
      alert(e.response?.data?.message || 'Error removing member');
    }
  };

  const filteredUsers = users.filter(u => 
    (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())) &&
    !members.some(m => m.user?._id === u._id || m.user === u._id)
  );

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center z-[100] p-4">
      <div className="bg-white rounded-[32px] w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="px-8 pt-8 pb-6 border-b border-slate-50 flex justify-between items-center bg-white">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900 leading-tight">Manage Team</h2>
            <p className="text-sm font-medium text-slate-500 mt-1">{project.title}</p>
          </div>
          <button onClick={onClose} className="p-2.5 rounded-2xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all">
            <X size={20} />
          </button>
        </div>

        <div className="p-8 space-y-8">
          {/* Active Members */}
          <div>
            <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-4">EXISTING MEMBERS ({(members || []).length})</h3>
            <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
              {(members || []).map((m, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50/50 border border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center overflow-hidden">
                      {m.user?.avatar ? (
                        <img src={m.user.avatar} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-bold text-indigo-700 uppercase">{m.user?.name?.[0] || '?'}</span>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 leading-tight">{m.user?.name}</p>
                      <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">{m.role}</p>
                    </div>
                  </div>
                  {m.role !== 'Admin' && (
                    <button onClick={() => handleRemoveMember(m.user?._id || m.user)} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Add New Members */}
          <div>
             <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-4">ADD TEAM MEMBERS</h3>
             <div className="relative mb-4">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search by name or email..." 
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl p-3.5 pl-12 text-sm font-medium focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
             </div>
             <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                {isLoading ? (
                  <p className="text-center text-sm text-slate-400 py-4 font-medium animate-pulse">Loading directory...</p>
                ) : filteredUsers.length > 0 ? (
                  filteredUsers.map(u => (
                    <div key={u._id} className="flex items-center justify-between p-3 rounded-2xl hover:bg-slate-50 transition-colors group">
                       <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden">
                             {u.avatar ? <img src={u.avatar} className="w-full h-full object-cover" /> : <span className="text-xs font-bold text-slate-500">{u.name[0]}</span>}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900 leading-tight">{u.name}</p>
                            <p className="text-[11px] text-slate-500 font-medium">{u.email}</p>
                          </div>
                       </div>
                       <button onClick={() => handleAddMember(u._id)} className="p-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-600 hover:text-white transition-all">
                          <UserPlus size={16} />
                       </button>
                    </div>
                  ))
                ) : (
                  <p className="text-center text-sm text-slate-400 py-4">{search ? 'No users found matching search' : 'Start typing to find users'}</p>
                )}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Projects;
