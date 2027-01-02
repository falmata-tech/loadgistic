import {capacityStatusPresentation} from '../src/theme/capacity-status-presentation.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as discovery from '../src/api/discovery.ts';
import * as dispatchExamples from '../../../src/lib/dispatch-examples.js';
import {VEHICLE_CONFIGURATIONS} from '../../../src/lib/vehicle-configurations.ts';
import * as journey from '../../../src/lib/capacity-journey.js';
import * as filterPresentation from '../../../src/lib/capacity-filter-presentation.ts';
import * as privatePhotoFilters from '../../../src/lib/business-capacity/photo-filter.js';
const {CAPACITY_FILTER_PRESENTATION:presentation}=filterPresentation;

// Real component state/handlers with native hosts substituted; pixels/API are
// checked separately in the running Expo browser workflow.
function component(path,dependencies){
 const state=[];let cursor=0;
 const react={useState:initial=>{const i=cursor++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return[state[i],value=>{state[i]=typeof value==='function'?value(state[i]):value;}];},useRef:initial=>{const i=cursor++;if(!(i in state))state[i]={current:initial};return state[i];}};
 const sheets=[dependencies['./picker-sheet']?.PickerSheet,dependencies['./configuration-sheet']?.ConfigurationSheet].filter(Boolean);
 const jsx=(type,props)=>sheets.includes(type)?type(props):{type,props:props||{}},exports={};
 const imports={react,'../../../../src/lib/dispatch-examples.js':dispatchExamples,'react/jsx-runtime':{jsx,jsxs:jsx},'../../../../src/lib/business-capacity/photo-filter.js':privatePhotoFilters,...dependencies};
 const source=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','exports',source)(name=>{assert.ok(name in imports,`unexpected dependency ${name}`);return imports[name];},exports);
 return{exports,render:(name,props)=>{cursor=0;return exports[name](props);}};
}
function nodes(tree){if(Array.isArray(tree))return tree.flatMap(nodes);if(!tree||typeof tree!=='object')return[];return[tree,...nodes(tree.props?.children)];}
const find=(tree,match)=>{const node=nodes(tree).find(match);assert.ok(node,'expected component control');return node;};
const native=Object.fromEntries(['Modal','Pressable','ScrollView','Image','Text','View'].map(name=>[name,name]));
native.StyleSheet={create:styles=>styles};
native.useWindowDimensions=()=>({width:320,height:640});
const ui=Object.fromEntries(['Page','Title','Button','Copy','ErrorText'].map(name=>[name,name]));
ui.palette={ink:'#0b1d3a',border:'#cbd5e1'};
const common={'./dispatch-groups':{DispatchGroups:'DispatchGroups'},'./dispatch-provider-filter':{DispatchProviderFilter:'DispatchProviderFilter'},'./map-filter-sheet':{MapFilterSheet:'MapFilterSheet'},'./journey-time-fields':{JourneyTimeFields:'JourneyTimeFields'},'../../../../src/lib/capacity-journey.js':journey,'../theme/capacity-status-presentation':{capacityStatusPresentation},'react-native':native,'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},'../localization/provider':{useLanguage:()=>({t:message=>message})},'../api/discovery':discovery,'./ui':ui,'./app-icon':{AppIcon:'AppIcon'},'../../../../src/lib/capacity-filter-presentation':filterPresentation};

function picker(name,language={}){
 const deps={...common,...language,
  'react-native':{...native,KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'android'}},
  '../api/http':{apiOrigin:'https://loadgistic.com'},
  './map-filter-sheet':{useSheetViewport:()=>({maxHeight:530,compact:false,wide:false})}
 };
 deps['./picker-sheet']=component('../src/components/picker-sheet.tsx',deps).exports;
 deps['./configuration-sheet']=component('../src/components/configuration-sheet.tsx',deps).exports;
 return component(`../src/components/${name}.tsx`,deps);
}

