import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ActivityIndicatorProps,type TextInputProps,type ScrollViewProps } from 'react-native';
import { useState, type PropsWithChildren } from 'react';
import { useLanguage } from '../localization/provider';
type AppCopy=PropsWithChildren<{message?:string}>;
export type Label=({label:string;message?:never}|{message:string;label?:never});
export const palette = {
  ink: '#0b1d3a',
  blue: '#155eef',
  blueSoft: '#eaf1ff',
  bluePressed: '#1245ac',
  muted: '#43556b',
  border: '#a7b6c9',
  borderSoft: '#d5deea',
  controlBorder: '#7b8da6',
  canvas: '#eaf0f6',
  surface: '#fff',
  success: '#155eef',
  successSoft: '#eaf1ff',
};
export function LoadingSpinner(props: ActivityIndicatorProps) { const {t}=useLanguage();return <ActivityIndicator {...props} accessibilityLabel={t(props.accessibilityLabel||'Loading…')} color={props.color ?? palette.blue} />; }

export function LoadingSkeleton({accessibilityLabel='Loading…',layout='detail'}:{
  accessibilityLabel?:string;
  layout?:'list'|'detail'|'map';
}) {
  const {t}=useLanguage();
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={t(accessibilityLabel)} accessibilityState={{busy:true}} aria-busy>
    <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.skeleton}>
      {layout==='map'?<View style={styles.skeletonMap}/>:null}
      {layout==='list'?[0,1,2].map(row=><View key={row} style={styles.skeletonRow}>
        <View style={styles.skeletonIcon}/><View style={styles.skeletonLines}>
          <View style={[styles.skeletonLine,styles.skeletonTitleLine]}/>
          <View style={[styles.skeletonLine,styles.skeletonShortLine]}/>
        </View>
      </View>):<View style={styles.skeletonDetail}>
        <View style={[styles.skeletonLine,styles.skeletonTitleLine]}/>
        <View style={styles.skeletonLine}/>
        <View style={[styles.skeletonLine,styles.skeletonShortLine]}/>
      </View>}
    </View>
  </View>;
}

export function Page({ children,embedded=false,compact=false,...scroll }: PropsWithChildren<{embedded?:boolean;compact?:boolean}&Pick<ScrollViewProps,'onLayout'|'onScroll'|'scrollEventThrottle'>>) { return embedded?<View style={{gap:16}}>{children}</View>:<ScrollView {...scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page,compact&&styles.compactPage]}>{children}</ScrollView>; }
export function Title({ children,message }: AppCopy) { const {t}=useLanguage();return <Text accessibilityRole="header" style={styles.title}>{message===undefined?children:t(message)}</Text>; }
export function Copy({ children,message }: AppCopy) { const {t}=useLanguage();return <Text style={styles.copy}>{message===undefined?children:t(message)}</Text>; }
export function Card({ children }: PropsWithChildren) { return <View style={styles.card}>{children}</View>; }
export function Field({label,message,onFocus,onBlur,style,...props}:TextInputProps & Label) {
  const {t}=useLanguage();
  const [focused,setFocused]=useState(false);
  const text=message===undefined?label:t(message);
  return <View style={styles.field}>
    <Text style={styles.label}>{text}</Text>
    <TextInput placeholderTextColor={palette.muted} {...props} accessibilityLabel={props.accessibilityLabel??text}
      onFocus={event=>{setFocused(true);onFocus?.(event);}}
      onBlur={event=>{setFocused(false);onBlur?.(event);}}
      style={[styles.input,style,focused&&styles.inputFocused]} />
  </View>;
}
export function Button({label,message,onPress,busy=false,disabled=false,secondary=false,compact=false}:Label & {onPress:()=>void;busy?:boolean;disabled?:boolean;secondary?:boolean;compact?:boolean}) {
  const {t}=useLanguage();
  const text=message===undefined?label:t(message);
  return <Pressable accessibilityRole="button" accessibilityLabel={text} accessibilityState={{disabled:busy||disabled,busy}}
    disabled={busy||disabled} onPress={onPress}
    style={({pressed})=>[styles.button,secondary&&styles.secondary,compact&&styles.compactButton,pressed&&(secondary?styles.secondaryPressed:styles.buttonPressed),disabled&&styles.disabled]}>
    {busy?<LoadingSpinner color={secondary?palette.blue:palette.surface}/>:<Text style={[styles.buttonText,secondary&&styles.secondaryText,compact&&styles.compactButtonText]}>{text}</Text>}
  </Pressable>;
}
export function ErrorText({ message }: { message: string }) { const {t}=useLanguage();return message ? <Text accessibilityRole="alert" style={styles.error}>{t(message)}</Text> : null; }
const styles = StyleSheet.create({
  skeleton:{gap:8},
  skeletonRow:{minHeight:64,flexDirection:'row',alignItems:'center',gap:12,padding:12,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:palette.surface},
  skeletonDetail:{gap:10,padding:16,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:palette.surface},
  skeletonMap:{height:196,borderWidth:1,borderColor:palette.borderSoft,borderRadius:10,backgroundColor:'#e1e7ef'},
  skeletonIcon:{height:32,width:32,borderRadius:8,backgroundColor:'#e1e7ef'},
  skeletonLines:{gap:7,flex:1},
  skeletonLine:{height:10,borderRadius:4,backgroundColor:'#e1e7ef'},
  skeletonTitleLine:{width:'64%',height:14},
  skeletonShortLine:{width:'46%'},
  compactPage:{padding:6,paddingBottom:4,gap:6},
  page:{padding:20,gap:16,paddingBottom:40,flexGrow:1,backgroundColor:palette.canvas},
  title:{fontSize:26,lineHeight:32,fontWeight:'800',color:palette.ink},
  copy:{fontSize:15,lineHeight:23,color:palette.muted},
  card:{borderWidth:1,borderColor:palette.border,padding:16,borderRadius:10,gap:12,backgroundColor:palette.surface},
  field:{gap:6},
  label:{fontSize:14,color:palette.ink,fontWeight:'700'},
  input:{minHeight:50,borderWidth:1.5,borderColor:palette.controlBorder,borderRadius:8,padding:12,fontSize:16,color:palette.ink,backgroundColor:palette.surface},
  inputFocused:{borderColor:palette.blue},
  button:{minHeight:50,paddingVertical:12,paddingHorizontal:14,backgroundColor:palette.blue,borderWidth:1,borderColor:palette.blue,borderRadius:8,alignItems:'center',justifyContent:'center'},
  buttonPressed:{backgroundColor:palette.bluePressed,borderColor:palette.bluePressed},
  secondary:{backgroundColor:palette.surface,borderColor:palette.controlBorder},
  secondaryPressed:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
  buttonText:{color:palette.surface,fontSize:16,fontWeight:'700',textAlign:'center'},
  compactButton:{minHeight:44,paddingVertical:8,paddingHorizontal:10},
  compactButtonText:{fontSize:13,lineHeight:18},
  secondaryText:{color:palette.ink},
  disabled:{opacity:0.5},
  error:{color:'#9d2525',lineHeight:22},
});
