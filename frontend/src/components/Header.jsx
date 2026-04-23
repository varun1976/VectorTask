import React from 'react';
import { Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const Header = ({ title = "Architect" }) => {
  const { user } = useAuth();

  return (
    <header className="h-20 px-8 flex items-center justify-between border-b border-slate-100 bg-[#F7F9FC] sticky top-0 z-10 w-full">
      <div className="flex items-center gap-8">
        <h2 className="text-xl font-bold text-slate-900 min-w-fit">{title}</h2>
      </div>

      <div className="flex items-center gap-5">
        <button className="relative text-slate-400 hover:text-slate-600 transition-colors">
          <Bell className="w-5 h-5" />
          <span className="absolute 0 top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
        </button>
        <div className="flex items-center gap-3">
          {user?.avatar ? (
            <img 
              src={user.avatar} 
              alt="User" 
              className="w-9 h-9 rounded-full ring-2 ring-white cursor-pointer object-cover"
            />
          ) : (
            <div className="w-9 h-9 rounded-full ring-2 ring-white bg-indigo-600 flex items-center justify-center text-white font-bold text-sm cursor-pointer">
              {user?.name ? user.name[0] : 'U'}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
