import path from 'node:path';
import {checkCssModules} from './lib/css-module-compiler.mjs';
const started=performance.now();
const sourceDirectory=path.resolve(process.argv[2]||'src');
const result=await checkCssModules({sourceDirectory});
console.log(`Production CSS Modules check passed: ${result.count} files (${Math.round(performance.now()-started)} ms).`);
