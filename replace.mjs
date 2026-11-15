import fs from 'fs';
import path from 'path';

function replaceInDir(dir) {
    if (!fs.existsSync(dir) || dir.includes('node_modules')) return;
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            replaceInDir(fullPath);
        } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            content = content.replace(/text-sm/g, 'text-base');
            fs.writeFileSync(fullPath, content, 'utf8');
        }
    }
}
replaceInDir('./');
replaceInDir('./components');
replaceInDir('./src');




