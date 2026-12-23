const { Schema, model } = require("mongoose");
const location = require("./location");
const toJSON = require("./toJSON");

const ORDER_STATUS = ["PLACED", "ACCEPTED", "READY", "PICKED_UP", "DELIVERED", "CANCELLED"];
const PAYMENT_STATUS = ["PENDING", "PAID", "REFUND_DUE"];

const itemSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    qty: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

// Used for delay reasons and AI support answers
const historySchema = new Schema(
  {
    status: { type: String, enum: ORDER_STATUS, required: true },
    at: { type: Date, default: Date.now },
    by: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    restaurantId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    riderId: { type: Schema.Types.ObjectId, ref: "Rider", default: null },
    items: {
      type: [itemSchema],
      validate: [(items) => items.length > 0, "At least one item is required"],
    },
    total: { type: Number, required: true, min: 0 },
    dropLocation: { type: location, required: true },
    status: { type: String, enum: ORDER_STATUS, default: "PLACED", required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUS, default: "PENDING", required: true },
    idempotencyKey: { type: String, required: true },
    requestHash: { type: String, required: true },
    statusHistory: { type: [historySchema], default: [] },
  },
  { timestamps: true }
);

// same customer + same key = same order
orderSchema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });
// sweeper: READY orders without a rider
orderSchema.index({ status: 1, riderId: 1 });
// active orders of a rider
orderSchema.index({ riderId: 1, status: 1 });

toJSON(orderSchema, ["idempotencyKey", "requestHash"]);

module.exports = model("Order", orderSchema);
module.exports.ORDER_STATUS = ORDER_STATUS;
module.exports.PAYMENT_STATUS = PAYMENT_STATUS;
