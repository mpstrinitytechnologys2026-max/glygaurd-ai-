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
            
            // Remove heavy neo-brutalist borders
            content = content.replace(/border-[0-9]+ border-black/g, 'border border-slate-200 shadow-sm');
            content = content.replace(/border-4 border-black/g, 'border border-slate-200 shadow-sm');
            content = content.replace(/border-4 border-dashed border-black/g, 'border-2 border-dashed border-slate-300');
            content = content.replace(/border-4 border-[a-z-]+/g, 'border border-slate-100 shadow-sm');
            content = content.replace(/border-2 border-black/g, 'border border-slate-200');
            content = content.replace(/border border-black/g, 'border border-slate-200');
            content = content.replace(/border-b-4 border-black/g, 'border-b border-slate-200');
            content = content.replace(/border-b border-black/g, 'border-b border-slate-200');
            content = content.replace(/border-t border-black/g, 'border-t border-slate-200');
            content = content.replace(/border-b-4 border-[a-z-]+/g, 'border-b border-slate-200');
            content = content.replace(/border-t-8 border-black/g, 'border-t border-slate-200');
            content = content.replace(/border-t-8 border-[a-z-]+/g, 'border-t border-slate-200');
            content = content.replace(/border-4/g, 'border border-slate-200');
            
            // Fix heavy black backgrounds that were added
            content = content.replace(/bg-black text-white/g, 'bg-slate-900 text-white shadow-md');
            content = content.replace(/bg-black/g, 'bg-slate-900');
            
            // Keep fonts legible but not hyper-bold where not needed
            content = content.replace(/font-black text-black/g, 'font-bold text-slate-800');
            content = content.replace(/font-black/g, 'font-semibold');
            content = content.replace(/text-black/g, 'text-slate-800');

            fs.writeFileSync(fullPath, content, 'utf8');
        }
    }
}

replaceInDir('./src');
replaceInDir('./components');