test('native freight pickers preserve Pickup truck artwork and canonical values behind translated labels',()=>{
 const options=[{name:'Pickup truck',image:'/vehicle-configurations/pickup-truck.jpg'},{name:'Cargo van',image:'/vehicle-configurations/cargo-van.jpg'}];
 const language={'../localization/provider':{useLanguage:()=>({t:message=>'translated '+message})}};
 const single=picker('configuration-picker',language);let chosen='';
 const render=()=>single.render('ConfigurationPicker',{value:chosen,options,onChange:value=>{chosen=value;}});
 find(render(),node=>node.type==='Button').props.onPress();
 let tree=render();find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='translated Pickup truck').props.onPress();
 assert.equal(chosen,'Pickup truck');tree=render();
 assert.equal(find(tree,node=>node.type==='Image'&&node.props.accessibilityLabel==='translated Pickup truck').props.source.uri,'https://loadgistic.com/vehicle-configurations/pickup-truck.jpg');
 const multi=picker('multiple-configuration-picker',language);let value='';
 const renderMulti=()=>multi.render('MultipleConfigurationPicker',{value,options,onChange:next=>{value=next;}});
 find(renderMulti(),node=>node.type==='Button').props.onPress();
 find(renderMulti(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='translated Pickup truck').props.onPress();
 find(renderMulti(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='translated Cargo van').props.onPress();
 assert.equal(value,'Cargo van,Pickup truck');
 assert.equal(nodes(renderMulti()).filter(node=>node.type==='Pressable'&&node.props.accessibilityState?.checked).length,2);
});

test('native pictured filter picker toggles several configurations without closing or changing fleet picker behavior',()=>{
 const options=[{name:'Cargo van',image:'/vehicle-configurations/cargo-van.jpg'},{name:'Pickup truck',image:'/vehicle-configurations/pickup-truck.jpg'}];
 const multi=picker('multiple-configuration-picker');
 let value='';const props=()=>({value,options,onChange:next=>{value=next;}}),render=()=>multi.render('MultipleConfigurationPicker',props());
 find(render(),node=>node.type==='Button'&&node.props.label==='All vehicle types').props.onPress();
 for(const name of ['Cargo van','Pickup truck']){const checkbox=find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel===name);assert.equal(checkbox.props.accessibilityRole,'checkbox');assert.equal(checkbox.props['aria-checked'],checkbox.props.accessibilityState.checked);checkbox.props.onPress();assert.ok(find(render(),node=>node.type==='Modal').props.transparent);}
 assert.equal(value,'Cargo van,Pickup truck');assert.ok(nodes(render()).some(node=>node.props?.label==='2 vehicle types'));
 assert.equal(find(render(),node=>node.props?.testID==='selected-vehicle-type-names').props.children,'Cargo van · Pickup truck');
 assert.equal(nodes(render()).filter(node=>node.type==='Pressable'&&node.props.accessibilityState?.checked).length,2);
 const tree=render(),scroll=find(tree,node=>node.type==='ScrollView');
 const close=find(tree,node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Close');
 assert.ok(!nodes(scroll).includes(close),'close control remains outside the scrolling options');
 assert.ok(nodes(tree).some(node=>node.type==='Text'&&node.props.children===2),'header shows the live selection count');
 close.props.onPress();
 assert.ok(!nodes(render()).some(node=>node.type==='Modal'));
 find(render(),node=>node.type==='Button'&&node.props.label==='2 vehicle types').props.onPress();
 find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Cargo van').props.onPress();assert.equal(value,'Pickup truck');
 find(render(),node=>node.type==='Button'&&node.props.message==='All vehicle types').props.onPress();assert.equal(value,'');
 const single=picker('configuration-picker');
 const renderSingle=()=>single.render('ConfigurationPicker',props());
 find(renderSingle(),node=>node.type==='Button').props.onPress();find(renderSingle(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Cargo van').props.onPress();
 assert.equal(value,'Cargo van');assert.ok(!nodes(renderSingle()).some(node=>node.type==='Modal'),'registration remains one configuration and closes after selection');
});

test('guest vehicle types follow the selected group, with one way to remove a prior conflicting choice',()=>{
 const screen=component('../src/components/discovery-filters.tsx',{...common,'../location/capture':{captureNearbyLocation:async()=>{throw new Error('unused GPS');}},'./place-picker':{PlacePicker:'PlacePicker'},'./multiple-configuration-picker':{MultipleConfigurationPicker:'MultipleConfigurationPicker'}});
 const initial={vehicleCategory:'Pickup truck'};
 const render=(exampleGroup,privateBusiness=false)=>screen.render('DiscoveryFilters',{initial,exampleGroup,privateBusiness,configurations:VEHICLE_CONFIGURATIONS,onApply(){},onClose(){}});
 const toggle=find(render('express'),node=>node.type==='Pressable'&&node.props.accessibilityLabel===presentation.groups.vehicle.label);
 if(!toggle.props['aria-expanded'])toggle.props.onPress();
 const picker=(...args)=>find(render(...args),node=>node.type==='MultipleConfigurationPicker').props;
 const names=(...args)=>picker(...args).options.map(item=>item.name);
 assert.deepEqual(names('express'),['Courier motorcycle','Courier car','Cargo van','Pickup truck']);
 picker('express').onChange('');
 assert.deepEqual(names('express'),['Courier motorcycle','Courier car','Cargo van']);
 assert.equal(names('depot').includes('Pickup truck'),false);
 assert.equal(names('depot').includes('Medium Box Truck'),true);
 assert.equal(names('freight').includes('Courier car'),false);
 assert.equal(names('express',true).length,VEHICLE_CONFIGURATIONS.length);
 assert.equal(names('').length,VEHICLE_CONFIGURATIONS.length);
});

test('native option groups combine in a draft, preserve all document requirements and apply only on confirmation',()=>{
 const screen=component('../src/components/discovery-filters.tsx',{...common,'../location/capture':{captureNearbyLocation:async()=>{throw new Error('unused GPS');}},'./place-picker':{PlacePicker:'PlacePicker'},'./multiple-configuration-picker':{MultipleConfigurationPicker:'MultipleConfigurationPicker'}});
 const applied=[],initial={originPlaceRef:'city',originLabel:'User city',originRadiusKm:'25',truckDocs:'VEHICLE_OWNERSHIP',loadType:'FTL'};
 const render=()=>screen.render('DiscoveryFilters',{initial,configurations:[],onApply:filters=>applied.push(filters),onClose(){}});
 const expand=key=>{const button=find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel===presentation.groups[key].label);if(!button.props['aria-expanded'])button.props.onPress();};
 const choose=(label,title)=>{const group=find(render(),node=>typeof node.type==='function'&&node.props.label===label);const options=group.type(group.props);find(options,node=>node.type==='Pressable'&&node.props.accessibilityLabel===title).props.onPress();};
 assert.equal(nodes(render()).some(node=>node.props?.label==='Space needed'),false,'Retired space filter is absent');
 expand('availability');expand('location');expand('more');
 for(const [group,a,b]of [['Vehicle availability','Empty vehicle','Partly loaded'],['Location source','GPS device','Driver’s phone'],['Stops','Multiple pickups','Multiple drop-offs'],['Updated','Within 12 hours','More than 12 hours ago']]){choose(group,a);choose(group,b);}
 choose('Available space','50% or more');
 find(render(),node=>node.type==='MultipleConfigurationPicker').props.onChange('Cargo van,Pickup truck');
 const documents=find(render(),node=>typeof node.type==='function'&&node.props.label==='Vehicle documents');
 find(documents.type(documents.props),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Permission to use vehicle').props.onPress();
 choose('Vehicle documents','Vehicle operating licence');
 assert.equal(applied.length,0,'editing draft must not query/change the map');
 find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Show vehicles').props.onPress();
 const {loadType:_removed,...preserved}=initial;
 assert.deepEqual(applied[0],{...preserved,truckDocs:'VEHICLE_OWNERSHIP,VEHICLE_AUTHORIZATION,VEHICLE_OPERATING_LICENSE',vehicleCategory:'Cargo van,Pickup truck',minAvailablePercent:'50',locationSource:'GPS,MOBILE',status:'EMPTY,PARTIAL',stopOption:'MULTI_DROP,MULTI_PICK',freshness:'FRESH,UPDATE_NEEDED'});
 choose('Location source','Any location source');assert.equal(applied.length,1);
 find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Reset vehicle filters').props.onPress();
 find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Show vehicles').props.onPress();assert.deepEqual(applied[1],{});
 assert.equal(initial.truckDocs,'VEHICLE_OWNERSHIP');
});
test('native photo age filter appears only when private capacity can match the current journey',()=>{
 const screen=component('../src/components/discovery-filters.tsx',{...common,'../location/capture':{captureNearbyLocation:async()=>{throw new Error('unused GPS');}},'./place-picker':{PlacePicker:'PlacePicker'},'./multiple-configuration-picker':{MultipleConfigurationPicker:'MultipleConfigurationPicker'}});
 const applied=[];
 const render=(privateBusiness)=>screen.render('DiscoveryFilters',{initial:{},configurations:[],privateBusiness,onApply:value=>applied.push(value),onClose(){}});
 const expand=()=>find(render(true),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='More filters').props.onPress();
 expand();
 assert.equal(nodes(render(false)).some(node=>node.props.label===presentation.privatePhoto.label),false);
 const group=find(render(true),node=>typeof node.type==='function'&&node.props.label===presentation.privatePhoto.label);
 assert.ok(group);
 find(group.type(group.props),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Within 24 hours').props.onPress();
 find(render(true),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Show vehicles').props.onPress();
 assert.equal(applied[0].photoPresent,'true');assert.equal(applied[0].photoMaxAgeHours,'24');
 find(render(true),node=>node.type==='Pressable'&&node.props.accessibilityLabel===presentation.groups.availability.label).props.onPress();
 const scope=find(render(true),node=>typeof node.type==='function'&&node.props.label===presentation.routeScope.label);
 find(scope.type(scope.props),node=>node.props.accessibilityLabel==='Planned route').props.onPress();
 assert.equal(nodes(render(true)).some(node=>node.props.label===presentation.privatePhoto.label),false);
 find(render(true),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Show vehicles').props.onPress();
 assert.equal(applied[1].routeScope,'PLANNED');
 assert.equal(Object.hasOwn(applied[1],'photoPresent'),false);
 assert.equal(Object.hasOwn(applied[1],'photoMaxAgeHours'),false);
});

test('native filter groups are ordered, icon-led, accessible and keep hidden drafts when collapsed',()=>{
 const screen=component('../src/components/discovery-filters.tsx',{...common,'../location/capture':{captureNearbyLocation:async()=>{throw new Error('unused GPS');}},'./place-picker':{PlacePicker:'PlacePicker'},'./multiple-configuration-picker':{MultipleConfigurationPicker:'MultipleConfigurationPicker'}});
 const render=()=>screen.render('DiscoveryFilters',{initial:{originPlaceRef:'origin-ref',originLabel:'Addis Ababa',originRadiusKm:'25',destinationPlaceRef:'destination-ref',destinationLabel:'Adama',destinationRadiusKm:'50'},configurations:[],onApply(){},onClose(){}});
 const headings=()=>nodes(render()).filter(node=>node.type==='Pressable'&&node.props.testID===undefined&&Object.values(presentation.groups).some(group=>group.label===node.props.accessibilityLabel));
 assert.deepEqual(headings().map(node=>node.props.accessibilityLabel),['Vehicle','Vehicle location',presentation.groups.availability.label,'More filters']);
 assert.deepEqual(headings().map(node=>node.props['aria-expanded']),[true,false,false,false]);
 const vehicle=nodes(find(render(),node=>node.props?.testID==='capacity-filter-vehicle'));
 const vehicleTypeIndex=vehicle.findIndex(node=>node.type==='MultipleConfigurationPicker');
 const loadStatusIndex=vehicle.findIndex(node=>node.type?.name==='Options'&&node.props.label==='Vehicle availability');
 const availableSpaceIndex=vehicle.findIndex(node=>node.type?.name==='Options'&&node.props.label==='Available space');
 const locationIndex=vehicle.findIndex(node=>node.props?.testID==='capacity-filter-location');
 assert.ok(vehicleTypeIndex>=0&&vehicleTypeIndex<loadStatusIndex&&loadStatusIndex<availableSpaceIndex&&availableSpaceIndex<locationIndex,'location is inside Vehicle below available space');
 const chevrons=()=>headings().map(header=>nodes(header).filter(node=>node.type==='AppIcon').at(-1)?.props.name);
 assert.deepEqual(chevrons(),['chevronUp','chevronDown','chevronDown','chevronDown']);
 assert.equal(nodes(render()).some(node=>node.type==='PlacePicker'&&node.props.label==='Vehicle in or near a city'),false);
 headings().find(node=>node.props.accessibilityLabel==='Vehicle location').props.onPress();
 const location=nodes(find(render(),node=>node.props?.testID==='capacity-filter-location'));
 const cityIndex=location.findIndex(node=>node.type==='PlacePicker'&&node.props.label==='Vehicle in or near a city');
 const nearbyIndex=location.findIndex(node=>node.type==='Button'&&node.props.label==='Use my approximate area');
 const sourceIndex=location.findIndex(node=>node.type?.name==='Options'&&node.props.label==='Location source');
 assert.ok(cityIndex>=0&&cityIndex<nearbyIndex&&nearbyIndex<sourceIndex,'location proceeds from city to nearby area to source');
 assert.ok(nodes(render()).some(node=>node.type==='AppIcon'&&node.props.name==='truck'));
 assert.equal(nodes(render()).some(node=>node.type==='PlacePicker'&&node.props.label==='Origin'),false);
 headings().find(node=>node.props.accessibilityLabel===presentation.groups.availability.label).props.onPress();
 assert.equal(find(render(),node=>node.type==='PlacePicker'&&node.props.label==='Origin').props.value.label,'Addis Ababa','expanding the group reveals the saved route');
 const routeNodes=nodes(find(render(),node=>node.props?.testID==='capacity-filter-availability'));
 const routeIndex=predicate=>routeNodes.findIndex(predicate);
 const routeOrder=[
  routeIndex(node=>node.type==='PlacePicker'&&node.props.label==='Origin'),
  routeIndex(node=>node.type==='PlacePicker'&&node.props.label==='Destination'),
  routeIndex(node=>node.type?.name==='Options'&&node.props.label==='Origin range'),
  routeIndex(node=>node.type?.name==='Options'&&node.props.label==='Destination range'),
  routeIndex(node=>node.type?.name==='Options'&&node.props.label==='Direction'),
 ];
 assert.ok(routeOrder.every((index,i)=>index>=0&&(!i||routeOrder[i-1]<index)),'route proceeds from endpoints to ranges, direction and stops');
 const more=headings().find(node=>node.props.accessibilityLabel==='More filters');more.props.onPress();
 const moreNodes=nodes(find(render(),node=>node.props?.testID==='capacity-filter-more'));
 const updatedIndex=moreNodes.findIndex(node=>node.type?.name==='Options'&&node.props.label==='Updated');
 const documentsIndex=moreNodes.findIndex(node=>node.type?.name==='Documents');
 const stopsIndex=moreNodes.findIndex(node=>node.type?.name==='Options'&&node.props.label==='Stops');
 assert.ok(updatedIndex>=0&&stopsIndex>updatedIndex&&documentsIndex>stopsIndex,'freshness and independent stops precede document checks');
 find(render(),node=>node.type==='PlacePicker'&&node.props.label==='Origin').props.onChange({placeRef:'adama-ref',label:'Adama'});
 headings().find(node=>node.props.accessibilityLabel===presentation.groups.availability.label).props.onPress();
 assert.equal(nodes(render()).some(node=>node.type==='PlacePicker'&&node.props.label==='Origin'),false,'closing a section hides its controls');
 headings().find(node=>node.props.accessibilityLabel===presentation.groups.availability.label).props.onPress();
 assert.equal(find(render(),node=>node.type==='PlacePicker'&&node.props.label==='Origin').props.value.label,'Adama','reopening keeps the unsubmitted filter draft');
});

test('native filter controls consume the shared web/Expo labels, radii and defaults',async()=>{
 assert.deepEqual(presentation.cityDistance,{defaultKm:50,choices:[['5','5 km'],['10','10 km'],['25','25 km'],['50','50 km'],['100','100 km'],['200','200 km'],['300','300 km']]});
 assert.deepEqual(presentation.nearbyDistance,{defaultKm:20,choices:[['5','5 km'],['10','10 km'],['20','20 km'],['50','50 km'],['100','100 km']]});
 assert.deepEqual(presentation.routeDistance,{defaultKm:50,choices:[['10','10 km'],['25','25 km'],['50','50 km'],['100','100 km'],['200','200 km']]});
 const screen=component('../src/components/discovery-filters.tsx',{...common,'../location/capture':{captureNearbyLocation:async()=>({approximateLat:9.1,approximateLng:38.8})},'./place-picker':{PlacePicker:'PlacePicker'},'./multiple-configuration-picker':{MultipleConfigurationPicker:'MultipleConfigurationPicker'}});
 const render=(initial={originPlaceRef:'origin-id',originLabel:'Addis Ababa',truckCityPlaceRef:'city-id',truckCityLabel:'Adama'})=>screen.render('DiscoveryFilters',{initial,configurations:[],onApply(){},onClose(){}});
 const expand=label=>{const button=find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel===label);if(!button.props['aria-expanded'])button.props.onPress();};
 const locationHeader=find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Vehicle location');
 assert.equal(locationHeader.props['aria-expanded'],false,'a saved city keeps its filter section collapsed');
 expand(presentation.groups.availability.label);expand('Vehicle location');expand('More filters');
 const optionGroups=()=>nodes(render()).filter(node=>typeof node.type==='function'&&Array.isArray(node.props.choices)).map(node=>node.type(node.props));
 const radioLabels=tree=>nodes(tree).filter(node=>node.type==='Pressable'&&node.props.accessibilityRole==='radio').map(node=>node.props.accessibilityLabel);
 assert.deepEqual(radioLabels(optionGroups().find(group=>nodes(group).some(node=>node.type==='Text'&&node.props.children==='Origin range'))),presentation.routeDistance.choices.map(([,label])=>label));
 const anySource=optionGroups().find(group=>nodes(group).some(node=>node.type==='Text'&&node.props.children==='Location source'));
 assert.ok(nodes(anySource).some(node=>node.type==='Pressable'&&node.props.accessibilityLabel===presentation.locationSource.anyLabel));
 assert.ok(nodes(optionGroups().find(group=>nodes(group).some(node=>node.type==='Text'&&node.props.children===presentation.stops.label))).some(node=>node.type==='Pressable'&&node.props.accessibilityLabel===presentation.stops.anyLabel));
 assert.ok(nodes(optionGroups().find(group=>nodes(group).some(node=>node.type==='Text'&&node.props.children===presentation.freshness.label))).some(node=>node.type==='Pressable'&&node.props.accessibilityLabel===presentation.freshness.anyLabel));
 const city=optionGroups().find(group=>nodes(group).some(node=>node.type==='Text'&&node.props.children==='Distance from city'));
 assert.deepEqual(radioLabels(city),presentation.cityDistance.choices.map(([,label])=>label));
 assert.ok(nodes(city).some(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='50 km'&&node.props.accessibilityState.checked));
 const nearbyButton=find(render(),node=>node.type==='Button'&&node.props.label==='Use my approximate area');await nearbyButton.props.onPress();
 const nearby=optionGroups().find(group=>nodes(group).some(node=>node.type==='Text'&&node.props.children==='Distance from my area'));
 assert.deepEqual(radioLabels(nearby),presentation.nearbyDistance.choices.map(([,label])=>label));
 assert.ok(nodes(nearby).some(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='20 km'&&node.props.accessibilityState.checked));
 const docs=nodes(render()).filter(node=>typeof node.type==='function'&&node.type.name==='Documents');
 assert.deepEqual(docs.map(node=>node.props.label),presentation.documents.groups.map(group=>group.label));
 assert.deepEqual(docs.map(node=>node.props.options),presentation.documents.groups.map(group=>group.options));
});

test('only Preferred coverage offers area and route, with independent drafts and no trip filters',()=>{
 const screen=component('../src/components/discovery-filters.tsx',{...common,'../location/capture':{captureNearbyLocation:async()=>{throw new Error('unused GPS');}},'./place-picker':{PlacePicker:'PlacePicker'},'./multiple-configuration-picker':{MultipleConfigurationPicker:'MultipleConfigurationPicker'}}),applied=[];
 const initial={routeScope:'CURRENT',providers:'fleet-a,fleet-b',originPlaceRef:'old-route',originLabel:'Adama',truckCityPlaceRef:'old-location',locationSource:'GPS',status:'PARTIAL'};
 const render=()=>screen.render('DiscoveryFilters',{initial,configurations:[],privateBusiness:true,providerScope:{workspaceId:'workspace',request:async()=>({items:[]})},onApply:value=>applied.push(value),onClose(){}});
 const button=label=>find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel===label);
 const group=label=>find(render(),node=>typeof node.type==='function'&&node.props.label===label);
 const selectScope=label=>{const field=group('Search by');find(field.type(field.props),node=>node.props.accessibilityLabel===label).props.onPress();};
 button(presentation.groups.availability.label).props.onPress();
 assert.equal(nodes(render()).some(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Area'),false);
 button(presentation.groups.providers.label).props.onPress();
 assert.equal(find(render(),node=>node.type==='DispatchProviderFilter').props.value,'fleet-a,fleet-b');
 selectScope('Preferred coverage');
 assert.equal(button('Route').props.accessibilityState.checked,true);
 assert.equal(find(render(),node=>node.type==='PlacePicker'&&node.props.label==='Origin').props.value.placeRef,'');
 assert.equal(nodes(render()).some(node=>node.props.label==='Vehicle availability'||node.props.accessibilityLabel==='Vehicle location'||node.type==='JourneyTimeFields'),false);
 find(render(),node=>node.type==='PlacePicker'&&node.props.label==='Origin').props.onChange({placeRef:'new-route',label:'Adama'});
 button('Area').props.onPress();
 find(render(),node=>node.type==='PlacePicker'&&node.props.label==='Area').props.onChange({placeRef:'new-area',label:'Bishoftu'});
 button('Show vehicles').props.onPress();
 assert.equal(applied[0].geometry,'RADIUS');assert.equal(applied[0].currentAreaPlaceRef,'new-area');assert.equal(applied[0].originPlaceRef,undefined);
 for(const key of ['status','truckCityPlaceRef','locationSource'])assert.equal(applied[0][key],'',key);
 assert.equal(applied[0].providers,initial.providers);
 button('Route').props.onPress();assert.equal(find(render(),node=>node.type==='PlacePicker'&&node.props.label==='Origin').props.value.placeRef,'new-route');
 button('Show vehicles').props.onPress();assert.equal(applied[1].geometry,'ROUTE');assert.equal(applied[1].currentAreaPlaceRef,undefined);
 selectScope('Planned route');assert.equal(nodes(render()).some(node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Area'),false);
 assert.ok(find(render(),node=>node.type==='JourneyTimeFields'));
});

test('private filters distinguish current loads and future reservations without a Full choice',()=>{
 const screen=component('../src/components/discovery-filters.tsx',{...common,'../location/capture':{captureNearbyLocation:async()=>{}},'./place-picker':{PlacePicker:'PlacePicker'},'./multiple-configuration-picker':{MultipleConfigurationPicker:'MultipleConfigurationPicker'}});
 const applied=[];
 const render=(privateRoutes=true)=>screen.render('DiscoveryFilters',{initial:{originPlaceRef:'origin',originLabel:'Adama'},configurations:[],privateRoutes,onApply:value=>applied.push(value),onClose(){}});
 const group=(tree,label)=>nodes(tree).find(node=>typeof node.type==='function'&&node.props.label===label);
 const choose=(label,choice)=>{const options=group(render(),label);find(options.type(options.props),node=>node.props.accessibilityLabel===choice).props.onPress();};
 find(render(),node=>node.props.accessibilityLabel===presentation.groups.availability.label).props.onPress();
 assert.equal(group(render(false),'Search by'),undefined);
 assert.equal(group(render(),'Vehicle availability').props.choices.some(([value])=>value==='FULL'),false);
 choose('Search by','Planned route');
 const status=group(render(),'Vehicle availability');
 assert.deepEqual(status.props.choices,[['','Any status'],['EMPTY','All space available (estimate)'],['PARTIAL','Some space available (estimate)']]);
 choose('Vehicle availability','Some space available (estimate)');
 find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Show vehicles').props.onPress();
 assert.equal(applied[0].routeScope,'PLANNED');assert.equal(applied[0].status,'PARTIAL');assert.equal(applied[0].originPlaceRef,'origin');
 choose('Vehicle availability','Any status');
 find(render(),node=>node.type==='Pressable'&&node.props.accessibilityLabel==='Show vehicles').props.onPress();
 assert.equal(applied[1].routeScope,'PLANNED');assert.equal(applied[1].status,'');
});

test('group management is scoped to team filters and reset clears the group together with providers',()=>{
 const screen=component('../src/components/discovery-filters.tsx',{...common,'../location/capture':{captureNearbyLocation:async()=>{throw new Error('unused GPS');}},'./place-picker':{PlacePicker:'PlacePicker'},'./multiple-configuration-picker':{MultipleConfigurationPicker:'MultipleConfigurationPicker'}}),applied=[];
 const props={initial:{providers:'fleet-a'},configurations:[],onApply:value=>applied.push(value),onClose(){}};
 const render=extra=>screen.render('DiscoveryFilters',{...props,...extra});
 const team={privateBusiness:true,providerScope:{workspaceId:'local',request:async()=>({})}};
 const trigger=tree=>nodes(tree).find(node=>node.props?.accessibilityLabel==='Dispatch groups');
 assert.equal(trigger(render({})),undefined);
 assert.equal(trigger(render({...team,onClearProfile(){}})),undefined);
 trigger(render(team)).props.onPress();
 const groups=find(render(team),node=>node.type==='DispatchGroups');
 assert.equal(groups.props.workspaceId,'local');
 groups.props.onSelect({id:'selected-group',name:'Local deliveries'});
 const press=label=>find(render(team),node=>node.type==='Pressable'&&node.props.accessibilityLabel===label).props.onPress();
 press('Show vehicles');
 assert.equal(applied[0].dispatchGroup,'selected-group');
 assert.equal(applied[0].providers,'fleet-a');
 press('Reset vehicle filters');press('Show vehicles');
 assert.equal(applied[1].dispatchGroup,undefined);
 assert.equal(applied[1].providers,undefined);
});
