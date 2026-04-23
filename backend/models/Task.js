const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
  assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  column: { type: String, enum: ['To Do', 'In Progress', 'Done'], default: 'To Do' },
  priority: { type: String, default: 'MEDIUM' },
  status: { type: String, default: 'In Progress' },
  date: { type: String },
  isSubTask: { type: Boolean, default: false },
  isExpanded: { type: Boolean, default: false },
  deadline: { type: Date },
  position: { type: Number, default: 0 },
  comments: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    message: String,
    timestamp: { type: Date, default: Date.now }
  }],
  attachments: [String]
}, { timestamps: true });

module.exports = mongoose.model('Task', taskSchema);
