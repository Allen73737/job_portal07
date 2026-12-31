const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema({
  title: { type: String, required: true },
  company: { type: String, required: true },
  location: { type: String, required: true },
  type: { type: String, required: true },
  salary: { type: String, required: true },
  description: { type: String, required: true },
  postedBy: { type: String, required: true }, // employer email
  postedAt: { type: Date, default: Date.now },
  closed: { type: Boolean, default: false },
  deadline: { type: String, default: '' }, // last day to apply, YYYY-MM-DD
  views: { type: Number, default: 0 },
  salaryMin: Number // first number in the salary text, for filtering and sorting
}, { timestamps: true }); // Enables createdAt and updatedAt

// First number in the text, so "5,00,000 - 8,00,000" counts as 5,00,000
jobSchema.statics.salaryNumber = (salary) => Number(String(salary ?? "").match(/\d[\d,]*/)?.[0].replace(/,/g, "") || 0);
jobSchema.pre("save", function () {
  if (this.isModified("salary")) this.salaryMin = this.constructor.salaryNumber(this.salary);
});
jobSchema.index({ postedAt: -1 });
jobSchema.index({ salaryMin: -1 });
jobSchema.index({ postedBy: 1, createdAt: -1 });

const Job = mongoose.model("Job", jobSchema);

// Jobs saved before salaryMin existed get it once, at start-up
mongoose.connection.once("open", async () => {
  try {
    const old = await Job.find({ salaryMin: null }).select("salary").lean();
    if (old.length) await Job.bulkWrite(old.map(({ _id, salary }) => ({ updateOne: { filter: { _id }, update: { $set: { salaryMin: Job.salaryNumber(salary) } }, timestamps: false } })));
  } catch (err) {
    console.error("Salary backfill failed:", err);
  }
});

module.exports = Job;
