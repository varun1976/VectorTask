const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  title: { type: String, required: true },
  sub: { type: String },
  badge: { type: String, default: 'ACTIVE' },
  progress: { type: Number, default: 0 },
  date: { type: String },
  icon: { type: String },
  status: { type: String, enum: ['Active', 'Completed', 'On Hold'], default: 'Active' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  members: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: { type: String, enum: ['Admin', 'Member'], default: 'Member' }
  }]
}, { timestamps: true });

module.exports = mongoose.model('Project', projectSchema);
