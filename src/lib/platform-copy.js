// Shared app-owned copy. Do not translate transporter records or recipient names.
export const capacityIntroduction = Object.freeze({
  title: 'Find transporters for the freight you move',
  webDescription: 'Compare Multi Fleet Operators, Single Owner Operators and Self-Managed Drivers by where they work and what they drive. Connect to see the space, routes and locations they share with you.',
  searchDescription: 'Find fleet operators, owner operators and drivers. Compare their preferred routes and service areas, then build your transport network.',
  privateTitle: 'Dispatch Vehicles',
  privatePreviewTitle: 'Find space for your next load',
  privatePreviewDescription: 'Explore this example map to see how partners share space, routes and reported locations. Sign in to build your own dispatch network.',
});

export const signupBenefits = Object.freeze({
  business: [
    'See open space and routes your transporters share with you.',
    'Follow the shipments you agree on, from pickup to delivery.',
    'Find and connect with transporters from your workspace.',
  ],
  provider: [
    'Start with one vehicle you own or have permission to operate.',
    'Share available space and routes with customers you choose.',
    'Manage your fleet or work independently. Choose who sees your capacity updates.',
  ],
});

const independentDriver = {
  id: 'individual',
  label: 'Self-Managed Driver',
  heading: 'Show where you work. Choose who sees your updates.',
  summary: 'List the truck or van you drive with permission. Share space and route updates with the businesses you choose.',
  factIcons: ['search', 'shield', 'route', 'tracking'],
  facts: [
    ['Show where you want to work', 'Give your vehicle a clear profile and a preferred route or area. Help businesses understand the work you can support before they contact you.'],
    ['Choose who sees your vehicle updates', 'Share vehicle updates with selected partners. Work with one customer exclusively or several partners, and withdraw access when you need to.'],
    ['Report space on your route', 'Report estimated space on your current route and add a fresh cargo-space photo. Keep one future planned route ready with its own space estimate.'],
    ['Send progress updates for agreed loads', 'Agree on Tracking, report progress and capture fresh loading and unloading evidence. Open Support from the shipment when you need help.'],
  ],
  details: 'Discovery shows your preferred coverage, not your private capacity or current location. Use phone location or get help connecting compatible GPS, and choose the precision shared with partners. Estimated space for a future trip does not mean cargo has been loaded.',
  requirements: 'Use one vehicle you own or have permission to operate. Retire it before adding or restoring another one. National ID, business licence and location reviews are optional.',
  action: 'Create a provider account',
  href: '/signup?audience=PROVIDER',
};

export const platformAbout = Object.freeze({
  "title": "Coordinate freight with your transport partners",
  "body": "Find transport partners, share available space privately and follow agreed shipments to delivery.",
  "searchDescription": "Build a transport network, manage vehicles and drivers, and follow agreed shipments from pickup to delivery on Loadgistic.",
  "kicker": "Built around your transport network",
  "visualAlt": "A freight coordinator and transport team using connected devices to coordinate cargo vehicles.",
  "flow": [
    "Discover partners",
    "Coordinate vehicles",
    "Follow agreed loads"
  ],
  "detailsTitle": "Sharing, location and Tracking",
  "requirementsTitle": "Before you start",
  "transporterChoiceLabel": "How you work",
  "sections": [
    {id:'logistics',label:'Logistics providers'},
    {id:'transporters',label:'Transporters'},
  ],
  "audiences": [
    {
      "id": "shipping",
      "label": "Logistics providers",
      "heading": "Compare transporters. Plan the next load.",
      "summary": "Freight brokers, forwarders and third-party logistics teams can find transporters for customer loads and plan with the vehicle updates partners choose to share.",
      "factIcons": [
        "search",
        "map",
        "users",
        "tracking"
      ],
      "facts": [
        [
          "Find partners beyond your usual contacts",
          "Explore vehicles, preferred routes or areas, reviewed documents and shipment ratings. Connect with new transporters or invite the partners you already know."
        ],
        [
          "Compare available space and routes",
          "Compare shared available space, current routes, space estimates for one upcoming trip and reported locations. Check when each update was made before agreeing on a load."
        ],
        [
          "Plan dispatch with your team",
          "Filter vehicles across your connected transporters, coordinate with authorized teammates and start Tracking for the shipment you agree."
        ],
        [
          "Keep customers informed through delivery",
          "Follow progress and fresh loading and unloading evidence. Share an expiring Tracking link and code without opening up your private transport network."
        ]
      ],
      "details": "Vehicle space is an estimate; confirm availability and the load directly with your transporter. Tracking can use status updates alone or agreed location sharing. The shipment owner confirms unloading, and Support is available from the shipment.",
      "requirements": "Business network access opens after the current owner’s National ID, business licence and business location proof are approved.",
      "action": "Create a business account",
      "href": "/signup?audience=BUSINESS"
    },
    independentDriver,
    {
      ...independentDriver,
      id: 'owner',
      label: 'Single Owner Operator',
      heading: 'Put your own truck or van to work',
      summary: 'Show where you operate, connect with logistics providers and share available space on the trips you plan.',
      requirements: 'Keep your vehicle in your workspace while its ownership or permission documents are under review. You can share it once that proof is verified.',
    },
    {
      "id": "company",
      "label": "Multi Fleet Operator",
      "heading": "Manage your trucks and vans in one place",
      "summary": "Assign drivers, review space across your fleet and decide which vehicles each partner can see.",
      "factIcons": [
        "truck",
        "users",
        "network",
        "tracking"
      ],
      "facts": [
        [
          "Find the vehicle you need",
          "Move between list and map views, filter vehicles and open the capacity, assigned driver and location source for the vehicle you need."
        ],
        [
          "Assign drivers and set their access",
          "Assign drivers to vehicles and give them the capacity and Tracking permissions they need. Keep day-to-day reporting close to the people doing the work."
        ],
        [
          "Share the right vehicles with each partner",
          "Choose which connected businesses see each vehicle. Make exclusive access clear and withdraw sharing when a relationship changes."
        ],
        [
          "Follow deliveries with your drivers",
          "Coordinate agreed Tracking with drivers and shipment owners. Follow progress and fresh handover evidence through the shipment owner’s unloading confirmation."
        ]
      ],
      "details": "Set preferred routes for the fleet; individual vehicles can have their own preferred route or area. Keep current space separate from the space estimate for one future trip. Use phone location or assisted compatible GPS setup, choose location precision and contact Support from the shipment.",
      "requirements": "Each vehicle needs verified proof of ownership or permission before it can appear in Discovery or be shared with a partner. National ID, business licence and location reviews are optional.",
      "action": "Create a provider account",
      "href": "/signup?audience=PROVIDER"
    }
  ]
});
