const { Schema, model } = require("mongoose");
const toJSON = require("./toJSON");

// Rider _id is the same as the rider's User _id.
// So the id in the JWT and in /api/riders/:id is one value.
// Live location and "last seen" live in Redis, not here.
const riderSchema = new Schema(
  {
    _id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    capacity: { type: Number, required: true, default: 2, min: 1 },
    // pending offers + active orders
    load: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true }
);

toJSON(riderSchema);

module.exports = model("Rider", riderSchema);
