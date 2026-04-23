import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus } from 'lucide-react';

const KanbanBoard = ({ project, user, config, socket }) => {
  const [tasks, setTasks] = useState([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [addingTo, setAddingTo] = useState(null);

  useEffect(() => {
    fetchTasks();
  }, [project]);

  useEffect(() => {
    if (socket) {
      socket.on('taskCreated', (task) => {
        setTasks(prev => [...prev, task]);
      });
      socket.on('taskUpdated', (updatedTask) => {
        setTasks(prev => prev.map(t => t._id === updatedTask._id ? updatedTask : t));
      });
      return () => {
        socket.off('taskCreated');
        socket.off('taskUpdated');
      }
    }
  }, [socket]);

  const fetchTasks = async () => {
    try {
      const { data } = await axios.get(`http://localhost:5000/api/tasks/project/${project._id}`, config);
      setTasks(data);
    } catch (error) {
      console.error(error);
    }
  };

  const columns = ['To Do', 'In Progress', 'Done'];

  const handleDragStart = (e, taskId) => {
    e.dataTransfer.setData('taskId', taskId);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = async (e, column) => {
    const taskId = e.dataTransfer.getData('taskId');
    // Optimistic update
    setTasks(prev => prev.map(t => t._id === taskId ? { ...t, column } : t));
    
    try {
      await axios.put(`http://localhost:5000/api/tasks/${taskId}/column`, { column }, config);
    } catch (error) {
      console.error(error);
      fetchTasks(); // Revert on failure
    }
  };

  const createTask = async (e, column) => {
    e.preventDefault();
    if (!newTaskTitle) return;
    try {
      await axios.post('http://localhost:5000/api/tasks', {
        title: newTaskTitle,
        project: project._id,
        column
      }, config);
      setNewTaskTitle('');
      setAddingTo(null);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="mb-6 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800">{project.name}</h1>
        <div className="flex -space-x-2">
          {project.members && project.members.map((m, i) => (
             <div key={i} className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white text-xs border-2 border-white font-bold">
               {m.name ? m.name.toString().charAt(0) : 'U'}
             </div>
          ))}
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6">
        {columns.map(col => (
          <div 
            key={col} 
            className="bg-gray-50 rounded-lg p-4 flex flex-col"
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, col)}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-semibold text-gray-700">{col}</h3>
              <span className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full text-xs font-medium">
                {tasks.filter(t => t.column === col).length}
              </span>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-3 min-h-[150px]">
              {tasks.filter(t => t.column === col).map(task => (
                <div 
                  key={task._id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, task._id)}
                  className="bg-white p-3 rounded-md shadow-sm border border-gray-100 cursor-move hover:shadow-md transition group"
                >
                  <p className="text-sm font-medium text-gray-800">{task.title}</p>
                  <div className="mt-2 flex justify-between items-center">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                      task.priority === 'High' ? 'bg-red-50 text-red-600' :
                      task.priority === 'Medium' ? 'bg-yellow-50 text-yellow-600' :
                      'bg-green-50 text-green-600'
                    }`}>
                      {task.priority || 'Medium'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {addingTo === col ? (
              <form onSubmit={(e) => createTask(e, col)} className="mt-3">
                <input
                  type="text"
                  autoFocus
                  className="w-full px-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  placeholder="Task title..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  onBlur={() => { if(!newTaskTitle) setAddingTo(null); }}
                />
              </form>
            ) : (
              <button 
                onClick={() => setAddingTo(col)}
                className="mt-3 flex items-center justify-center w-full py-2 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md transition"
              >
                <Plus className="h-4 w-4 mr-1" /> Add Task
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default KanbanBoard;
