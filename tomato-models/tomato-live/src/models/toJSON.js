// Clean API output: `id` instead of `_id`, and no private fields.
module.exports = function toJSON(schema, hidden = []) {
  schema.set("toJSON", {
    versionKey: false,
    transform: (doc, ret) => {
      ret.id = String(ret._id);
      delete ret._id;
      hidden.forEach((field) => delete ret[field]);
      return ret;
    },
  });
};
