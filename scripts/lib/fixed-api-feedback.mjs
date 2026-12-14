import {readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';

// Fixed human instructions from API responses and local guards. Exclude
// protocol names, status codes and computed messages; the latter need explicit
// templates or a reviewed fallback. This does not inspect submitted record data.
const prefix=/^(?:Please|Sign |Enter |Choose |Could not |The |This |Your |Set |Open |Only |Invalid |Check |Use |We |You |That |Too many |Resolve |Refresh |Add |Complete |Tracking |No |Location |Shared )/;
const sentence=/^[A-Z][a-z][\s\S]*\s[\s\S]*[.!?…]$/;
export function fixedApiFeedback(){
 const root=fileURLToPath(new URL('../../',import.meta.url)),rows=[];
 function walk(directory){for(const entry of readdirSync(directory,{withFileTypes:true})){
  const file=path.join(directory,entry.name);if(entry.isDirectory()){walk(file);continue;}
  if(!file.endsWith('.ts'))continue;
  const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
  function visit(node){
   if(ts.isStringLiteralLike(node)&&(prefix.test(node.text)||sentence.test(node.text))&&node.text.length<350)rows.push({message:node.text,file:path.relative(root,file),line:source.getLineAndCharacterOfPosition(node.getStart(source)).line+1});
   ts.forEachChild(node,visit);
  }
  visit(source);
 }}
 walk(path.join(root,'src/app/api'));return rows;
}
