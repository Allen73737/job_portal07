// appliedJobModel.js
const mongoose = require('mongoose');

const appliedJobSchema = new mongoose.Schema({
  jobId: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  userEmail: { type: String, required: true },
  appliedAt: { type: Date, default: Date.now },
  status: { type: String, default: 'applied' },
  coverNote: { type: String, maxlength: 6000 },
  // Private to the employer: never send these to the applicant
  rating: { type: Number, min: 0, max: 5, default: 0 },
  notes: { type: String, maxlength: 4000, default: '' }
});

module.exports = mongoose.model('AppliedJob', appliedJobSchema);
  