// Shared app-owned copy. Do not translate transporter records or recipient names.
export const capacityIntroduction = Object.freeze({
  title: 'Plan freight with your transporters. Keep your customers informed',
  webDescription: 'See which vehicles have space and where they’re headed. Plan with your transport partners or find more options in the Open Market.',
});

export const signupBenefits = Object.freeze({
  business: [
    'See the capacity your transporters share in your Private Network.',
    'Follow agreed shipments with your team.',
    'Find other transporters in the Open Market.',
  ],
  provider: [
    'Start with one vehicle you own or have permission to operate.',
    'Share available space and routes with customers you choose.',
    'Manage vehicles and drivers. Use phone location or compatible GPS.',
  ],
});

export const platformAbout = Object.freeze({
  title: 'How Loadgistic works',
  body: 'Picture a truck with room to spare on a route you need. Its transporter manages the vehicle and driver in Loadgistic and decides who sees the available space and route. Brokers and shipping teams can plan around that update and follow the shipment once both sides agree on the job.',
  audiences: [
    {id:'shipping',label:'Brokers & shippers',heading:'Work with your transporters',facts:[
      ['See what partners share', 'When a provider shares a vehicle with your business, authorized teammates can see its available space and approximate location in your Private Network.'],
      ['Follow shipments and share updates', 'Follow shipment progress and any proof shared with your team. Brokers can give customers an expiring tracking link and code.'],
      ['Find available vehicles', 'Search the Open Market by route, vehicle type, or available space. Confirm availability and terms with the provider.'],
    ],action:'Find capacity',href:'/'},
    {id:'individual',label:'Independent drivers',heading:'Share your vehicle’s availability',facts:[
      ['Publish available space', 'List available space and preferred routes for a vehicle you own or have permission to operate.'],
      ['Choose who can see it', 'Share with your Private Network, publish to the Open Market, or do both.'],
      ['Submit documents for review', 'Document review is optional. Customers can see which checks were completed.'],
    ],action:'Create a provider account',href:'/signup?audience=PROVIDER'},
    {id:'company',label:'Fleet operators',heading:'Manage your fleet and customer access',facts:[
      ['Manage vehicles and drivers', 'Assign drivers, publish vehicle availability, and manage preferred routes from one workspace.'],
      ['Choose a location source', 'Use phone location or ask Loadgistic to help connect a compatible GPS tracker.'],
      ['Share with each customer', 'Choose which vehicles each business sees. Share private tracking once the work is agreed.'],
    ],action:'Create a provider account',href:'/signup?audience=PROVIDER'},
  ],
});
