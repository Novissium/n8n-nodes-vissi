const fs = require('fs');
const path = require('path');

// Copies the node icons and codex files next to the compiled nodes.
for (const file of fs.readdirSync('nodes/Vissi')) {
	if (file.endsWith('.svg') || file.endsWith('.png') || file.endsWith('.node.json')) {
		fs.mkdirSync('dist/nodes/Vissi', { recursive: true });
		fs.copyFileSync(path.join('nodes/Vissi', file), path.join('dist/nodes/Vissi', file));
	}
}
