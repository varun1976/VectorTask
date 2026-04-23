const express = require('express');
const router = express.Router();
const {
  getProjects,
  createProject,
  getProjectById,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
  updateMemberRole,
  getProjectAnalytics
} = require('../controllers/projectController');
const { getProjectActivity, getRecentActivity } = require('../controllers/activityController');
const { protect, checkProjectMember, checkProjectAdmin, requireGlobalAdmin } = require('../middleware/auth');

// Only global Admin can create new projects
router.route('/')
  .get(protect, getProjects)
  .post(protect, requireGlobalAdmin, createProject);

// Global Activity (All projects user is member of)
router.route('/all/activity')
  .get(protect, getRecentActivity);

// Project-specific routes
router.route('/:id')
  .get(protect, checkProjectMember, getProjectById)        // Any member can view
  .put(protect, checkProjectAdmin, updateProject)           // Admin only
  .delete(protect, requireGlobalAdmin, deleteProject);       // Global Admin only

// Member management (Admin only)
router.route('/:id/members')
  .put(protect, checkProjectAdmin, addProjectMember);       // Add member (PUT)

router.route('/:id/members/:userId')
  .delete(protect, checkProjectAdmin, removeProjectMember); // Remove member (DELETE)

router.route('/:id/members/role')
  .put(protect, checkProjectAdmin, updateMemberRole);       // Change role

// Analytics (any member)
router.route('/:id/activity')
  .get(protect, checkProjectMember, getProjectActivity);

module.exports = router;
