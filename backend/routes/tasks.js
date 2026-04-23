const express = require('express');
const router = express.Router();
const { getTasksByProject, createTask, updateTaskColumn, getAllTasks, updateTask, deleteTask } = require('../controllers/taskController');
const { getTaskActivity } = require('../controllers/activityController');
const { protect, checkProjectMember } = require('../middleware/auth');

// All user tasks (scoped to their projects automatically in controller)
router.route('/')
  .get(protect, getAllTasks)
  .post(protect, createTask);

router.get('/analytics', protect, require('../controllers/taskController').getTaskAnalytics);

// Tasks for a specific project (member check via middleware)
router.route('/project/:projectId')
  .get(protect, checkProjectMember, getTasksByProject);

// Task operations (membership checked in controller since task owns the projectId)
router.route('/:id/column')
  .put(protect, updateTaskColumn);

router.route('/:id/activity')
  .get(protect, getTaskActivity);

router.route('/:id')
  .put(protect, updateTask)
  .delete(protect, deleteTask);

module.exports = router;
