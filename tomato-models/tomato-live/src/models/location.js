const { Schema } = require("mongoose");

// Redis GEO only accepts latitude up to about 85.05
module.exports = new Schema(
  {
    lat: { type: Number, required: true, min: -85, max: 85 },
    lng: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false }
);
