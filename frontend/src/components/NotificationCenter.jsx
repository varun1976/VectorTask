import React, { useState, useEffect, useRef } from 'react';
import { Bell, Check, X, Info, MessageSquare, UserPlus, AlertTriangle } from 'lucide-react';
import axios from 'axios';
import { socket } from '../socket';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

const NotificationCenter = ({ onOpenActivity }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [showPanel, setShowPanel] = useState(false);
  const panelRef = useRef(null);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const { data } = await axios.get('http://localhost:5000/api/notifications');
        setNotifications(data);
      } catch (error) {
        console.error('Error fetching notifications:', error);
      }
    };

    if (user) {
      fetchNotifications();
      socket.emit('joinUser', user._id);
    }

    const handleNewNotification = (notification) => {
      setNotifications(prev => [notification, ...prev]);
      
      // Show toast notification
      toast.custom((t) => (
        <div
          className={`${
            t.visible ? 'animate-enter' : 'animate-leave'
          } max-w-md w-full bg-white shadow-lg rounded-2xl pointer-events-auto flex ring-1 ring-black ring-opacity-5`}
        >
          <div className="flex-1 w-0 p-4">
            <div className="flex items-start">
              <div className="flex-shrink-0 pt-0.5">
                <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center">
                  {getTypeIcon(notification.type)}
                </div>
              </div>
              <div className="ml-3 flex-1">
                <p className="text-sm font-bold text-slate-900">
                  New Notification
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {notification.message}
                </p>
              </div>
            </div>
          </div>
          <div className="flex border-l border-slate-200">
            <button
              onClick={() => {
                toast.dismiss(t.id);
                handleNotificationClick(notification);
              }}
              className="w-full border border-transparent rounded-none rounded-r-2xl p-4 flex items-center justify-center text-sm font-bold text-indigo-600 hover:text-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              View
            </button>
          </div>
        </div>
      ), { duration: 5000 });
    };

    socket.on('notification', handleNewNotification);

    return () => {
      socket.off('notification', handleNewNotification);
    };
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setShowPanel(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id) => {
    try {
      await axios.put(`http://localhost:5000/api/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await axios.put('http://localhost:5000/api/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const handleNotificationClick = (n) => {
    if (!n.isRead) markAsRead(n._id);
    setShowPanel(false);
    
    // Open global activity panel as requested
    if (onOpenActivity) onOpenActivity();

    if (n.onModel === 'Task') {
      navigate('/tasks');
    } else if (n.onModel === 'Project') {
      navigate('/projects');
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'TASK_ASSIGN': return <UserPlus size={14} className="text-blue-500" />;
      case 'COMMENT': return <MessageSquare size={14} className="text-indigo-500" />;
      case 'PROJECT_MEMBER_ADDED': return <UserPlus size={14} className="text-emerald-500" />;
      case 'DEADLINE_ALERT': return <AlertTriangle size={14} className="text-red-500" />;
      default: return <Info size={14} className="text-slate-500" />;
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button 
        onClick={() => setShowPanel(!showPanel)}
        className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white shadow-sm animate-pulse"></span>
        )}
      </button>

      {showPanel && (
        <div className="absolute right-0 top-12 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in slide-in-from-top-2 duration-200">
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
            <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
            {unreadCount > 0 && (
              <button 
                onClick={markAllAsRead}
                className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 uppercase tracking-wider"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <Bell size={32} className="mx-auto mb-2 opacity-20" />
                <p className="text-sm font-medium">No notifications yet</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {notifications.map((n) => (
                  <div 
                    key={n._id} 
                    className={`p-4 flex gap-3 transition-colors cursor-pointer ${!n.isRead ? 'bg-indigo-50/30' : 'hover:bg-slate-50'}`}
                    onClick={() => handleNotificationClick(n)}
                  >
                    <div className="flex-shrink-0 mt-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${!n.isRead ? 'bg-white shadow-sm' : 'bg-slate-100'}`}>
                        {getTypeIcon(n.type)}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs leading-relaxed ${!n.isRead ? 'font-bold text-slate-900' : 'text-slate-600'}`}>
                        {n.message}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {new Date(n.createdAt).toLocaleDateString()} at {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    {!n.isRead && (
                      <div className="flex-shrink-0">
                        <div className="w-2 h-2 bg-indigo-600 rounded-full mt-2 shadow-[0_0_8px_rgba(79,70,229,0.4)]"></div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {notifications.length > 0 && (
            <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
              <button 
                onClick={() => {
                  setShowPanel(false);
                  if (onOpenActivity) onOpenActivity();
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-900 transition-colors"
              >
                View All Activity
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationCenter;
