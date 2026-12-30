export const PROVIDER_REGIONS=Object.freeze([
  {code:'ADDIS_ABABA',label:'Addis Ababa'},
  {code:'AFAR',label:'Afar'},
  {code:'AMHARA',label:'Amhara'},
  {code:'BENISHANGUL_GUMUZ',label:'Benishangul-Gumuz'},
  {code:'CENTRAL_ETHIOPIA',label:'Central Ethiopia'},
  {code:'DIRE_DAWA',label:'Dire Dawa'},
  {code:'GAMBELLA',label:'Gambella'},
  {code:'HARARI',label:'Harari'},
  {code:'OROMIA',label:'Oromia'},
  {code:'SIDAMA',label:'Sidama'},
  {code:'SOMALI',label:'Somali'},
  {code:'SOUTH_ETHIOPIA',label:'South Ethiopia'},
  {code:'SOUTH_WEST_ETHIOPIA',label:'South West Ethiopia'},
  {code:'TIGRAY',label:'Tigray'}
]);

export const PROVIDER_REGION_CODES=new Set(PROVIDER_REGIONS.map(region=>region.code));

export function providerRegionLabel(code){
  return PROVIDER_REGIONS.find(region=>region.code===String(code||''))?.label||null;
}

export function validateProviderRegionCode(value){
  const code=String(value||'').trim().toUpperCase();
  if(!PROVIDER_REGION_CODES.has(code))throw new Error('PROVIDER_BASE_REGION_REQUIRED');
  return code;
}

export function inferProviderRegion(placeRef,label){
  const value=`${placeRef||''} ${label||''}`.toLowerCase();
  const matches=[
    ['addis ababa','ADDIS_ABABA'],['adama','OROMIA'],['jimma','OROMIA'],['shashamane','OROMIA'],
    ['bahir dar','AMHARA'],['gondar','AMHARA'],['dessie','AMHARA'],['kombolcha','AMHARA'],['debre birhan','AMHARA'],
    ['mekelle','TIGRAY'],['semara','AFAR'],['semera','AFAR'],['jigjiga','SOMALI'],['harar','HARARI'],
    ['dire dawa','DIRE_DAWA'],['hawassa','SIDAMA'],['wolkite','CENTRAL_ETHIOPIA'],['arba minch','SOUTH_ETHIOPIA'],
    ['assosa','BENISHANGUL_GUMUZ'],['gambella','GAMBELLA'],['mizan aman','SOUTH_WEST_ETHIOPIA'],['mizan-aman','SOUTH_WEST_ETHIOPIA']
  ];
  return matches.find(([name])=>value.includes(name))?.[1]||null;
}
