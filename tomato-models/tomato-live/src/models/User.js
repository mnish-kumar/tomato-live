const { Schema, model } = require("mongoose");
const location = require("./location");
const toJSON = require("./toJSON");

const ROLES = ["customer", "restaurant", "rider", "admin"];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, required: true },
    // only restaurants have a fixed location
    location: {
      type: location,
      required: function () {
        return this.role === "restaurant";
      },
    },
  },
  { timestamps: true }
);

toJSON(userSchema, ["passwordHash"]);

module.exports = model("User", userSchema);
module.exports.ROLES = ROLES;
