import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../api/http';
import { Button, ErrorText, Field, Title, LoadingSpinner } from './ui';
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
    <Modal visible={visible} animationType="slide" onRequestClose={() => setOpen(false)}>
      <SafeAreaView style={{ flex: 1, padding: 20, gap: 16 }}>
        <Title>{t(label)}</Title>
        <Field message="Search cities" value={query} onChangeText={value => { setQuery(value); resetLookup(); setBusy(value.trim().length >= 2); }} maxLength={120} autoFocus />
        <Button secondary message="Close" onPress={() => setOpen(false)} />
        <ErrorText message={t(error)} />
        {!!error&&<Button secondary message="Retry" onPress={()=>{resetLookup();setBusy(true);setAttempt(value=>value+1);}}/>}
        {busy&&<LoadingSpinner accessibilityLabel={t('Finding cities')}/>}
        <ScrollView keyboardShouldPersistTaps="handled">
          {results.map(({context,...place}) => <Pressable key={place.placeRef} accessibilityRole="button" accessibilityLabel={context?`${place.label}, ${context}`:place.label} onPress={() => { if(disabled)return;onChange(place);setOpen(false); }} style={{ paddingVertical:18,borderBottomWidth:1,borderColor:'#cbd5e1',gap:4 }}><Text style={{color:'#0b1d3a',fontSize:16}}>{place.label}</Text>{!!context&&<Text style={{color:'#526375'}}>{context}</Text>}</Pressable>)}
          {query.trim().length>=2&&!busy&&!error&&!results.length&&<Text>{t('No matching cities. Try another spelling.')}</Text>}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  </View>;
}
