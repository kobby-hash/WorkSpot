import mongoose from "mongoose";
import { Space } from "./models/Space.js";
import "dotenv/config";
import connectDB from "./config/db.js";


const testSpace = new Space({
  name: "WorkSpot Test Cafe",
  description: "A quiet place for remote workers",
  category: "other",
  address: "Aba, Abia State, Nigeria",
  city: "Aba",
  neighborhood: "Aba Central",

  location: {
    type: "Point",
    coordinates: [ 5.1167,7.3667],
  },

  createdBy: new mongoose.Types.ObjectId(),

  amenities: {
    hasAC: true,
    hasSockets: true,
    hasQuietZone: true,
    hasMeetingCorners: false,
    hasBackupGen: true,
  },

  pricing: {
    model: "minimum_spend",
    amountNGN: 2500,
    notes: "Minimum purchase of food or drinks",
  },
});

try {
  await connectDB();
  const savedSpace = await testSpace.save();

  console.log("Workspace saved successfully");
  console.log(savedSpace);
} catch (error) {
  console.error("Saving failed:", error.message);
} finally {
  await mongoose.disconnect();
}