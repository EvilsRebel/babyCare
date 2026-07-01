const cloudbase = require("@cloudbase/node-sdk");
const { createEventsCreateAdjustmentMain } = require("./businessFunctions");

const app = cloudbase.init({ env: cloudbase.SYMBOL_CURRENT_ENV });
const db = app.database();

exports.main = function main(event = {}, context = {}) {
  const handler = createEventsCreateAdjustmentMain({
    db,
    now: () => new Date(),
    getCloudBaseContext: () => context,
  });

  return handler(event);
};
