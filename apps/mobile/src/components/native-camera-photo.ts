import * as ImagePicker from 'expo-image-picker';
import {uploadLimit} from '../api/upload';
import type {SelectedFile} from './private-file';

const cameraImageTypes=['image/jpeg','image/png','image/webp'];

export async function requestNativeCameraPermission(){
 if(!(await ImagePicker.requestCameraPermissionsAsync()).granted)throw new Error('Allow camera access to take a photo.');
}

export async function takeNativeCameraPhoto():Promise<SelectedFile|null>{
 const result=await ImagePicker.launchCameraAsync({mediaTypes:['images'],allowsEditing:false,quality:0.75,exif:false,base64:false});
 if(result.canceled)return null;
 const asset=result.assets[0];
 if(!asset||asset.type&&asset.type!=='image'||asset.mimeType&&!cameraImageTypes.includes(asset.mimeType)||asset.fileSize&&asset.fileSize>uploadLimit)throw new Error('Choose a JPG, PNG or WebP photo under 4 MB.');
 return {uri:asset.uri,name:asset.fileName||'camera-photo.jpg',type:asset.mimeType||'image/jpeg',size:asset.fileSize||0};
}
