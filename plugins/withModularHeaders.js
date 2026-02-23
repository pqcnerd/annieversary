const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

module.exports = function withModularHeaders(config) {
  return withDangerousMod(config, [
    "ios",
    async (config) => {
      const podfilePath = path.join(
        config.modRequest.platformProjectRoot,
        "Podfile"
      );
      let contents = fs.readFileSync(podfilePath, "utf-8");

      // Add RNFirebase static framework flag at the very top
      if (!contents.includes("$RNFirebaseAsStaticFramework")) {
        contents = "$RNFirebaseAsStaticFramework = true\n" + contents;
      }

      const additions = [];
      if (!contents.includes("use_frameworks!")) {
        additions.push("use_frameworks! :linkage => :static");
      }
      if (!contents.includes("use_modular_headers!")) {
        additions.push("use_modular_headers!");
      }

      if (additions.length > 0) {
        contents = contents.replace(
          /platform :ios.*\n/,
          (match) => match + additions.join("\n") + "\n"
        );
      }

      if (!contents.includes("Wnon-modular-include-in-framework-module")) {
        contents = contents.replace(
          /post_install do \|installer\|/,
          `post_install do |installer|\n    installer.pods_project.targets.each do |target|\n      target.build_configurations.each do |config|\n        config.build_settings['OTHER_CFLAGS'] ||= ['$(inherited)']\n        config.build_settings['OTHER_CFLAGS'] << '-Wno-non-modular-include-in-framework-module'\n      end\n    end`
        );
      }

      fs.writeFileSync(podfilePath, contents);
      return config;
    },
  ]);
};
