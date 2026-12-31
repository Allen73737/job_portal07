const mongoose = require("mongoose");

// Mongoose reconnects by itself once connected, but the first connection has to be retried here.
// A few connections stay open, so requests don't wait for a new one.
async function connect() {
  try {
    await mongoose.connect(process.env.MONGO_URI, { maxPoolSize: 20, minPoolSize: 2, serverSelectionTimeoutMS: 10000 });
    console.log("DB connected");
  } catch (err) {
    console.error("DB connection failed, trying again in 5 seconds:", err.message);
    setTimeout(connect, 5000);
  }
}
connect();
