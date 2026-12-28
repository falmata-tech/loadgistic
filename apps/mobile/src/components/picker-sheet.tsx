import type {ReactElement,ReactNode} from 'react';
import {KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useLanguage} from '../localization/provider';
import {AppIcon} from './app-icon';
import {useSheetViewport} from './map-filter-sheet';
import {palette} from './ui';

type PickerProps = {
  title: string;
  onClose: () => void;
  count?: number;
  search?: ReactElement;
  children: ReactNode;
};

// Mount only the active picker. A route editor can have several city fields.
export function PickerSheet({title, onClose, count, search, children}: PickerProps) {
  const {t} = useLanguage();
  const {animationType, compact, maxHeight, wide} = useSheetViewport();
  const inlineSearch = !!search && compact && maxHeight < 500;
  return <Modal transparent animationType={animationType} onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.backdrop, wide && styles.wideBackdrop]}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose}/>
      <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.sheet, {height:maxHeight}, wide && styles.wideSheet]}>
        <View accessibilityViewIsModal style={styles.body}>
          <View style={[styles.header, compact && styles.compactHeader, inlineSearch && styles.inlineHeader]}>
            <View style={[styles.heading, inlineSearch && styles.inlineHeading]}>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              {!!count && <Text style={styles.count}>{count}</Text>}
            </View>
            {search ? <View style={inlineSearch && styles.inlineSearch}>{search}</View> : null}
            <Pressable accessibilityRole="button" accessibilityLabel={t('Close')} onPress={onClose} style={[styles.close, {top:compact?4:8}]}>
              <AppIcon name="close" color={palette.bluePressed} size={20}/>
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.body} contentContainerStyle={styles.results}>
            {children}
          </ScrollView>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop:{flex:1, justifyContent:'flex-end', alignItems:'center', backgroundColor:'rgba(11,29,58,.24)'},
  wideBackdrop:{justifyContent:'center'},
  sheet:{width:'100%', maxWidth:540, flexShrink:1, backgroundColor:palette.surface, borderTopLeftRadius:18, borderTopRightRadius:18, overflow:'hidden'},
  wideSheet:{borderRadius:18},
  body:{flex:1, minHeight:0},
  header:{paddingHorizontal:12, paddingTop:8, paddingBottom:8, gap:8, borderBottomColor:palette.borderSoft, borderBottomWidth:1},
  compactHeader:{paddingVertical:4, gap:4},
  inlineHeader:{flexDirection:'row', alignItems:'center', paddingRight:64},
  inlineSearch:{flex:2},
  inlineHeading:{flex:1, paddingRight:4},
  heading:{minHeight:44, paddingRight:52, flexDirection:'row', alignItems:'center', gap:8},
  title:{flex:1, color:palette.ink, fontSize:17, lineHeight:22, fontWeight:'700'},
  count:{paddingHorizontal:9, paddingVertical:3, backgroundColor:palette.blueSoft, borderRadius:12, color:palette.bluePressed, fontWeight:'700'},
  close:{position:'absolute', right:12, width:44, height:44, borderRadius:9, backgroundColor:palette.canvas, alignItems:'center', justifyContent:'center'},
  results:{padding:12, gap:6},
});
