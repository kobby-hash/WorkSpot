import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import dns from "node:dns";

// Configure DNS to use Cloudflare
dns.setServers(["1.1.1.1"]);

// Load environment variables BEFORE importing application modules
dotenv.config({ path: "./backend/.env" });

// Import application modules after environment variables are loaded
const [
  { default: connectDB },
  { default: spaceRoutes },
  { default: authRoutes },
  { default: statusRoutes },
  { default: checkInRoutes },
  { default: userRoutes },
] = await Promise.all([
  import("./config/db.js"),
  import("./routes/spaceRoutes.js"),
  import("./routes/authRoutes.js"),
  import("./backend/routes/statusRoutes.js"),
  import("./backend/routes/checkInRoutes.js"),
  import("./backend/routes/userRoutes.js"),
]);

// Initialize Express
const app = express();

app.use(cors());
app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);

// Workspace routes
app.use("/api/spaces", spaceRoutes);

// Live status routes
app.use("/api/status", statusRoutes);

// Check-in routes
app.use("/api/checkins", checkInRoutes);

// User profile routes
app.use("/api/users", userRoutes);

// Test route
app.get("/", (req, res) => {
  res.send("Welcome to WorkSpot API!");
});

// Start server after connecting to MongoDB
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`WorkSpot server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
