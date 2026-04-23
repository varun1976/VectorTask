const Activity = require('../models/Activity');
const Task = require('../models/Task');
const Project = require('../models/Project');

const getTaskActivity = async (req, res) => {
  try {
    const { id: taskId } = req.params;

    // Verify task existence and project membership
    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    const project = await Project.findById(task.project);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const isMember = project.members.some(m => m.user.toString() === req.user._id.toString());
    const isOwner = project.owner.toString() === req.user._id.toString();

    if (!isMember && !isOwner && req.user.role !== 'Admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const activity = await Activity.find({ task: taskId })
      .populate('user', 'name avatar')
      .populate('task', 'title')
      .populate('project', 'title')
      .sort({ createdAt: -1 });

    res.json(activity);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getProjectActivity = async (req, res) => {
  try {
    const { id: projectId } = req.params;

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const isMember = project.members.some(m => m.user.toString() === req.user._id.toString());
    const isOwner = project.owner.toString() === req.user._id.toString();

    if (!isMember && !isOwner && req.user.role !== 'Admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const activity = await Activity.find({ project: projectId })
      .populate('user', 'name avatar')
      .populate('task', 'title')
      .populate('project', 'title')
      .sort({ createdAt: -1 });

    res.json(activity);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getRecentActivity = async (req, res) => {
  try {
    // Find projects where user is owner or member
    const projects = await Project.find({
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ]
    });

    let query = {};
    if (req.user.role !== 'Admin') {
      const projectIds = projects.map(p => p._id);
      query = {
        $or: [
          { project: { $in: projectIds } },
          { user: req.user._id }
        ]
      };
    }
    
    const activity = await Activity.find(query)
      .populate('user', 'name avatar')
      .populate('task', 'title')
      .populate('project', 'title')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json(activity);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getTaskActivity, getProjectActivity, getRecentActivity };
