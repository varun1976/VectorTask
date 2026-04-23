import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import GlobalActivityPanel from './GlobalActivityPanel';
import { socket } from '../socket';
import axios from 'axios';

const Layout = ({ children }) => {
  const [isActivityOpen, setIsActivityOpen] = useState(false);

  useEffect(() => {
    // Join project rooms globally
    const joinRooms = async () => {
      try {
        const { data } = await axios.get('http://localhost:5000/api/projects');
        const projects = data.projects || data;
        if (Array.isArray(projects)) {
          projects.forEach(p => {
            socket.emit('joinProject', p._id);
          });
          console.log(`[Socket] Joined ${projects.length} project rooms`);
        }
      } catch (error) {
        console.error('[Layout] Error joining project rooms:', error);
      }
    };

    joinRooms();
    
    // We don't need a global activityAdded listener here 
    // because individual panels (GlobalActivityPanel, Dashboard) 
    // already have their own listeners.
  }, []);

  return (
    <div className="flex h-screen bg-[#F7F9FC] font-sans relative overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <TopHeader onOpenActivity={() => setIsActivityOpen(true)} />
        <main className="flex-1 overflow-x-hidden overflow-y-auto px-4 md:px-8 py-8">
          <div className="max-w-[1600px] mx-auto w-full">
            {children}
          </div>
        </main>
      </div>

      <GlobalActivityPanel 
        isOpen={isActivityOpen} 
        onClose={() => setIsActivityOpen(false)} 
      />
    </div>
  );
};

export default Layout;
