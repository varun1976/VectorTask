import React, { useState, useEffect, useRef } from 'react';
import NotificationCenter from './NotificationCenter';
import { Search, HelpCircle, History, Folder, CheckSquare } from 'lucide-react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const TopHeader = ({ onOpenActivity }) => {
  const [showTips, setShowTips] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({ tasks: [], projects: [] });
  const [showResults, setShowResults] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const searchRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (searchQuery.trim().length >= 2) {
        setIsSearching(true);
        try {
          const { data } = await axios.get(`http://localhost:5000/api/search?q=${searchQuery}`, {
            withCredentials: true
          });
          setSearchResults(data);
          setShowResults(true);
        } catch (error) {
          console.error('Search error:', error);
        } finally {
          setIsSearching(false);
        }
      } else {
        setSearchResults({ tasks: [], projects: [] });
        setShowResults(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery]);

  const handleResultClick = (type, id) => {
    setShowResults(false);
    setSearchQuery('');
    if (type === 'project') {
      navigate('/projects'); // You might want to navigate to a specific project view if available
    } else {
      navigate('/tasks'); // Or a specific task detail if available
    }
  };

  return (
    <header className="h-16 border-b border-slate-200 bg-white/80 backdrop-blur-md sticky top-0 z-40 px-8 flex items-center justify-between">
      <div className="relative" ref={searchRef}>
        <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 w-72 md:w-96 group focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
          <Search size={18} className="text-slate-400 group-focus-within:text-indigo-500" />
          <input 
            type="text" 
            placeholder="Search tasks, projects..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => searchQuery.trim().length >= 2 && setShowResults(true)}
            className="bg-transparent border-none outline-none ml-2 text-sm w-full text-slate-700 placeholder:text-slate-400 font-medium"
          />
          {isSearching && (
            <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin ml-2"></div>
          )}
        </div>

        {/* Search Results Dropdown */}
        {showResults && (
          <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-200 shadow-2xl rounded-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="max-h-[400px] overflow-y-auto">
              {searchResults.projects.length > 0 && (
                <div className="p-2">
                  <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 py-2">Projects</h3>
                  {searchResults.projects.map(p => (
                    <button 
                      key={p._id}
                      onClick={() => handleResultClick('project', p._id)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 rounded-xl transition-colors text-left group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                        <Folder size={16} />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{p.title}</div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[200px]">{p.description || 'No description'}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.tasks.length > 0 && (
                <div className="p-2 border-t border-slate-50">
                  <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 py-2">Tasks</h3>
                  {searchResults.tasks.map(t => (
                    <button 
                      key={t._id}
                      onClick={() => handleResultClick('task', t._id)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-slate-50 rounded-xl transition-colors text-left group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                        <CheckSquare size={16} />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">{t.title}</div>
                        <div className="flex items-center gap-2">
                           <span className="text-[10px] font-bold text-indigo-500 uppercase">{t.project?.title}</span>
                           <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                           <span className="text-[10px] text-slate-500">{t.column}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.tasks.length === 0 && searchResults.projects.length === 0 && (
                <div className="p-8 text-center text-slate-400">
                  <p className="text-sm font-medium">No results found for "{searchQuery}"</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 md:gap-4">
        <div className="relative">
          <button 
            onClick={() => setShowTips(!showTips)}
            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
            title="Workspace Tips"
          >
            <HelpCircle size={20} />
          </button>
          
          {showTips && (
            <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-slate-100 shadow-xl rounded-2xl p-4 z-[110] animate-in fade-in zoom-in duration-200">
              <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-widest mb-3 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600"></span>
                Quick Tips
              </h4>
              <ul className="space-y-2.5">
                <li className="flex gap-2 text-[11px] text-slate-600 leading-normal">
                  <span className="text-indigo-600 font-bold">•</span>
                  Drag and drop tasks in Kanban to update status
                </li>
                <li className="flex gap-2 text-[11px] text-slate-600 leading-normal">
                  <span className="text-indigo-600 font-bold">•</span>
                  Hover over project cards to view description
                </li>
                <li className="flex gap-2 text-[11px] text-slate-600 leading-normal">
                  <span className="text-indigo-600 font-bold">•</span>
                  Click tasks to see full details and history
                </li>
              </ul>
            </div>
          )}
        </div>

        <button 
          onClick={onOpenActivity}
          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all relative group"
          title="Global Activity Log"
        >
          <History size={20} />
          <span className="absolute top-1 right-1 w-2 h-2 bg-indigo-500 rounded-full border-2 border-white shadow-sm opacity-0 group-hover:opacity-100 transition-opacity"></span>
        </button>
        <div className="w-px h-6 bg-slate-200 mx-0.5 md:mx-1" />
        <NotificationCenter onOpenActivity={onOpenActivity} />
      </div>
    </header>
  );
};

export default TopHeader;
