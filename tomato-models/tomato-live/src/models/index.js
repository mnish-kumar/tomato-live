const User = require("./User");
const Rider = require("./Rider");
const Order = require("./Order");
const Offer = require("./Offer");
const PaymentEvent = require("./PaymentEvent");

// Call once after connecting, before the server takes requests.
// Unique indexes must exist, or duplicates can get in.
async function initModels() {
  await Promise.all([User, Rider, Order, Offer, PaymentEvent].map((m) => m.init()));
}

module.exports = { User, Rider, Order, Offer, PaymentEvent, initModels };
