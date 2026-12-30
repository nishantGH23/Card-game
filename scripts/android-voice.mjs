// The generated android/ project is gitignored. Restore the local plugin on sync.
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
const main = "android/app/src/main";
const java = main + "/java/com/animeclash/arena";
copyFileSync("native/BattleSpeech.java", java + "/BattleSpeech.java");
const manifest = main + "/AndroidManifest.xml";
let xml = readFileSync(manifest, "utf8");
if (!xml.includes("android.permission.RECORD_AUDIO")) {
  xml = xml.replace("</manifest>", '    <uses-permission android:name="android.permission.RECORD_AUDIO" />\n</manifest>');
}
if (!xml.includes("android.speech.RecognitionService")) {
  xml = xml.replace("</manifest>", `    <queries>
        <intent><action android:name="android.speech.RecognitionService" /></intent>
    </queries>
</manifest>`);
}
writeFileSync(manifest, xml);
const activity = java + "/MainActivity.java";
const source = readFileSync(activity, "utf8");
if (!source.includes("registerPlugin(BattleSpeech.class)")) {
  const updated = source.replace(/extends BridgeActivity\s*{\s*}/, `extends BridgeActivity {
    @Override protected void onCreate(android.os.Bundle state) {
        registerPlugin(BattleSpeech.class);
        super.onCreate(state);
    }
}`);
  if (source === updated) throw Error("Register BattleSpeech in the customized MainActivity before super.onCreate.");
  writeFileSync(activity, updated);
}
