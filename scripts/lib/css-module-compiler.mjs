import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import postcss from 'postcss';

const require=createRequire(import.meta.url);
// Use the installed Next Webpack pipeline, including its configured purity
// mode and local-name generator. A compiler API change must fail this gate.
const {getCssModuleLoader}=require('next/dist/build/webpack/config/blocks/css/loaders/modules');
const {getModulesPlugins}=require('next/dist/build/webpack/loaders/css-loader/src/utils');
const cssLoader=require.resolve('next/dist/build/webpack/loaders/css-loader/src');
const productionLoaders=getCssModuleLoader({isClient:false,isServer:true,isDevelopment:false,hasAppDir:true,isAppDir:true,experimental:{useLightningcss:false}},()=>{});
const moduleOptions=productionLoaders.find(loader=>loader.loader===cssLoader)?.options.modules;
if(moduleOptions?.mode!=='pure'||typeof moduleOptions.getLocalIdent!=='function'||typeof getModulesPlugins!=='function')throw Error('NEXT_CSS_MODULE_COMPILER_UNAVAILABLE');

export async function compileCssModule(source,{file='fixture.module.css',repositoryRoot=process.cwd()}={}){
 const resourcePath=path.resolve(file),rootContext=path.resolve(repositoryRoot);
 const context={resourcePath,rootContext,emitError(error){throw error;}};
 const plugins=getModulesPlugins({modules:{...moduleOptions,localIdentContext:rootContext}},context,{});
 if(!Array.isArray(plugins)||plugins.length!==4)throw Error('NEXT_CSS_MODULE_COMPILER_UNAVAILABLE');
 return postcss(plugins).process(source,{from:resourcePath,map:false});
}

export async function cssModuleFiles(directory){
 const files=[];
 for(const entry of await readdir(directory,{withFileTypes:true})){
  const file=path.join(directory,entry.name);
  if(entry.isDirectory())files.push(...await cssModuleFiles(file));
  else if(entry.isFile()&&entry.name.endsWith('.module.css'))files.push(file);
 }
 return files.sort();
}

export async function checkCssModules({sourceDirectory=path.resolve('src'),repositoryRoot=process.cwd()}={}){
 const files=await cssModuleFiles(sourceDirectory);
 if(!files.length)throw Error('CSS_MODULES_NOT_FOUND');
 const failures=[];
 for(const file of files){
  try{await compileCssModule(await readFile(file,'utf8'),{file,repositoryRoot});}
  catch(error){failures.push(error);}
 }
 if(failures.length)throw new AggregateError(failures,failures.map(error=>error.message).join('\n'));
 return {files,count:files.length};
}
