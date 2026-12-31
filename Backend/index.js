require("dotenv").config();
require("./tracing"); // before the libraries it measures
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const mongoose = require("mongoose");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");
require("./db");
const Interview = require("./interview");
const Job = require("./jobmodel");
const Employer = require("./employermodel");
const Seeker = require("./Seeker");
const AppliedJob = require("./appliedJobModel");

// Security Packages
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const hpp = require('hpp');
const bcrypt = require('bcryptjs');
const { adminLogin, createToken, readToken, requireRole } = require('./middleware/auth');

const compression = require('compression');

const app = express();
// The host's proxy passes on each visitor's address; without this everyone shares one rate limit
app.set('trust proxy', 1);
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["https://job-portal07-l6kl.vercel.app", "http://localhost:5173", "http://localhost:5174", "http://localhost:3000"],
    methods: ["GET", "POST", "PUT", "DELETE"]
  }
});

// With several instances, Redis passes live updates to whichever one a person is connected to
const { redis } = require('./cache');
if (redis) {
  const subscriber = redis.duplicate();
  subscriber.on('error', (err) => console.error('Redis subscriber:', err.message));
  subscriber.connect().catch(() => {});
  io.adapter(require('@socket.io/redis-adapter').createAdapter(redis, subscriber));
}

// Only signed-in people connect, and each one hears about their own activity
io.use(async (socket, next) => {
  try {
    const user = await readToken(socket.handshake.auth?.token);
    if (!["seeker", "employer"].includes(user?.role)) return next(new Error("Sign-in required"));
    socket.join(`${user.role}:${user.email}`);
    next();
  } catch (err) {
    next(err);
  }
});

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);
  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

const { notify, router: notificationRoutes } = require('./notifications')(io);

const STATUS_NEWS = {
  shortlisted: (job) => `You're on the shortlist for ${job.title} at ${job.company}`,
  'interview scheduled': (job) => `Interview details for ${job.title} at ${job.company}`,
  hired: (job) => `You got the job: ${job.title} at ${job.company}`,
  rejected: (job) => `${job.company} didn't select you for ${job.title}`,
};
/** Refreshes the applicant's open pages and leaves a notification. */
const notifySeeker = async (update) => {
  io.to(`seeker:${update.email}`).emit('application-updated', update);
  const news = STATUS_NEWS[update.status];
  const job = news && await Job.findById(update.jobId).select('title company').lean().catch(() => null);
  if (job) notify('seeker', update.email, news(job), '/ap');
};

// Employers can only manage jobs they posted themselves
const ownsJob = (user, jobId) => Job.exists({ _id: String(jobId), postedBy: user.email });
const { router: jobListRoutes, openJobs, isOpen } = require('./jobList');
const { forget } = require('./cache');
const cleanDeadline = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '');
const NOT_YOURS = { error: "This job isn't yours to manage" };
const port = process.env.PORT || 5005;

const upload = multer({ storage: multer.memoryStorage() });

app.use('/uploads/resumes', express.static(path.join(__dirname, 'uploads/resumes')));
app.use(compression()); // Brotli, or gzip for older clients
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors({
  origin: ["https://job-portal07-l6kl.vercel.app", "http://localhost:5173", "http://localhost:5174", "http://localhost:3000"]
}));

// Global Security Middlewares
app.use(helmet());
app.use(hpp());

// Global Rate Limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: "Too many requests from this IP, please try again later."
});
// Names requests that take over a second, so slow ones show up in the log without tracing
app.use((req, res, next) => {
  const start = performance.now();
  res.on('finish', () => {
    const ms = Math.round(performance.now() - start);
    if (ms > 1000) console.warn(`Slow request: ${req.method} ${req.baseUrl}${req.path} ${res.statusCode} ${ms}ms`);
  });
  next();
});

// For load balancers and uptime checks
app.get('/healthz', (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});

app.use('/api', globalLimiter);

// Strict Rate Limiting for Auth Routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true, // only failed attempts count
  message: "Too many login attempts, please try again after 15 minutes."
});

// Visitors can use the assistant without an account, so cap what one address can spend
const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { error: "Too many messages. Please try again in a few minutes." }
});
app.use('/api/ai/chat', chatLimiter);

