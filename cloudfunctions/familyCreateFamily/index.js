const cloudbase = require("@cloudbase/node-sdk");
const { createFamilyCreateFamilyMain } = require("./businessFunctions");

const app = cloudbase.init({ env: cloudbase.SYMBOL_CURRENT_ENV });
const db = app.database();

exports.main = function main(event = {}, context = {}) {
  const handler = createFamilyCreateFamilyMain({
    db,
    now: () => new Date(),
    getCloudBaseContext: () => cloudbase.getCloudbaseContext(context),
  });

  return handler(event);
};
