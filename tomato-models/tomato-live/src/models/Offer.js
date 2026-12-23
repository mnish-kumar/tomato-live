const { Schema, model } = require("mongoose");
const toJSON = require("./toJSON");

const OFFER_STATUS = ["PENDING", "ACCEPTED", "EXPIRED", "CANCELLED"];

const offerSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    riderId: { type: Schema.Types.ObjectId, ref: "Rider", required: true },
    status: { type: String, enum: OFFER_STATUS, default: "PENDING", required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// only ONE pending offer per order
offerSchema.index(
  { orderId: 1 },
  { unique: true, partialFilterExpression: { status: "PENDING" } }
);
// who was already offered this order
offerSchema.index({ orderId: 1, riderId: 1, createdAt: -1 });
// GET /api/riders/:id/offers
offerSchema.index({ riderId: 1, status: 1, expiresAt: 1 });
// sweeper: old pending offers
offerSchema.index({ status: 1, expiresAt: 1 });

toJSON(offerSchema);

module.exports = model("Offer", offerSchema);
module.exports.OFFER_STATUS = OFFER_STATUS;
