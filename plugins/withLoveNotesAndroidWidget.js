const fs = require("fs");
const path = require("path");
const {
  withDangerousMod,
  withAndroidManifest,
  withMainApplication,
  AndroidConfig,
} = require("@expo/config-plugins");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFileSyncSafe(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function insertOnce(haystack, needle, insertAfter, insertion) {
  if (haystack.includes(needle)) return haystack;
  const idx = haystack.indexOf(insertAfter);
  if (idx === -1) return haystack;
  const afterIdx = idx + insertAfter.length;
  return haystack.slice(0, afterIdx) + insertion + haystack.slice(afterIdx);
}

function withLoveNotesAndroidWidget(config) {
  // 1) Copy widget + native module source + resources into generated android/ project.
  config = withDangerousMod(config, [
    "android",
    async (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const srcRoot = path.join(projectRoot, "native", "android", "widget");
      const dstJavaRoot = path.join(
        projectRoot,
        "android",
        "app",
        "src",
        "main",
        "java",
        "com",
        "lovenotes",
        "app",
        "widget"
      );
      const dstResRoot = path.join(projectRoot, "android", "app", "src", "main", "res");

      const ktFiles = [
        "LoveNotesWidget.kt",
        "LoveNotesWidgetModule.kt",
        "LoveNotesWidgetPackage.kt",
      ];
      for (const f of ktFiles) {
        copyFileSyncSafe(path.join(srcRoot, f), path.join(dstJavaRoot, f));
      }

      copyFileSyncSafe(
        path.join(srcRoot, "res", "layout", "lovenotes_widget_layout.xml"),
        path.join(dstResRoot, "layout", "lovenotes_widget_layout.xml")
      );
      copyFileSyncSafe(
        path.join(srcRoot, "res", "xml", "lovenotes_widget_info.xml"),
        path.join(dstResRoot, "xml", "lovenotes_widget_info.xml")
      );

      // Ensure widget description exists in strings.xml
      const stringsPath = path.join(dstResRoot, "values", "strings.xml");
      if (fs.existsSync(stringsPath)) {
        const xml = fs.readFileSync(stringsPath, "utf8");
        if (!xml.includes('name="widget_description"')) {
          const updated = xml.replace(
            "</resources>",
            '  <string name="widget_description">See drawings from your partner</string>\n</resources>'
          );
          fs.writeFileSync(stringsPath, updated);
        }
      }

      return cfg;
    },
  ]);

  // 2) Register AppWidgetProvider receiver in AndroidManifest.
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);

    app.receiver = app.receiver || [];
    const receiverName = "com.lovenotes.app.widget.LoveNotesWidget";
    const already = app.receiver.some((r) => r?.$?.["android:name"] === receiverName);
    if (!already) {
      app.receiver.push({
        $: {
          "android:name": receiverName,
          "android:exported": "true",
        },
        "intent-filter": [
          {
            action: [
              {
                $: { "android:name": "android.appwidget.action.APPWIDGET_UPDATE" },
              },
            ],
          },
        ],
        "meta-data": [
          {
            $: {
              "android:name": "android.appwidget.provider",
              "android:resource": "@xml/lovenotes_widget_info",
            },
          },
        ],
      });
    }

    return cfg;
  });

  // 3) Register the native module ReactPackage in MainApplication (Kotlin).
  config = withMainApplication(config, (cfg) => {
    let src = cfg.modResults.contents;

    src = insertOnce(
      src,
      "import com.lovenotes.app.widget.LoveNotesWidgetPackage",
      "import expo.modules.ReactNativeHostWrapper",
      "\nimport com.lovenotes.app.widget.LoveNotesWidgetPackage"
    );

    if (!src.includes("add(LoveNotesWidgetPackage())")) {
      src = src.replace(
        /PackageList\(this\)\.packages\.apply\s*\{\n([\s\S]*?)\}/m,
        (match) => {
          // Insert right after the opening `{`
          return match.replace("{\n", "{\n              add(LoveNotesWidgetPackage())\n");
        }
      );
    }

    cfg.modResults.contents = src;
    return cfg;
  });

  return config;
}

module.exports = withLoveNotesAndroidWidget;

