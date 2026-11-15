import fs from 'fs';
import path from 'path';

function processDir(dir) {
    if(!fs.existsSync(dir) || dir.includes('node_modules')) return;
    const files = fs.readdirSync(dir);
    for(const file of files) {
        const fullPath = path.join(dir, file);
        if(fs.statSync(fullPath).isDirectory()) {
            processDir(fullPath);
        } else if(fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            content = content.replace(/border-[0-9]+ border-black/g, 'border border-slate-200 shadow-sm');
            content = content.replace(/border-black/g, 'border-slate-200');
            content = content.replace(/border-(?:2|4|8) border-slate-200/g, 'border border-slate-200 shadow-sm');
            content = content.replace(/border-(?:2|4|8)/g, 'border border-slate-200 shadow-sm');
            content = content.replace(/font-black/g, 'font-bold');
            content = content.replace(/text-black/g, 'text-slate-800');
            content = content.replace(/bg-black/g, 'bg-slate-900');
            fs.writeFileSync(fullPath, content);
        }
    }
}

// Ensure we execute it for root level TSX too
processDir('.');
processDir('./components');
processDir('./src');