// Mount AI Routes
const aiRoutes = require('./aiRoutes');
// Visitors may use the assistant chat; every other AI tool needs an account
app.use('/api/ai', (req, res, next) => (['/chat', '/chat/stream'].includes(req.path) ? next() : requireRole('seeker', 'employer', 'admin')(req, res, next)), aiRoutes);

const vitals = require('./vitals');
app.post('/api/vitals', vitals.collect);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages', require('./messages')(io));
const { enqueue, handle } = require('./tasks');
const jobAlerts = require('./alerts')({ enqueue });
handle('job-alerts', async ({ jobId }) => jobAlerts.announce(await Job.findById(jobId).lean()));
handle('notify', ({ role, email, text, link }) => notify(role, email, text, link));
app.use('/api/alerts', jobAlerts.router);

/* --------------------------- SEEKER ROUTES --------------------------- */
app.post('/api/seeker/register', upload.single('resume'), authLimiter, async (req, res) => {
  const { name, email, password, age, location, linkedin, bio } = req.body;
  try {
    const existing = await Seeker.findOne({ email });
    if (existing) return res.status(400).json({ error: "Email already used" });
    if (!req.file) return res.status(400).json({ error: "Resume is required" });

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newSeeker = new Seeker({
      name, email, password: hashedPassword, age, location, linkedin, bio,
      resume: {
        data: req.file.buffer,
        contentType: req.file.mimetype,
        fileName: req.file.originalname,
      }
    });

    await newSeeker.save();
    res.status(201).json({ message: "Registered successfully", email: newSeeker.email, token: await createToken("seeker", newSeeker.email) });
  } catch (err) {
    res.status(500).json({ error: "Registration failed" });
  }
});

