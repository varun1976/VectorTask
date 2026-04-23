const Activity = require('../models/Activity');

/**
 * Log an activity and emit real-time event
 * @param {Object} req - Express request object (must have req.io and req.user)
 * @param {Object} data - Activity data
 * @param {String} data.project - Project ID
 * @param {String} data.action - Action type (enum)
 * @param {String} data.message - Human readable message
 * @param {String} [data.task] - Task ID (optional)
 * @param {Object} [data.meta] - Metadata (optional)
 */
const logActivity = async (req, data) => {
  try {
    const activity = await Activity.create({
      user: req.user._id,
      ...data
    });

    const populatedActivity = await Activity.findById(activity._id)
      .populate('user', 'name avatar')
      .populate('task', 'title')
      .populate('project', 'title');

    // Emit real-time event to the project room
    if (req.io) {
      req.io.to(data.project.toString()).emit('activityAdded', populatedActivity);
      console.log(`[Activity] Emitted to room: ${data.project}`);
    }

    return populatedActivity;
  } catch (error) {
    console.error('[Activity] Error logging activity:', error);
  }
};

module.exports = { logActivity };
