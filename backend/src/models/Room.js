const mongoose = require("mongoose");

const RoomSchema = new mongoose.Schema({
  number: { type: String, required: true, unique: true },
  type: { type: String, default: "Standard" },
  price: { type: Number, required: true },
  description: { type: String }
}, { timestamps: true });

module.exports = mongoose.model("Room", RoomSchema);