app.post('/api/seeker/login', authLimiter, async (req, res) => {
  const { email, password } = req.body;
  try {
    const seeker = await Seeker.findOne({ email });
    if (!seeker) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const isMatch = await bcrypt.compare(password, seeker.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    res.status(200).json({ message: "Login successful", email: seeker.email, token: await createToken("seeker", seeker.email) });
  } catch (err) {
    res.status(500).json({ error: "Login failed" });
  }
});

const sendResume = async (res, email) => {
  const seeker = await Seeker.findOne({ email }).select('resume');
  if (!seeker?.resume?.data?.length) return res.status(404).json({ error: "No resume on file" });
  res.set({ 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment', 'Cache-Control': 'private, no-store' });
  res.send(seeker.resume.data);
};

app.get('/api/seeker/resume', requireRole('seeker'), async (req, res) => {
  try {
    await sendResume(res, req.user.email);
  } catch (err) {
    res.status(500).json({ error: "Failed to load the resume" });
  }
});

// The resume file has its own address above; ?light=1 leaves out the photo too
app.get('/api/seeker/profile', requireRole('seeker'), async (req, res) => {
  const { email } = req.user;

  try {
    const seeker = await Seeker.findOne({ email }).select(`name email age location linkedin bio resume.fileName resume.contentType${req.query.light ? '' : ' profilePhoto'}`);
    if (!seeker) return res.status(404).json({ error: "User not found" });

    res.status(200).json({
      name: seeker.name,
      email: seeker.email,
      age: seeker.age,
      location: seeker.location,
      linkedin: seeker.linkedin,
      bio: seeker.bio,
      profilePhoto: seeker.profilePhoto && seeker.profilePhoto.data ? {
        data: seeker.profilePhoto.data.toString('base64'),
        contentType: seeker.profilePhoto.contentType
      } : null,
      resume: seeker.resume?.fileName ? {
        contentType: seeker.resume.contentType,
        fileName: seeker.resume.fileName,
      } : null,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

app.put('/api/seeker/profile', requireRole('seeker'), upload.fields([{ name: 'resume', maxCount: 1 }, { name: 'profilePhoto', maxCount: 1 }]), async (req, res) => {
  const { email } = req.user;
  const { name, age, location, linkedin, bio } = req.body;

  try {
    const updateData = { name, age, location, linkedin, bio };
    if (req.files && req.files['resume']) {
      updateData.resume = {
        data: req.files['resume'][0].buffer,
        contentType: req.files['resume'][0].mimetype,
        fileName: req.files['resume'][0].originalname,
      };
    }
    if (req.files && req.files['profilePhoto']) {
      updateData.profilePhoto = {
        data: req.files['profilePhoto'][0].buffer,
        contentType: req.files['profilePhoto'][0].mimetype,
      };
    }

    const updated = await Seeker.findOneAndUpdate({ email }, updateData, { new: true }).select('-password -aiMatches -resume.data -profilePhoto');
    if (!updated) return res.status(404).json({ error: "User not found" });

    res.status(200).json({ message: "Profile updated", seeker: updated });
  } catch (err) {
    res.status(500).json({ error: "Failed to update profile" });
  }
});

app.get('/api/seeker/activity-radar', requireRole('seeker'), async (req, res) => {
  const { email } = req.user;

  try {
    const seeker = await Seeker.findOne({ email });
    const appliedJobs = await AppliedJob.find({ userEmail: email }).sort({ appliedAt: -1 }).limit(3);
    const interviews = await Interview.find({ seekerEmail: email }).sort({ scheduledAt: -1 }).limit(2);

    let activities = [];

    if (interviews && interviews.length > 0) {
      activities.push(`Interview updated! Check your calendar.`);
    }
    
    if (appliedJobs && appliedJobs.length > 0) {
      activities.push(`Your application to ${appliedJobs[0].company || 'a top company'} is active.`);
      activities.push(`A recruiter from ${appliedJobs[0].company || 'a top company'} reviewed your profile.`);
    }

    if (seeker && seeker.bio) {
      const skills = seeker.bio.split(' ').filter(word => word.length > 3).slice(0, 2);
      if (skills.length > 0) {
        activities.push(`Your skill '${skills[0]}' is in high demand this week.`);
      }
    }

    // Mix in some dynamic mock based on real profile data
    const location = seeker?.location || "your area";
    activities.push(`Companies in ${location} are actively hiring.`);
    activities.push(`Your resume ranks in the top 5% for your skills this week.`);

    // Remove duplicates
    activities = [...new Set(activities)];

    res.json(activities);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to generate activity radar" });
  }
});

/* --------------------------- EMPLOYER ROUTES --------------------------- */
app.post('/api/employer/register', authLimiter, async (req, res) => {
  const { email, password, company } = req.body;
  try {
    const existing = await Employer.findOne({ email });
    if (existing) return res.status(400).json({ error: "Email already used" });

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const employer = new Employer({ company, email, password: hashedPassword });
    await employer.save();

    res.status(201).json({
      message: "Registered successfully",
      token: await createToken("employer", employer.email),
      employer: {
        id: employer._id,
        email: employer.email,
        company: employer.company,
      },
    });
  } catch (err) {
    res.status(500).json({ error: "Registration failed" });
  }
});

app.post('/api/employer/login', authLimiter, async (req, res) => {
  const { email, password } = req.body;
  try {
    const employer = await Employer.findOne({ email });
    if (!employer) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    const isMatch = await bcrypt.compare(password, employer.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }
    res.status(200).json({
      message: "Login successful",
      token: await createToken("employer", employer.email),
      employer: {
        id: employer._id,
        email: employer.email,
        company: employer.company,
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Login failed" });
  }
});

/* ----------------------------- JOB ROUTES ------------------------------ */
app.use('/api/jobs', jobListRoutes);

app.get("/api/jobs/employer-jobs", requireRole('employer'), async (req, res) => {
  const { email } = req.user;

  try {
    const jobs = await Job.find({ postedBy: email }).sort({ createdAt: -1 }).lean();
    const counts = await AppliedJob.aggregate([
      { $match: { jobId: { $in: jobs.map((job) => job._id) } } },
      { $group: { _id: "$jobId", count: { $sum: 1 } } },
    ]);
    const countOf = Object.fromEntries(counts.map((c) => [c._id, c.count]));

    res.status(200).json(jobs.map((job) => ({ ...job, applicationsCount: countOf[job._id] || 0 })));
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch jobs" });
  }
});

app.post('/api/jobs', requireRole('employer'), async (req, res) => {
  const { title, company, location, type, salary, description, deadline } = req.body;

  try {
    const newJob = await Job.create({ title, company, location, type, salary, description, deadline: cleanDeadline(deadline), postedBy: req.user.email });
    await forget('jobs');
    res.status(201).json(newJob);
    enqueue('job-alerts', { jobId: String(newJob._id) }).catch((err) => console.error('Job alerts not queued:', err));
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/jobs', async (req, res) => {
  try {
    const jobs = await Job.find(openJobs());
    res.status(200).json(jobs);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.put('/api/jobs/:id', requireRole('employer', 'admin'), async (req, res) => {
  // postedBy is left out so a job can't be moved to another account
  const { title, company, location, type, salary, description, deadline } = req.body;
  try {
    if (req.user.role !== 'admin' && !(await ownsJob(req.user, req.params.id))) return res.status(403).json(NOT_YOURS);
    const updated = await Job.findByIdAndUpdate(req.params.id, { title, company, location, type, salary, description, ...(deadline !== undefined && { deadline: cleanDeadline(deadline) }), ...(salary !== undefined && { salaryMin: Job.salaryNumber(salary) }) }, { new: true });
    await forget('jobs');
    res.json(updated);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.put('/api/jobs/:id/closed', requireRole('employer'), async (req, res) => {
  try {
    if (!(await ownsJob(req.user, req.params.id))) return res.status(403).json(NOT_YOURS);
    const closed = req.body.closed === true;
    const job = await Job.findById(req.params.id);
    job.closed = closed;
    // Reopening after the deadline would leave the job hidden, so the old date goes
    if (!closed && !isOpen(job)) job.deadline = '';
    await job.save();
    await forget('jobs');
    res.json(job);
  } catch (error) {
    res.status(500).json({ error: "Failed to update the job" });
  }
});

app.post('/api/jobs/:id/view', async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Job.updateOne({ _id: req.params.id }, { $inc: { views: 1 } }, { timestamps: false });
  res.status(204).end();
});

app.delete('/api/jobs/:id', requireRole('employer', 'admin'), async (req, res) => {
  try {
    if (req.user.role !== 'admin' && !(await ownsJob(req.user, req.params.id))) return res.status(403).json(NOT_YOURS);
    await Job.findByIdAndDelete(req.params.id);
    await forget('jobs');
    res.send("Job deleted successfully!");
  } catch (error) {
    res.status(500).send(error.message);
  }
});

app.get('/api/jobs/:id', async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: 'Not found' });
    res.json(job);
  } catch (err) {
    res.status(500).json({ error: 'Invalid job ID' });
  }
});

/* --------------------------- APPLICATION ROUTES ------------------------- */
app.post("/api/apply", requireRole('seeker'), async (req, res) => {
  const { jobId, coverNote } = req.body;
  const userEmail = req.user.email;
  if (!jobId) return res.status(400).json({ error: "Missing jobId" });

  try {
    const job = await Job.findById(String(jobId));
    if (!job) return res.status(404).json({ error: "Job not found" });
    if (!isOpen(job)) return res.status(410).json({ error: "This job is no longer taking applications" });
    const exists = await AppliedJob.findOne({ jobId, userEmail });
    if (exists) return res.status(409).json({ message: "Already applied" });

    const newApp = await AppliedJob.create({ jobId, userEmail, status: "applied", coverNote: String(coverNote || "").slice(0, 6000) });
    res.status(201).json({ message: "Application successful", newApp });
    const seeker = await Seeker.findOne({ email: userEmail }).select("name").lean();
    notify("employer", job.postedBy, `${seeker?.name || userEmail} applied for ${job.title}`, `/applicant/${job._id}`);
  } catch (err) {
    res.status(500).json({ error: "Apply failed" });
  }
});

app.delete("/api/withdraw-application", requireRole('seeker'), async (req, res) => {
  const { jobId } = req.body;
  const { email } = req.user;

  if (!jobId) {
    return res.status(400).json({ error: "Missing jobId" });
  }

  try {
    const deleted = await AppliedJob.findOneAndDelete({ jobId: String(jobId), userEmail: String(email) });

    if (!deleted) {
      return res.status(404).json({ error: "Application not found" });
    }

    res.status(200).json({ message: "Application withdrawn and deleted from DB" });
  } catch (err) {
    console.error("Withdraw delete error:", err);
    res.status(500).json({ error: "Failed to withdraw application" });
  }
});


app.get("/api/applied-jobs", requireRole('seeker'), async (req, res) => {
  const { email } = req.user;

  try {
    const appliedJobs = await AppliedJob.find({ userEmail: email }).select("-rating -notes -coverNote").populate("jobId", "-description -postedBy").lean();

    const jobs = appliedJobs
      .filter(item => item.jobId)
     .map(item => ({
      ...item.jobId,
      status: item.status || "applied",
      appliedAt: item.appliedAt,
      interviewDetails: item.interviewDetails || null,
    }));

    res.json(jobs);
  } catch (err) {
    res.status(500).json({ error: "Fetching failed" });
  }
});

app.put("/api/applicant/status", requireRole('employer'), async (req, res) => {
  const { jobId, email, status } = req.body;
  if (!jobId || !email || !status) return res.status(400).json({ error: "Missing jobId, email, or status" });
  if (!["applied", ...Object.keys(STATUS_NEWS)].includes(status)) return res.status(400).json({ error: "Unknown status" });

  try {
    if (!(await ownsJob(req.user, jobId))) return res.status(403).json(NOT_YOURS);
    const updated = await AppliedJob.findOneAndUpdate(
      { jobId: String(jobId), userEmail: String(email) },
      { status },
      { new: true }
    ).populate('jobId');
    if (!updated) return res.status(404).json({ error: "Application not found" });

    // Emit live update
    notifySeeker({ email, jobId, status });

    res.json({ message: "Status updated", application: updated });
  } catch (err) {
    res.status(500).json({ error: "Failed to update status" });
  }
});

// Private rating and notes about an applicant
app.put("/api/applicant/review", requireRole('employer'), async (req, res) => {
  const { jobId, email, rating, notes } = req.body;
  if (!jobId || !email) return res.status(400).json({ error: "Missing jobId or email" });

  try {
    if (!(await ownsJob(req.user, jobId))) return res.status(403).json(NOT_YOURS);
    const updated = await AppliedJob.findOneAndUpdate(
      { jobId: String(jobId), userEmail: String(email) },
      { rating: Math.min(5, Math.max(0, Math.round(Number(rating)) || 0)), notes: String(notes || "").slice(0, 4000) },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: "Application not found" });
    res.json({ rating: updated.rating, notes: updated.notes });
  } catch (err) {
    res.status(500).json({ error: "Failed to save the review" });
  }
});

app.get("/api/applicant", requireRole('employer'), async (req, res) => {
  const { jobId } = req.query;
  if (!jobId) return res.status(400).json({ error: "Missing jobId" });

  try {
    if (!(await ownsJob(req.user, jobId))) return res.status(403).json(NOT_YOURS);
    const applications = await AppliedJob.find({ jobId: String(jobId) }).lean();
    // One query for everyone, without the files themselves
    const seekers = await Seeker.find({ email: { $in: applications.map((app) => app.userEmail) } })
      .select("name email age location linkedin bio resume.fileName").lean();
    const seekerOf = new Map(seekers.map((seeker) => [seeker.email, seeker]));
    const applicants = applications.map((app) => {
        const seeker = seekerOf.get(app.userEmail);
        if (!seeker) return null;

        return {
          name: seeker.name,
          email: seeker.email,
          age: seeker.age,
          location: seeker.location,
          linkedin: seeker.linkedin,
          bio: seeker.bio,
          resumeName: seeker.resume?.fileName,
          appliedAt: app.appliedAt,
          status: app.status || "applied",
          coverNote: app.coverNote,
          rating: app.rating || 0,
          notes: app.notes || ""
        };
    });

    res.json(applicants.filter(Boolean));
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// An applicant's resume file, fetched when the employer opens it
app.get("/api/applicant/resume", requireRole('employer'), async (req, res) => {
  const { jobId, email } = req.query;
  if (!jobId || !email) return res.status(400).json({ error: "Missing jobId or email" });

  try {
    if (!(await ownsJob(req.user, jobId))) return res.status(403).json(NOT_YOURS);
    if (!(await AppliedJob.exists({ jobId: String(jobId), userEmail: String(email) }))) return res.status(404).json({ error: "Application not found" });
    await sendResume(res, String(email));
  } catch (err) {
    res.status(500).json({ error: "Failed to load the resume" });
  }
});

app.delete("/api/applicant", requireRole('employer'), async (req, res) => {
  const { jobId, email } = req.query;
  if (!jobId || !email) return res.status(400).json({ error: "Missing jobId or email" });

  try {
    if (!(await ownsJob(req.user, jobId))) return res.status(403).json(NOT_YOURS);
    const updated = await AppliedJob.findOneAndUpdate(
      { jobId: String(jobId), userEmail: String(email) },
      { status: "rejected" },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: "Application not found" });

    // Emit live update
    notifySeeker({ email, jobId, status: "rejected" });

    res.json({ message: "Applicant rejected", application: updated });
  } catch (err) {
    res.status(500).json({ error: "Failed to reject applicant" });
  }
});

app.get("/api/stats/interview-count", requireRole('employer'), async (req, res) => {
  const { email } = req.user;

  try {
    const jobIds = await Job.find({ postedBy: email }).distinct("_id");
    const count = await AppliedJob.countDocuments({ jobId: { $in: jobIds }, status: "interview scheduled" });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch count" });
  }
});

app.get("/api/employer/dashboard-data", requireRole('employer'), async (req, res) => {
  const { email } = req.user;

  try {
    const jobs = await Job.find({ postedBy: email }).select('-description').sort({ createdAt: -1 }).lean();
    const jobIds = jobs.map(j => j._id);
    
    const applications = await AppliedJob.find({ jobId: { $in: jobIds } }).select('-coverNote').sort({ appliedAt: -1 }).populate('jobId', 'title').lean();
    
    // Bulk fetch seeker info to avoid N+1 queries
    const uniqueEmails = [...new Set(applications.map(app => app.userEmail))];
    const seekers = await Seeker.find({ email: { $in: uniqueEmails } }).select('email name').lean();
    const seekerMap = seekers.reduce((map, seeker) => {
      map[seeker.email] = seeker.name;
      return map;
    }, {});

    const enrichedApplications = applications.map((app) => ({
      ...app,
      jobTitle: app.jobId?.title,
      seekerName: seekerMap[app.userEmail] || 'Unknown',
      seekerEmail: app.userEmail
    }));

    res.json({
      jobs,
      applications: enrichedApplications
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch dashboard data" });
  }
});

/* ---------------------- EMPLOYER PROFILE ---------------------- */
app.get("/api/employer/profile", requireRole('employer'), async (req, res) => {
  const { email } = req.user;

  try {
    const employer = await Employer.findOne({ email });
    if (!employer) return res.status(404).json({ error: "Not found" });

    res.status(200).json({
      name: employer.email.split("@")[0],
      company: employer.company,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch employer" });
  }
});

/* --------------------------- INTERVIEW ROUTES --------------------------- */

// Create interview and update applicant status
app.post('/api/interviews', requireRole('employer'), async (req, res) => {
  const { jobId, seekerEmail, interviewDate, interviewTime, mode, link, message } = req.body;

  if (!jobId || !seekerEmail || !interviewDate || !interviewTime || !mode) {
    return res.status(400).json({ error: "Missing required interview fields" });
  }

  try {
    if (!(await ownsJob(req.user, jobId))) return res.status(403).json(NOT_YOURS);
    if (!(await AppliedJob.exists({ jobId: String(jobId), userEmail: String(seekerEmail) }))) return res.status(404).json({ error: "Application not found" });
    const interview = new Interview({
      jobId,
      seekerEmail,
      interviewDate,
      interviewTime,
      mode,
      link,
      message,
    });
    await interview.save();

    // Update application status
    await AppliedJob.findOneAndUpdate(
      { jobId, userEmail: seekerEmail },
      { status: "interview scheduled" }
    );

    // Emit live update
    notifySeeker({ email: seekerEmail, jobId, status: "interview scheduled", interview });

    res.status(201).json({ message: "Interview scheduled", interview });
  } catch (err) {
    res.status(500).json({ error: "Failed to schedule interview", details: err.message });
  }
});

// Update interview
app.put('/api/interviews/:id', requireRole('employer'), async (req, res) => {
  const { id } = req.params;
  const { interviewDate, interviewTime, mode, link, message } = req.body;

  try {
    const existing = await Interview.findById(id);
    if (!existing) return res.status(404).json({ error: "Interview not found" });
    if (!(await ownsJob(req.user, existing.jobId))) return res.status(403).json(NOT_YOURS);
    const updated = await Interview.findByIdAndUpdate(
      id,
      { interviewDate, interviewTime, mode, link, message },
      { new: true }
    );

    // Emit live update
    notifySeeker({ email: updated.seekerEmail, jobId: updated.jobId, status: "interview scheduled", interview: updated });

    res.json({ message: "Interview updated", interview: updated });
  } catch (err) {
    res.status(500).json({ error: "Failed to update interview", details: err.message });
  }
});

// Get interviews for a specific seeker (used in AppliedJobs)
app.get('/api/interviews', requireRole('seeker'), async (req, res) => {
  const { email } = req.user;

  try {
    const interviews = await Interview.find({ seekerEmail: email }).populate("jobId", "title company location").lean();
    res.json(interviews);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch interviews", details: err.message });
  }
});

// Get interviews for a specific job (used in ApplicantListPage)
app.get('/api/interviews/job/:jobId', requireRole('employer'), async (req, res) => {
  const { jobId } = req.params;
  if (!jobId) return res.status(400).json({ error: "Job ID required" });

  try {
    if (!(await ownsJob(req.user, jobId))) return res.status(403).json(NOT_YOURS);
    const interviews = await Interview.find({ jobId }).lean();
    res.json(interviews);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch job-specific interviews", details: err.message });
  }
});

/* ---------------------- ADMIN ROUTES (from second code) ---------------------- */

// ✅ Admin Login
app.post('/api/admin/login', authLimiter, adminLogin);

// Everything under /api/admin from here on needs a signed-in admin
app.use('/api/admin', requireRole('admin'));

app.get('/api/admin/vitals', vitals.report);

// ✅ Admin - Get all users
app.get('/api/admin/users', async (req, res) => {
  try {
    const [employers, seekers] = await Promise.all([
      Employer.find().select("email company").lean(),
      Seeker.find().select("name email").lean(),
    ]);

    const users = [
      ...employers.map(e => ({
        name: e.company,
        email: e.email,
        type: "Employer",
        status: "Active"
      })),
      ...seekers.map(s => ({
        name: s.name,
        email: s.email,
        type: "Job Seeker",
        status: "Active"
      }))
    ];

    res.json(users);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// ✅ Admin - Delete user
app.delete("/api/admin/users/:email", async (req, res) => {
  const { email } = req.params;
  try {
    const employer = await Employer.findOneAndDelete({ email });
    const seeker = await Seeker.findOneAndDelete({ email });

    if (!employer && !seeker) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ message: "User deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Delete failed" });
  }
});

// ✅ Admin - Get all job posts
app.get("/api/admin/jobs", async (req, res) => {
  try {
    const jobs = await Job.find().select("title company createdAt postedAt closed deadline").sort({ createdAt: -1 }).lean();
    res.json(jobs.map(job => ({ ...job, id: job._id, status: isOpen(job) ? "Active" : "Closed" })));
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch jobs" });
  }
});

// ✅ Admin - Delete job
app.delete("/api/admin/jobs/:id", async (req, res) => {
  try {
    const deleted = await Job.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Job not found" });
    await forget('jobs');
    res.json({ message: "Job deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: "Delete failed" });
  }
});

/* ---------------------- ROOT ---------------------- */
app.get("/", (req, res) => {
  res.send("API is running...");
});

// ✅ Global Error Handler (Crash Protection)
app.use((err, req, res, next) => {
  console.error("Unhandled Express Error:", err);
  res.status(500).json({ error: "An unexpected internal server error occurred." });
});

// ✅ Process-Level Crash Protection
process.on("uncaughtException", (err) => {
  console.error("CRITICAL: Uncaught Exception:", err);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("CRITICAL: Unhandled Rejection at:", promise, "reason:", reason);
});

// On a deploy the host asks this instance to stop: finish what's running, then leave
process.once("SIGTERM", () => {
  io.close();
  server.close(() => mongoose.disconnect().finally(() => process.exit(0)));
  setTimeout(() => process.exit(0), 10000).unref();
});

server.listen(port, () => {
  console.log(`✅ Server running at http://localhost:${port}`);
});
