// Upstream 1.2.2 ships a v3 filename for its v4 CocoaPod. CocoaPods requires
// the podspec basename to match s.name. Repair deterministically after npm install.
const fs = require('fs');
const path = require('path');
const root = path.dirname(require.resolve('@scottjgilroy/react-native-vision-camera-v4-pose-detection/package.json'));
const old = path.join(root, 'react-native-vision-camera-v3-pose-detection.podspec');
const target = path.join(root, 'react-native-vision-camera-v4-pose-detection.podspec');
if (fs.existsSync(old)) fs.renameSync(old, target);

// This frame processor uses React-Core headers only. The old new-architecture
// stanza references RCT-Folly, which RN 0.81's prebuilt core no longer exposes.
let spec = fs.readFileSync(target, 'utf8');
spec = spec.replace(/  # Don't install[\s\S]*?  end\n/, '');
fs.writeFileSync(target, spec);
// Upstream's error path never leaves its dispatch group, hanging the camera
// frame processor forever after an ML Kit error.
for (const file of fs.readdirSync(path.join(root, 'ios')).filter(name => name.endsWith('.m'))) {
  const source = path.join(root, 'ios', file);
  const original = fs.readFileSync(source, 'utf8');
  fs.writeFileSync(source, original.replace('RCTResponseErrorBlock error;', 'dispatch_group_leave(dispatchGroup);'));
}
