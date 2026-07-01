const cloudbase = require("@cloudbase/node-sdk");
const { createAssetsListAssetsMain } = require("./businessFunctions");

const app = cloudbase.init({ env: cloudbase.SYMBOL_CURRENT_ENV });
const db = app.database();

exports.main = function main(event = {}, context = {}) {
  const handler = createAssetsListAssetsMain({
    db,
    now: () => new Date(),
    getCloudBaseContext: () => context,
  });

  return handler(event);
};
