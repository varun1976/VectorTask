const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  message: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['TASK_ASSIGN', 'TASK_UPDATE', 'COMMENT', 'PROJECT_MEMBER_ADDED', 'DEADLINE_ALERT'],
    required: true
  },
  isRead: {
    type: Boolean,
    default: false
  },
  relatedId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  onModel: {
    type: String,
    enum: ['Task', 'Project'],
    required: true
  }
}, { timestamps: true });

module.exports = mongoose.model('Notification', notificationSchema);
