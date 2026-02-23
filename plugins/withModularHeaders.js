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

      if (!contents.includes("use_modular_headers!")) {
        contents = contents.replace(
          /platform :ios.*\n/,
          (match) => match + "use_modular_headers!\n"
        );
      }

      // Suppress non-modular-include-in-framework-module for RN Firebase pods
      if (!contents.includes("Wnon-modular-include-in-framework-module")) {
        contents = contents.replace(
          /post_install do \|installer\|/,
          `post_install do |installer|\n    installer.pods_project.targets.each do |target|\n      target.build_configurations.each do |bc|\n        bc.build_settings['OTHER_CFLAGS'] ||= ['$(inherited)']\n        bc.build_settings['OTHER_CFLAGS'] << '-Wno-non-modular-include-in-framework-module'\n      end\n    end`
        );
      }

      fs.writeFileSync(podfilePath, contents);
      return config;
    },
  ]);
};
