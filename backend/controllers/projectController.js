const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');
const { createNotification } = require('./notificationController');
const { logActivity } = require('../utils/activityLogger');

const getProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ]
    })
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    // Aggregation: compute progress per project from tasks (avoids N+1)
    const taskStats = await Task.aggregate([
      {
        $match: {
          project: { $in: projects.map(p => p._id) }
        }
      },
      {
        $group: {
          _id: '$project',
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: {
              $cond: [{ $eq: ['$column', 'Done'] }, 1, 0]
            }
          }
        }
      }
    ]);

    // Build a map: projectId -> { totalTasks, completedTasks, progress }
    const statsMap = {};
    taskStats.forEach(stat => {
      const progress = stat.totalTasks === 0 ? 0 : Math.round((stat.completedTasks / stat.totalTasks) * 100);
      statsMap[stat._id.toString()] = {
        totalTasks: stat.totalTasks,
        completedTasks: stat.completedTasks,
        progress,
      };
    });

    // Attach computed progress and user's project role to each project
    const userId = req.user._id.toString();
    const enrichedProjects = projects.map(p => {
      const pObj = p.toObject();
      const stats = statsMap[p._id.toString()] || { totalTasks: 0, completedTasks: 0, progress: 0 };
      pObj.progress = stats.progress;
      pObj.totalTasks = stats.totalTasks;
      pObj.completedTasks = stats.completedTasks;

      // Determine the current user's role in this project
      if (p.owner._id.toString() === userId || req.user.role === 'Admin') {
        pObj.userRole = 'Admin';
      } else {
        const member = p.members.find(m => m.user._id.toString() === userId);
        pObj.userRole = member ? member.role : 'Member';
      }

      return pObj;
    });

    // Overall completion rate: completed projects / total projects
    const totalProjects = enrichedProjects.length;
    const completedProjects = enrichedProjects.filter(p => p.status === 'Completed').length;
    const completionRate = totalProjects === 0 ? 0 : Math.round((completedProjects / totalProjects) * 100);

    console.log('[getProjects] Stats:', { totalProjects, completedProjects, completionRate });

    res.json({
      projects: enrichedProjects,
      completionRate,
      totalProjects,
      completedProjects,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


const createProject = async (req, res) => {
  try {
    const { name, title, sub, description, members, badge, date, icon, status } = req.body;

    // Creator is automatically project Admin
    const membersList = [{ user: req.user._id, role: 'Admin' }];

    // Add any additional members from request body
    if (members && Array.isArray(members)) {
      members.forEach(m => {
        // Support both plain IDs and {user, role} objects
        if (typeof m === 'string') {
          if (m !== req.user._id.toString()) {
            membersList.push({ user: m, role: 'Member' });
          }
        } else if (m.user) {
          if (m.user.toString() !== req.user._id.toString()) {
            membersList.push({ user: m.user, role: m.role || 'Member' });
          }
        }
      });
    }

    const project = new Project({
      title: title || name,
      sub: sub || description || '',
      badge: badge || 'ACTIVE',
      date: date || '',
      icon: icon || '',
      status: status || 'Active',
      owner: req.user._id,
      members: membersList
    });
    const createdProject = await project.save();

    await logActivity(req, {
      project: createdProject._id,
      action: 'PROJECT_CREATED',
      message: `created a new project: "${createdProject.title}"`
    });

    // Populate before returning
    const populated = await Project.findById(createdProject._id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    res.status(201).json(populated);
    if(req.io) {
      req.io.emit('projectCreated', populated);
      console.log('[Socket] Emitted projectCreated:', populated._id);
    }
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ message: error.message });
  }
};

const getProjectById = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');
    
    if (project) {
      // Attach user's role
      const pObj = project.toObject();
      const userId = req.user._id.toString();
      if (project.owner._id.toString() === userId || req.user.role === 'Admin') {
        pObj.userRole = 'Admin';
      } else {
        const member = project.members.find(m => m.user._id.toString() === userId);
        pObj.userRole = member ? member.role : 'Member';
      }
      res.json(pObj);
    } else {
      res.status(404).json({ message: 'Project not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin-only: update project details
const updateProject = async (req, res) => {
  try {
    // req.project is set by checkProjectAdmin middleware
    const project = req.project || await Project.findById(req.params.id);

    if (project) {
      project.title = req.body.title || project.title;
      project.sub = req.body.sub || project.sub;
      if (req.body.status) project.status = req.body.status;
      if (req.body.badge) project.badge = req.body.badge;
      if (req.body.badgeColor) project.badgeColor = req.body.badgeColor;
      if (req.body.date) project.date = req.body.date;
      if (req.body.dateSub) project.dateSub = req.body.dateSub;
      if (req.body.icon !== undefined) project.icon = req.body.icon;

      const updatedProject = await project.save();
      const populated = await Project.findById(updatedProject._id)
        .populate('owner', 'name email avatar')
        .populate('members.user', 'name email avatar');

      // Emit socket event
      if(req.io) {
          req.io.to(updatedProject._id.toString()).emit('projectUpdated', populated);
          console.log('[Socket] Emitted projectUpdated:', updatedProject._id);
      }

      res.json(populated);
    } else {
      res.status(404).json({ message: 'Project not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin-only: delete project and all its tasks
const deleteProject = async (req, res) => {
  try {
    const project = req.project || await Project.findById(req.params.id);

    if (project) {
      // Cascading cleanup
      const projectId = project._id.toString();
      const projectTitle = project.title;

      // 1. Log activity BEFORE deletion
      await logActivity(req, {
        project: projectId,
        action: 'PROJECT_DELETED',
        message: `Project "${projectTitle}" was deleted`,
        meta: { projectName: projectTitle }
      });

      // 2. Cleanup related tasks and notifications
      // We keep activities for now so they show up in global history 
      // (though filtering logic may need adjustment for deleted projects)
      await Promise.all([
        Task.deleteMany({ project: projectId }),
        require('../models/Notification').deleteMany({ relatedId: projectId, onModel: 'Project' })
      ]);
      
      await project.deleteOne();

      if(req.io) {
        req.io.emit('projectDeleted', projectId);
        console.log('[Socket] Emitted projectDeleted:', projectId);
      }
      res.json({ message: 'Project removed' });
    } else {
      res.status(404).json({ message: 'Project not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin-only: add a member to project
const addProjectMember = async (req, res) => {
  try {
    const project = req.project || await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const { userId, role } = req.body;
    if (!userId) return res.status(400).json({ message: 'userId is required' });

    // Check if already a member
    const existing = project.members.find(m => m.user.toString() === userId);
    if (existing) {
      return res.status(400).json({ message: 'User is already a member of this project' });
    }

    project.members.push({ user: userId, role: role || 'Member' });
    await project.save();

    const targetUser = await User.findById(userId);
    const userName = targetUser ? targetUser.name : 'Unknown User';

    // Log activity
    await logActivity(req, {
      project: project._id,
      action: 'PROJECT_MEMBER_ADDED',
      message: `added "${userName}" to the project`
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    res.json(populated);

    // Emit socket event
    if(req.io) {
        req.io.to(project._id.toString()).emit('projectUpdated', populated);
        console.log('[Socket] Emitted projectUpdated (member added):', project._id);

        // Notify the added user
        if (userId.toString() !== req.user._id.toString()) {
           createNotification(req.io, {
             userId,
             message: `You have been added to project: ${project.title}`,
             type: 'PROJECT_MEMBER_ADDED',
             relatedId: project._id,
             onModel: 'Project'
           });
        }
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin-only: remove a member from project
const removeProjectMember = async (req, res) => {
  try {
    const project = req.project || await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const userId = req.params.userId;
    if (!userId) return res.status(400).json({ message: 'userId parameter is required' });

    // Cannot remove the owner
    if (project.owner.toString() === userId) {
      return res.status(400).json({ message: 'Cannot remove the project owner' });
    }

    const targetUser = await User.findById(userId);
    const userName = targetUser ? targetUser.name : 'Unknown User';

    project.members = project.members.filter(m => m.user.toString() !== userId);
    await project.save();

    // Log activity
    await logActivity(req, {
      project: project._id,
      action: 'PROJECT_MEMBER_REMOVED',
      message: `removed "${userName}" from the project`
    });

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    res.json(populated);

    // Emit socket event
    if(req.io) {
        req.io.to(project._id.toString()).emit('projectUpdated', populated);
        console.log('[Socket] Emitted projectUpdated (member removed):', project._id);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin-only: update a member's role
const updateMemberRole = async (req, res) => {
  try {
    const project = req.project || await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const { userId, role } = req.body;
    if (!userId || !role) return res.status(400).json({ message: 'userId and role are required' });

    const member = project.members.find(m => m.user.toString() === userId);
    if (!member) {
      return res.status(404).json({ message: 'User is not a member of this project' });
    }

    member.role = role;
    await project.save();

    const populated = await Project.findById(project._id)
      .populate('owner', 'name email avatar')
      .populate('members.user', 'name email avatar');

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getProjectAnalytics = async (req, res) => {
  try {
    const project = req.project || await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const tasks = await Task.find({ project: req.params.id });
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.column === 'Done' || t.status === 'Completed').length;
    const pendingTasks = totalTasks - completedTasks;
    const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    // Also update project progress in DB intelligently
    project.progress = progress;
    await project.save();

    res.json({
      totalTasks,
      completedTasks,
      pendingTasks,
      progress
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
  updateMemberRole,
  getProjectAnalytics
};
