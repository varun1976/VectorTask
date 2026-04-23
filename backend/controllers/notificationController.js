const Notification = require('../models/Notification');

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (notification) {
      if (notification.user.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Not authorized' });
      }
      notification.isRead = true;
      await notification.save();
      res.json(notification);
    } else {
      res.status(404).json({ message: 'Notification not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Helper function to create notification (not a route)
const createNotification = async (io, { userId, message, type, relatedId, onModel }) => {
  try {
    console.log(`[Notification] Creating for user ${userId}: ${message}`);
    const notification = await Notification.create({
      user: userId,
      message,
      type,
      relatedId,
      onModel
    });

    if (io) {
      console.log(`[Socket] Emitting notification to room ${userId.toString()}`);
      io.to(userId.toString()).emit('notification', notification);
    }
    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
  }
};

module.exports = { getNotifications, markAsRead, markAllAsRead, createNotification };
