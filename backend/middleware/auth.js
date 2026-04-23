const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Project = require('../models/Project');

// ─── JWT Authentication ──────────────────────────────────────
const protect = async (req, res, next) => {
  let token = req.cookies.jwt;

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret123');
      req.user = await User.findById(decoded.id).select('-password');
      if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, user no longer exists' });
      }
      next();
    } catch (error) {
      console.error('JWT Verification failed:', error.message);
      res.status(401).json({ message: 'Not authorized, token failed' });
    }
  } else {
    res.status(401).json({ message: 'Not authorized, no token' });
  }
};

// ─── Global Admin Check ──────────────────────────────────────
// Checks if user has global Admin role (User.role === 'Admin')
const requireGlobalAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'Admin') {
    next();
  } else {
    res.status(403).json({ message: 'Access denied. Global Admin role required.' });
  }
};

// ─── Project Member Check ────────────────────────────────────
// Verifies user is a member (any role) of the project.
// Reads projectId from: req.params.id, req.params.projectId, or req.body.project
const checkProjectMember = async (req, res, next) => {
  try {
    const projectId = req.params.id || req.params.projectId || req.body.project;

    if (!projectId) {
      // No project context — allow (e.g., tasks without a project)
      return next();
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const userId = req.user._id.toString();

    // Owner always has access
    if (project.owner.toString() === userId) {
      req.project = project;
      req.projectRole = 'Admin';
      return next();
    }

    // Check members array
    const member = project.members.find(
      m => m.user.toString() === userId
    );

    if (member) {
      req.project = project;
      req.projectRole = member.role;
      return next();
    }

    // Global admin bypass
    if (req.user.role === 'Admin') {
      req.project = project;
      req.projectRole = 'Admin';
      return next();
    }

    return res.status(403).json({ message: 'Access denied. You are not a member of this project.' });
  } catch (error) {
    console.error('checkProjectMember error:', error);
    res.status(500).json({ message: error.message });
  }
};

// ─── Project Admin Check ─────────────────────────────────────
// Verifies user is project Admin (owner, project-level Admin, or global Admin).
// Must be used AFTER checkProjectMember (which sets req.project and req.projectRole).
const checkProjectAdmin = async (req, res, next) => {
  try {
    const projectId = req.params.id || req.params.projectId || req.body.project;

    if (!projectId) {
      return next();
    }

    // If checkProjectMember already ran, use cached values
    const project = req.project || await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const userId = req.user._id.toString();

    // Owner is always admin
    if (project.owner.toString() === userId) {
      req.project = project;
      req.projectRole = 'Admin';
      return next();
    }

    // Check project-level Admin role
    const member = project.members.find(
      m => m.user.toString() === userId && m.role === 'Admin'
    );

    if (member) {
      req.project = project;
      req.projectRole = 'Admin';
      return next();
    }

    // Global admin bypass
    if (req.user.role === 'Admin') {
      req.project = project;
      req.projectRole = 'Admin';
      return next();
    }

    return res.status(403).json({ message: 'Access denied. Project Admin role required.' });
  } catch (error) {
    console.error('checkProjectAdmin error:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = { protect, requireGlobalAdmin, checkProjectMember, checkProjectAdmin };
