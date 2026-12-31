const mongoose = require("mongoose");

// A few connections stay open, so requests don't wait for a new one
mongoose.connect(process.env.MONGO_URI, { maxPoolSize: 20, minPoolSize: 2, serverSelectionTimeoutMS: 10000 })
.then(() => {
    console.log("DB connected");
})
.catch((err) => {
    console.log(err);
});