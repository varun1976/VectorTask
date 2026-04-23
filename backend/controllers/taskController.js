const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const { createNotification } = require('./notificationController');
const { logActivity } = require('../utils/activityLogger');

const getTasksByProject = async (req, res) => {
  try {
    const tasks = await Task.find({ project: req.params.projectId })
      .populate('assignee', 'name email avatar')
      .populate('project', 'title')
      .populate('comments.user', 'name avatar');
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const createTask = async (req, res) => {
  try {
    const { title, description, project, assignee, column, priority, status, date, deadline } = req.body;
    
    console.log('[createTask] Payload:', { title, project, assignee, column });

    if (!project) {
      console.warn('[createTask] 400: Project selection is mandatory');
      return res.status(400).json({ message: 'Project selection is mandatory for creating a task.' });
    }

    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(project)) {
      console.warn('[createTask] 400: Invalid Project ID:', project);
      return res.status(400).json({ message: 'Invalid Project ID.' });
    }

    // Verify project existence and assignee membership
    const proc = await Project.findById(project);
    if (!proc) {
      console.warn('[createTask] 404: Project not found:', project);
      return res.status(404).json({ message: 'Project not found' });
    }

    if (assignee) {
      if (!mongoose.Types.ObjectId.isValid(assignee)) {
        console.warn('[createTask] 400: Invalid Assignee ID:', assignee);
        return res.status(400).json({ message: 'Invalid Assignee ID.' });
      }

      const assigneeUser = await User.findById(assignee);
      const isGlobalAdmin = assigneeUser && assigneeUser.role === 'Admin';
      
      const isAssigneeMember = isGlobalAdmin || 
        proc.owner.toString() === assignee.toString() ||
        proc.members.some(m => m.user.toString() === assignee.toString());
      
      if (!isAssigneeMember) {
        console.warn('[createTask] 400: Assignee not a member:', assignee);
        return res.status(400).json({ message: 'Assignee must be a member of this project.' });
      }
    }

    const task = new Task({
      title, 
      description, 
      project, 
      assignee: assignee || req.user._id, 
      column: column || 'To Do', 
      priority: priority || 'MEDIUM',
      status: status || column || 'To Do',
      date: date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      deadline: deadline && deadline.trim() !== "" ? deadline : undefined
    });

    const createdTask = await task.save();

    // Log activity
    await logActivity(req, {
      project: project,
      task: createdTask._id,
      action: 'TASK_CREATED',
      message: `created task: "${createdTask.title}"`
    });

    const populated = await Task.findById(createdTask._id)
      .populate('assignee', 'name email avatar')
      .populate('project', 'title');
    
    console.log('[createTask] Saved task:', { status: populated.status, column: populated.column });

    // Emit socket event
    if(req.io && project) {
        req.io.to(project.toString()).emit('taskCreated', populated);
        
        // Notify assignee
        if (assignee && assignee.toString() !== req.user._id.toString()) {
          createNotification(req.io, {
            userId: assignee,
            message: `You have been assigned to task: ${title}`,
            type: 'TASK_ASSIGN',
            relatedId: populated._id,
            onModel: 'Task'
          });
        }
    }

    res.status(201).json(populated);
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ message: error.message });
  }
};

