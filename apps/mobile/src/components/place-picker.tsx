import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PickerSheet } from './picker-sheet';
import { apiRequest } from '../api/http';
import { Button, ErrorText, LoadingSpinner, palette } from './ui';
import {useLanguage} from '../localization/provider';
export type Place = { placeRef: string; label: string; coordinate?: number[] | null };
type PlaceMatch=Place&{context?:string};
export const emptyPlace = (): Place => ({ placeRef: '', label: '' });
function readPlaces(payload:unknown):PlaceMatch[] {
  const results=(payload as {results?:unknown}|null)?.results;
  if(!Array.isArray(results)||results.some(place=>!place||typeof place.placeRef!=='string'||!place.placeRef.trim()||typeof place.label!=='string'||!place.label.trim())){
    throw Error('Could not find cities.');
  }
  return results.map(place=>({...place,context:typeof place.context==='string'?place.context:undefined}));
}
export function PlacePicker({ label, value, onChange, disabled = false, scope }: { label: string; value: Place; onChange: (place: Place) => void; disabled?: boolean; scope?:'city' }) {
  const {t}=useLanguage();
  const [open, setOpen] = useState(false), [query, setQuery] = useState(''), [results, setResults] = useState<PlaceMatch[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState(''), [attempt,setAttempt]=useState(0);
  const visible=open&&!disabled;
  useEffect(() => {
    if (!visible || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      apiRequest(`/api/mobile/places?q=${encodeURIComponent(query.trim())}${scope==='city'?'&scope=city':''}`, { signal: controller.signal })
        .then(value => { if (!controller.signal.aborted) setResults(readPlaces(value)); })
        .catch(error => { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Could not find cities.'); })
        .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    }, 300);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [query, visible, attempt, scope]);
  function resetLookup(){setResults([]);setError('');}
  return <View style={{ gap: 6 }}><Text style={{ color: '#0b1d3a', fontWeight: '600' }}>{t(label)}</Text><Button secondary label={value.label || t('Choose a city')} disabled={disabled} onPress={() => { setQuery(''); resetLookup(); setBusy(false); setOpen(true); }} />
    {visible && <PickerSheet title={t(label)} onClose={() => setOpen(false)} search={
      <TextInput accessibilityLabel={t('Search cities')} placeholder={t('Search cities')} placeholderTextColor={palette.muted}
        value={query} onChangeText={value => { setQuery(value); resetLookup(); setBusy(value.trim().length >= 2); }}
        maxLength={120} autoFocus autoCorrect={false} returnKeyType="search" style={styles.search}/>
    }>
      {!!error && <View style={{gap:8}}>
        <ErrorText message={t(error)}/>
        <Button secondary message="Retry" onPress={()=>{resetLookup();setBusy(true);setAttempt(value=>value+1);}}/>
      </View>}
      {busy && <LoadingSpinner accessibilityLabel={t('Finding cities')}/>}
      {results.map(({context,...place}) => <Pressable key={place.placeRef} accessibilityRole="button"
        accessibilityLabel={context?`${place.label}, ${context}`:place.label}
        onPress={() => { if(disabled)return;onChange(place);setOpen(false); }} style={styles.result}>
        <Text style={styles.place}>{place.label}</Text>
        {!!context && <Text style={styles.context}>{context}</Text>}
      </Pressable>)}
      {query.trim().length>=2&&!busy&&!error&&!results.length&&<Text style={styles.context}>{t('No matching cities. Try another spelling.')}</Text>}
    </PickerSheet>}
  </View>;
}

const styles = StyleSheet.create({
  search:{minHeight:44, borderRadius:8, borderWidth:1.5, borderColor:palette.blue, color:palette.ink, fontSize:16, paddingHorizontal:12, paddingVertical:7},
  result:{minHeight:44, justifyContent:'center', paddingVertical:8, gap:3, borderBottomWidth:1, borderColor:palette.borderSoft},
  place:{color:palette.ink, fontWeight:'600', fontSize:16},
  context:{color:palette.muted, fontSize:14, lineHeight:19},
});
