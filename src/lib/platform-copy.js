// Shared app-owned copy. Do not translate transporter records or recipient names.
export const capacityIntroduction = Object.freeze({
  title: 'Discover transporters and their vehicles. Build your private dispatch network.',
  webDescription: 'Explore fleet operators, independent drivers and owner-operators—their vehicles, service areas and reviewed documents. Connect to see the capacity, availability, routes and locations they share with you—so you can choose the right vehicle for each load and keep your customers moving.',
  privateTitle: 'Dispatch Vehicles',
  privatePreviewTitle: 'Dispatch the right vehicle for your customers',
  privatePreviewDescription: 'See what your private dispatch network could look like. Explore vehicle space, routes and reported locations on this example map, then sign in to connect your transporters and build yours.',
});

export const signupBenefits = Object.freeze({
  business: [
    'See the capacity your transporters share in your dispatch network.',
    'Follow agreed shipments with your team.',
    'Find and connect with transporters from your workspace.',
  ],
  provider: [
    'Start with one vehicle you own or have permission to operate.',
    'Share available space and routes with customers you choose.',
    'Manage vehicles and drivers. Use phone location or compatible GPS.',
  ],
});

export const platformAbout = Object.freeze({
  title: 'How Loadgistic works',
  body: 'Loadgistic brings transport partners, vehicle updates and agreed shipment tracking into one place. Businesses get a clearer view of their transport network; drivers and fleet operators stay in control of the information they share.',
  audiences: [
    {id:'shipping',label:'Freight brokers & enterprises',heading:'Keep your transport network working together',facts:[
      ['Find the right transport partners', 'Explore public profiles, vehicles and preferred routes or areas. Compare reviewed documents and shipment ratings, then connect with new providers or invite the transporters you already know.'],
      ['Bring your network into one workspace', 'Activate your network with current approved owner ID, business licence and location proof. Work with authorized teammates; transporters choose which vehicles and signals to share, mark exclusive access, and can withdraw sharing.'],
      ['Choose a vehicle with clearer information', 'Compare current available space with estimated reserved space on one upcoming planned route. Check reported locations and update times to plan your load, then confirm the details with your transporter.'],
      ['Follow the load you agreed', 'Agree on status updates alone or location and status updates. Follow loading and unloading with fresh photo evidence; the shipment owner approves unloading to complete the record.'],
      ['Keep customers and colleagues informed', 'Give customers an expiring tracking link and code without exposing your private network. Share shipments with authorized teammates and contact Support from the shipment when help is needed.'],
    ],action:'Create a business account',href:'/signup?audience=BUSINESS'},
    {id:'individual',label:'Independent drivers',heading:'Share your availability. Build trusted connections.',facts:[
      ['Get discovered for the work you want', 'Whether you drive your own vehicle or operate with permission, show your vehicle and preferred routes or area. Profile verification is optional; reviewed documents help businesses assess your profile.'],
      ['Work with customers you choose', 'Connect with brokers and enterprise shippers, then choose who sees your vehicle updates. Share with one customer exclusively or with several partners, and withdraw access when needed.'],
      ['Keep your space and route up to date', 'Report available space on your current route and add a fresh cargo-space photo. Keep one future planned route with an estimated reserved percentage; reserved space does not mean loaded cargo.'],
      ['Share location with control', 'Use phone location or ask for help connecting a compatible GPS tracker. Choose the location precision shared with partners; discovery shows preferred coverage, not your private dispatch signals.'],
      ['Keep agreed shipments moving', 'Agree on tracking terms, report progress and capture fresh loading and unloading photos. The shipment owner confirms unloading; Support is available from the shipment if a problem needs attention.'],
    ],action:'Create a provider account',href:'/signup?audience=PROVIDER'},
    {id:'company',label:'Fleet operators',heading:'Run your fleet and coordinate with customers',facts:[
      ['Keep vehicles and drivers organized', 'Manage your fleet in a list or on a map. Assign drivers and give them the capacity and Tracking permissions they need, then open a selected vehicle to manage its operation.'],
      ['Show where your fleet works', 'Set preferred routes or areas for your operation. Individual vehicles can have their own coverage, helping businesses discover the services you offer without exposing live capacity or locations.'],
      ['Share the right vehicles with each customer', 'Connect with brokers and enterprise shippers, then share selected vehicles with each partner. Make a vehicle exclusive to one partner when needed, or withdraw sharing when the relationship changes.'],
      ['Coordinate from current vehicle updates', 'Keep current space and one future reserved-space estimate distinct. Use driver phone location or assisted compatible GPS setup, with control over the location precision your partners receive.'],
      ['Follow each load through handover', 'Coordinate agreed Tracking with assigned drivers and shipment owners, using status updates or agreed location sharing and fresh handover proof. Contact Support from the shipment while keeping its context.'],
      ['Grow your fleet with confidence', 'National ID, business licence and location reviews are optional ways to build trust. To bring additional vehicles into service, first complete the required ownership or eligible operating-authority review.'],
    ],action:'Create a provider account',href:'/signup?audience=PROVIDER'},
  ],
});