const updateTaskColumn = async (req, res) => {
  try {
    const normalize = (val) => val?.toString().toUpperCase().trim().replace(/\s+/g, "_");
    const { column } = req.body;
    const task = await Task.findById(req.params.id);

    if (task) {
      const originalColumn = task.column;
      const oldStatusNorm = normalize(task.column);
      const newStatusNorm = normalize(column);

      // Early exit if no real change
      if (oldStatusNorm === newStatusNorm) {
        return res.json(task);
      }

      // Sync column and status
      task.column = column;
      task.status = column;

      const updatedTask = await task.save();
      
      // Log activity
      await logActivity(req, {
        project: task.project,
        task: task._id,
        action: 'STATUS_CHANGED',
        message: `changed status from "${originalColumn}" to "${column}"`,
        meta: { from: originalColumn, to: column }
      });
      
      if(req.io && task.project) {
          req.io.to(task.project.toString()).emit('taskUpdated', updatedTask);
          
          // Notify assignee if not the updater
          if (task.assignee && task.assignee.toString() !== req.user._id.toString()) {
            createNotification(req.io, {
              userId: task.assignee,
              message: `Task moved to ${column}: ${task.title}`,
              type: 'TASK_UPDATE',
              relatedId: task._id,
              onModel: 'Task'
            });
          }
      }
      
      res.json(updatedTask);
    } else {
      res.status(404).json({ message: 'Task not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getAllTasks = async (req, res) => {
  try {
    // Find all projects the user belongs to (owner or member)
    const userProjects = await Project.find({
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ]
    }).select('_id');
    const projectIds = userProjects.map(p => p._id);

    // Base query: tasks from user's projects
    const query = {
      project: { $in: projectIds }
    };

    // Dynamic filters from query params
    if (req.query.project) {
      query.project = req.query.project;
    }

    if (req.query.status) {
      query.column = req.query.status;
    }

    if (req.query.priority) {
      query.priority = req.query.priority;
    }

    if (req.query.assignedToMe === 'true') {
      query.assignee = req.user._id;
    }

    if (req.query.deadline) {
      query.deadline = { $lte: new Date(req.query.deadline) };
    }

    console.log('[getAllTasks] Query params:', req.query);
    console.log('[getAllTasks] Mongo query:', JSON.stringify(query));

    // Sort
    let sortObj = { createdAt: -1 };
    if (req.query.sort === 'deadline_asc') {
      sortObj = { deadline: 1 };
    } else if (req.query.sort === 'deadline_desc') {
      sortObj = { deadline: -1 };
    } else if (req.query.sort === 'priority') {
      sortObj = { priority: 1 };
    }

    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const totalCount = await Task.countDocuments(query);
    const totalPages = Math.ceil(totalCount / limit);

    const tasks = await Task.find(query)
      .populate('assignee', 'name email avatar')
      .populate('project', 'title')
      .populate('comments.user', 'name avatar')
      .sort(sortObj)
      .skip(skip)
      .limit(limit);

    console.log('[getAllTasks] Page:', page, '| Returned:', tasks.length, '/', totalCount, 'total');

    // Calculate metrics for the filtered dataset (ignoring pagination)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const stats = await Task.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalActive: {
            $sum: { $cond: [{ $ne: ['$column', 'Done'] }, 1, 0] }
          },
          completed: {
            $sum: { $cond: [{ $eq: ['$column', 'Done'] }, 1, 0] }
          },
          dueToday: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gte: ['$deadline', today] },
                    { $lt: ['$deadline', tomorrow] }
                  ]
                },
                1,
                0
              ]
            }
          }
        }
      }
    ]);

    const metrics = stats.length > 0 ? stats[0] : { totalActive: 0, completed: 0, dueToday: 0 };

    res.json({
      tasks,
      page,
      totalPages,
      totalCount,
      limit,
      metrics
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateTask = async (req, res) => {
  try {
    const normalize = (val) => val?.toString().toUpperCase().trim().replace(/\s+/g, "_");
    
    console.log('[updateTask] Payload:', req.body);
    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    // Capture old values for comparison
    const oldStatus = normalize(task.column || task.status);
    const newStatus = normalize(req.body.column || req.body.status);
    const oldPriority = normalize(task.priority);
    const newPriority = normalize(req.body.priority);
    const oldAssigneeId = task.assignee ? String(task.assignee) : null;

    // 1. Prevent redundant updates and duplicate logs
    // If only status/column is being updated and it's the same, return early
    const isStatusUpdateOnly = req.body.column !== undefined && Object.keys(req.body).length <= 2; // e.g. {column, status}
    if (isStatusUpdateOnly && oldStatus === newStatus) {
      console.log('[updateTask] Ignoring redundant status update');
      const populated = await Task.findById(task._id)
        .populate('assignee', 'name email avatar')
        .populate('project', 'title');
      return res.json(populated);
    }

    // Verify project membership/Admin status for assignee changes
    if (task.project && req.body.assignee !== undefined) {
      const project = await Project.findById(task.project);
      if (project) {
        const isAssigneeMember = project.owner.toString() === req.body.assignee.toString() ||
          project.members.some(m => m.user.toString() === req.body.assignee.toString());
        
        if (!isAssigneeMember && req.body.assignee !== null) {
          const assigneeUser = await User.findById(req.body.assignee);
          if (!assigneeUser || assigneeUser.role !== 'Admin') {
            return res.status(400).json({ message: 'Assignee must be a member of this project.' });
          }
        }
      }
    }

    // Capture values for activity log BEFORE saving
    const originalColumn = task.column;
    const originalPriority = task.priority;
    const originalDate = task.date;
    const originalDeadline = task.deadline;

    // Apply updates
    if (req.body.title !== undefined) task.title = req.body.title;
    if (req.body.description !== undefined) task.description = req.body.description;
    
    if (req.body.column !== undefined) {
      task.column = req.body.column;
      task.status = req.body.column; // Keep status synced
    }
    
    if (req.body.priority !== undefined) task.priority = req.body.priority;
    if (req.body.deadline !== undefined) task.deadline = req.body.deadline;
    if (req.body.assignee !== undefined) task.assignee = req.body.assignee;
    if (req.body.date !== undefined) task.date = req.body.date;

    if (req.body.comment) {
      task.comments.push({ user: req.user._id, message: req.body.comment });
    }

    if (req.body.deleteCommentId) {
      task.comments = task.comments.filter(c => c._id.toString() !== req.body.deleteCommentId);
    }

    await task.save();

    // 2. Activity Logging (Only if different)
    if (req.body.column !== undefined && oldStatus !== newStatus) {
      await logActivity(req, {
        project: task.project,
        task: task._id,
        action: 'STATUS_CHANGED',
        message: `changed status from "${originalColumn}" to "${task.column}"`,
        meta: { from: originalColumn, to: task.column }
      });
    }

    if (req.body.priority !== undefined && oldPriority !== newPriority) {
      await logActivity(req, {
        project: task.project,
        task: task._id,
        action: 'PRIORITY_CHANGED',
        message: `changed priority from "${originalPriority}" to "${task.priority}"`,
        meta: { from: originalPriority, to: task.priority }
      });
    }
      if (req.body.assignee !== undefined && String(req.body.assignee) !== String(oldAssigneeId)) {
        const newAssignee = await User.findById(req.body.assignee).select('name');
        const assigneeName = newAssignee ? newAssignee.name : 'someone';
        await logActivity(req, {
          project: task.project,
          task: task._id,
          action: 'ASSIGNED',
          message: `reassigned task to ${assigneeName}`
        });
      }

      if (req.body.date !== undefined && String(req.body.date) !== String(originalDate)) {
        await logActivity(req, {
          project: task.project,
          task: task._id,
          action: 'TASK_UPDATED',
          message: `changed date from "${originalDate}" to "${req.body.date}"`
        });
      }

      if (req.body.deadline !== undefined) {
        const oldTime = originalDeadline ? new Date(originalDeadline).getTime() : 0;
        const newTime = req.body.deadline ? new Date(req.body.deadline).getTime() : 0;

        if (oldTime !== newTime) {
          const fromStr = originalDeadline ? new Date(originalDeadline).toLocaleDateString() : 'None';
          const toStr = req.body.deadline ? new Date(req.body.deadline).toLocaleDateString() : 'None';
          await logActivity(req, {
            project: task.project,
            task: task._id,
            action: 'TASK_UPDATED',
            message: `changed deadline from "${fromStr}" to "${toStr}"`
          });
        }
      }
      if (req.body.comment) {
        await logActivity(req, {
          project: task.project,
          task: task._id,
          action: 'COMMENT_ADDED',
          message: `added a comment: "${req.body.comment.substring(0, 30)}${req.body.comment.length > 30 ? '...' : ''}"`
        });
      }
      const populated = await Task.findById(task._id)
        .populate('assignee', 'name email avatar')
        .populate('project', 'title')
        .populate('comments.user', 'name avatar');
      
      console.log('[updateTask] Updated:', { status: populated.status, column: populated.column });

      if(req.io && task.project) {
          req.io.to(task.project.toString()).emit('taskUpdated', populated);
          if (req.body.comment) {
            req.io.to(task.project.toString()).emit('commentAdded', populated);
            
            // Notify assignee about comment
            if (task.assignee && task.assignee.toString() !== req.user._id.toString()) {
              createNotification(req.io, {
                userId: task.assignee,
                message: `New comment on your task: ${task.title}`,
                type: 'COMMENT',
                relatedId: task._id,
                onModel: 'Task'
              });
            }
          } else if (req.body.assignee && req.body.assignee.toString() !== req.user._id.toString()) {
             // Notify if assignee changed
             createNotification(req.io, {
               userId: req.body.assignee,
               message: `You have been assigned to task: ${task.title}`,
               type: 'TASK_ASSIGN',
               relatedId: task._id,
               onModel: 'Task'
             });
          }
      }
      res.json(populated);
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ message: error.message });
  }
};

const deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (task) {
      // Verify project membership
      if (task.project) {
        const project = await Project.findById(task.project);
        if (project) {
          /* Membership check removed per request */
        }
      }

      const projectId = task.project ? task.project.toString() : null;
      const taskTitle = task.title;

      // Log activity BEFORE deletion so we can still refer to it if needed 
      // (though here we just need the title and project ID)
      if (projectId) {
        await logActivity(req, {
          project: projectId,
          action: 'TASK_DELETED',
          message: `deleted task: "${taskTitle}"`
        });
      }

      await task.deleteOne();
      
      if(req.io && projectId) {
          req.io.to(projectId).emit('taskDeleted', req.params.id);
      }
      res.json({ message: 'Task removed' });
    } else {
      res.status(404).json({ message: 'Task not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getTaskAnalytics = async (req, res) => {
  try {
    const days = parseInt(req.query.range) || 7;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - (days - 1)); // -1 because we include today
    startDate.setHours(0, 0, 0, 0);

    // Get user projects to limit analytics scope
    const userProjects = await Project.find({
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ]
    }).select('_id');
    const projectIds = userProjects.map(p => p._id);

    const stats = await Task.aggregate([
      {
        $match: {
          project: { $in: projectIds },
          column: "Done",
          updatedAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$updatedAt" } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Fill missing days
    const labels = [];
    const data = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      labels.push(dateStr);
      
      const dayData = stats.find(s => s._id === dateStr);
      data.push(dayData ? dayData.count : 0);
    }

    console.log(`[Analytics] Range: ${days} days | Results:`, stats.length, 'days with work');

    res.json({ labels, data });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getTasksByProject, createTask, updateTaskColumn, getAllTasks, updateTask, deleteTask, getTaskAnalytics };
