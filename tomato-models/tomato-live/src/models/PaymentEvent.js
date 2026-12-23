const { Schema, model } = require("mongoose");
const toJSON = require("./toJSON");

// One row per webhook event. The unique eventId blocks replays.
const paymentEventSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

toJSON(paymentEventSchema);

module.exports = model("PaymentEvent", paymentEventSchema);
