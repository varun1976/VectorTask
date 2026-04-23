import React, { useState, useEffect } from 'react';
import Layout from '../components/Layout';
import axios from 'axios';
import { Camera, Edit2, User, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Settings = () => {
  const { user, setUser } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [avatar, setAvatar] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [unsavedChanges, setUnsavedChanges] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [profileStats, setProfileStats] = useState({ activeProjects: 0, completedTasks: 0 });
  const [allUsers, setAllUsers] = useState([]);

  useEffect(() => {
    if (user) {
      const nameParts = user.name ? user.name.split(' ') : ['', ''];
      setFirstName(nameParts[0]);
      setLastName(nameParts.slice(1).join(' '));
      setEmail(user.email || '');
      setAvatar(user.avatar || '');
    }
  }, [user]);

  // Fetch real stats for profile card
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const [projRes, taskRes] = await Promise.all([
          axios.get('http://localhost:5000/api/projects'),
          axios.get('http://localhost:5000/api/tasks?limit=1000')
        ]);
        const projects = projRes.data.projects || projRes.data;
        const tasks = taskRes.data.tasks || taskRes.data;
        setProfileStats({
          activeProjects: projects.filter(p => p.status === 'Active').length,
          completedTasks: tasks.filter(t => t.column === 'Done').length,
        });

        // Also fetch all users for the team list
        const { data: usersData } = await axios.get('http://localhost:5000/api/users');
        setAllUsers(usersData);
      } catch (e) {
        console.error('Error fetching profile stats:', e);
      }
    };
    fetchStats();
  }, []);

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Are you sure you want to remove this member? They will lose all access to the system.')) return;
    try {
      await axios.delete(`http://localhost:5000/api/users/${id}`);
      setAllUsers(prev => prev.filter(u => u._id !== id));
      setSuccessMsg('User removed successfully');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to remove user');
    }
  };

  const handleFieldChange = (setter) => (e) => {
    setter(e.target.value);
    setUnsavedChanges(true);
  };

  const handleAvatarUpload = (e) => {
    setErrorMsg('');
    setSuccessMsg('');
    const file = e.target.files[0];
    if (file) {
      if (!file.type.match('image/(jpeg|jpg|png)')) {
        setErrorMsg('File must be an image (jpg, jpeg, png).');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        setErrorMsg('File size must be strictly under 2MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatar(reader.result);
        setUnsavedChanges(true);
      };
      reader.readAsDataURL(file);
    }
  };

  const saveChanges = async () => {
    if (!unsavedChanges) return;
    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const fullName = `${firstName} ${lastName}`.trim();
      const { data } = await axios.put('http://localhost:5000/api/users/profile', {
        name: fullName,
        email,
        avatar
      });
      // Update global state immediately with profile response
      setUser(data);
      // Also re-fetch from /me to get the complete user object
      try {
        const { data: freshUser } = await axios.get('http://localhost:5000/api/auth/me');
        setUser(freshUser);
      } catch (_) { /* profile already updated via setUser(data) above */ }
      setUnsavedChanges(false);
      setSuccessMsg('Profile updated successfully!');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save changes.';
      setErrorMsg(msg);
      console.error('Failed saving profile', err);
    } finally {
      setIsSaving(false);
    }
  };

  const discardChanges = () => {
    if (user) {
      const nameParts = user.name ? user.name.split(' ') : ['', ''];
      setFirstName(nameParts[0]);
      setLastName(nameParts.slice(1).join(' '));
      setEmail(user.email || '');
      setAvatar(user.avatar || '');
    }
    setUnsavedChanges(false);
  };

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-[32px] font-extrabold text-slate-900 mb-2">Settings</h1>
        <p className="text-slate-600 font-medium">Manage your workspace preferences and team access.</p>
      </div>

      <div className="flex gap-8 mb-10 border-b border-gray-200 w-full overflow-x-auto pb-[1px]">
        <button className="text-sm font-bold text-indigo-700 border-b-2 border-indigo-600 pb-3 px-1 whitespace-nowrap">Profile</button>
      </div>

      <div className="flex flex-col lg:flex-row gap-12">
        {/* Left Column */}
        <div className="flex-1 space-y-16">

          {/* Public Profile Section */}
          <section>
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900 mb-1">Public Profile</h2>
              <p className="text-sm text-slate-500">This information will be visible to other members of the workspace.</p>
            </div>

            <div className="flex flex-col md:flex-row gap-6 mb-6">
              <div className="flex-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">First Name</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={handleFieldChange(setFirstName)}
                  className="w-full border border-slate-200 rounded-lg p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                />
              </div>
              <div className="flex-1">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Last Name</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={handleFieldChange(setLastName)}
                  className="w-full border border-slate-200 rounded-lg p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={handleFieldChange(setEmail)}
                className="w-full border border-slate-200 rounded-lg p-3 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-shadow"
              />
            </div>
          </section>

          {/* Team Members Section */}
          <section>
            <div className="flex justify-between items-end mb-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900 mb-1">Team Members</h2>
                <p className="text-sm text-slate-500">Manage who has access to this workspace and their roles.</p>
              </div>
              {/* <button className="bg-indigo-50 text-indigo-700 font-bold text-xs px-4 py-2 rounded-lg hover:bg-indigo-100 transition-colors">
                Invite Member
              </button> */}
            </div>

            <div className="bg-[#F8F9FB] rounded-2xl p-2 border border-slate-100 flex flex-col gap-1">
              <div className="grid grid-cols-12 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <div className="col-span-8">MEMBER</div>
                <div className="col-span-4">ROLE</div>
              </div>

              {allUsers.map((m, i) => (
                <div key={i} className="grid grid-cols-12 px-4 py-3 items-center hover:bg-white rounded-xl transition-colors">
                  <div className="col-span-8 flex items-center gap-4">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold bg-indigo-100 text-indigo-700 overflow-hidden">
                      {m.avatar ? <img src={m.avatar} className="w-full h-full object-cover" /> : m.name[0]}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-slate-900">{m.name}</p>
                      <p className="text-xs text-slate-500">{m.email}</p>
                    </div>
                  </div>
                  <div className="col-span-4 flex items-center justify-between">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md ${m.role === 'Admin' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-700'}`}>
                      {m.role}
                    </span>
                    {user?.role === 'Admin' && m._id !== user._id && (
                      <button
                        onClick={() => handleDeleteUser(m._id)}
                        className="text-red-400 hover:text-red-600 p-1 rounded-lg hover:bg-red-50 transition-colors ml-2"
                        title="Remove Member"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {allUsers.length === 0 && (
                <p className="text-center py-8 text-sm text-slate-400">No other team members found.</p>
              )}
            </div>
          </section>
        </div>

        {/* Right Column - Status Card */}
        <div className="w-full lg:w-[320px] flex-shrink-0">
          <div className="bg-white rounded-[24px] shadow-sm border border-slate-100 mb-6 p-8 flex flex-col items-center text-center">

            <div className="relative mb-6">
              <div className="w-24 h-24 rounded-full border-4 border-indigo-50/50 overflow-hidden bg-slate-100 shadow-sm relative group">
                {avatar ? (
                  <img src={avatar} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full object-cover flex items-center justify-center bg-indigo-600 text-white font-extrabold text-3xl">
                    {firstName ? firstName[0] + (lastName ? lastName[0] : '') : 'A'}
                  </div>
                )}
                <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 cursor-pointer flex items-center justify-center transition-opacity text-white">
                  <Camera size={20} />
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </label>
              </div>
              <label className="absolute bottom-0 right-0 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-[0_2px_10px_rgba(0,0,0,0.1)] text-indigo-600 cursor-pointer hover:bg-indigo-50 transition-colors">
                <Edit2 size={14} />
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
              </label>
            </div>

            <h3 className="text-2xl font-bold text-slate-900 mb-1">{firstName} {lastName}</h3>
            <p className="text-sm font-medium text-slate-500 mb-8">{user?.role === 'Admin' ? 'Lead Engineer' : 'Team Member'}</p>

            <div className="flex w-full justify-center divide-x divide-slate-100 mb-8 border-b border-t py-6 border-slate-50">
              <div className="px-6 flex flex-col items-center">
                <span className="text-2xl font-extrabold text-slate-900 mb-1">{profileStats.activeProjects}</span>
                <span className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Active<br />Projects</span>
              </div>
              <div className="px-6 flex flex-col items-center">
                <span className="text-2xl font-extrabold text-slate-900 mb-1">{profileStats.completedTasks}</span>
                <span className="text-[9px] uppercase font-bold tracking-wider text-slate-500">Tasks<br />Completed</span>
              </div>
            </div>

            <div className="w-full bg-[#f8f9fb] rounded-2xl p-5 border border-slate-100 pt-7 relative overflow-hidden">
              {errorMsg && (
                <div className="bg-red-50 text-red-600 text-xs font-bold px-3 py-2 rounded-lg mb-3 border border-red-100">
                  {errorMsg}
                </div>
              )}
              {successMsg && (
                <div className="bg-green-50 text-green-600 text-xs font-bold px-3 py-2 rounded-lg mb-3 border border-green-100">
                  {successMsg}
                </div>
              )}

              {unsavedChanges ? (
                <>
                  <p className="text-xs text-slate-600 font-medium leading-relaxed mb-5 relative z-10 px-2">
                    You have <span className="font-bold text-slate-900">unsaved changes</span> in your Profile sections.
                  </p>
                  <button
                    onClick={saveChanges}
                    disabled={isSaving}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm py-3 px-4 rounded-xl shadow-sm mb-3 transition-colors disabled:opacity-50 relative z-10 flex items-center justify-center"
                  >
                    {isSaving ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        Saving...
                      </span>
                    ) : "Save All Changes"}
                  </button>
                  <button onClick={discardChanges} disabled={isSaving} className="w-full text-sm font-bold text-slate-600 hover:text-slate-900 py-2 relative z-10 disabled:opacity-50">
                    Discard
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center opacity-50 py-2">
                  <p className="text-sm font-medium text-slate-500">No unsaved changes</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Settings;
