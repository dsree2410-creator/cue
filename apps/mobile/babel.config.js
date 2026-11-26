const path = require("path");

// Expo Router looks for routes in `app/` at the project root by default;
// this repo keeps screens under `src/features` and routes thin under
// `src/app` (Section 4), so the root is redirected here before
// babel-preset-expo's router plugin reads it.
process.env.EXPO_ROUTER_APP_ROOT = path.resolve(__dirname, "src/app");

module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
  };
};
