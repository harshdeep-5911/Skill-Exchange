import mongoose from "mongoose";

// Connects to MongoDB using MONGO_URI from backend/.env.
// Exits the process if the database can't be reached, since the API can't work without it.
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB Connected Successfully");
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    console.error("Is MongoDB running, and is MONGO_URI in backend/.env correct?");
    process.exit(1);
  }
};

export default connectDB;
