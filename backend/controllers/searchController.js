const Task = require('../models/Task');
const Project = require('../models/Project');

const searchGlobal = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q) return res.json({ tasks: [], projects: [] });

    const searchRegex = new RegExp(q, 'i');

    // Find projects user has access to
    const userProjects = await Project.find({
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ]
    }).select('_id');
    const projectIds = userProjects.map(p => p._id);

    const [tasks, projects] = await Promise.all([
      Task.find({
        project: { $in: projectIds },
        $or: [
          { title: searchRegex },
          { description: searchRegex }
        ]
      })
      .populate('project', 'title')
      .limit(5),
      
      Project.find({
        _id: { $in: projectIds },
        $or: [
          { title: searchRegex },
          { description: searchRegex }
        ]
      })
      .limit(5)
    ]);

    res.json({ tasks, projects });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { searchGlobal };
