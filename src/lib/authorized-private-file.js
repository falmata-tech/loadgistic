import {readPrivateUpload} from './private-storage.js';

/** A slow service-role Storage read must not outlive the record's current grant. */
export async function readAuthorizedPrivateFile(authorize,{read=readPrivateUpload,readOptions={}}={}){
  const file=await authorize();
  if(!file?.file_path)return null;
  const {file_path:path,mime_type:mimeType,original_name:originalName}=file;
  const bytes=await read(path,readOptions);
  if(!bytes)return null;
  // Recheck the same actor/record through its authoritative application port.
  // Replaced evidence must not be returned with the new record's metadata.
  const current=await authorize();
  if(!current||current.file_path!==path||current.mime_type!==mimeType||current.original_name!==originalName)return null;
  return {bytes,mimeType,originalName};
}
