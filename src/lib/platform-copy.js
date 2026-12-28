// Shared app-owned copy. Do not translate transporter records or recipient names.
export const publicWorkspaceIntro = Object.freeze({
  title: 'One freight platform for transporters and logistics teams',
  description: 'Explore how transporters manage their fleets and share available cargo space so logistics teams can assign loads to vehicles and track deliveries.',
  mobile: 'Move freight together on Loadgistic',
  mobileDescription: 'Explore how transporters manage fleets and share cargo space while logistics teams assign and track shipments.',
});

export const capacityIntroduction = Object.freeze({
  title: 'Find freight transporters on your routes',
  webDescription: 'Compare fleets, drivers and service areas. Connect with transporters to see which vehicles have room for your customers’ freight.',
  searchDescription: 'Find fleet operators, owner operators and drivers. Compare their preferred routes and service areas, then build your transport network.',
  privateTitle: 'Dispatch Vehicles',
  privatePreviewTitle: 'Find the right vehicle for your next load',
  privatePreviewDescription: 'Compare available space, routes and departure times. Sign in to dispatch vehicles your transporters share with you.',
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

export const platformAbout = Object.freeze({
  title: 'About Loadgistic',
  body: 'Loadgistic brings logistics teams and transporters together to match freight with available vehicles and follow each shipment from pickup to delivery.',
  searchDescription: 'Find transporters, manage a fleet and share available cargo space privately. Plan dispatch and track shipments with your partners on Loadgistic.',
  visualAlt: 'A dispatcher and a driver working beside a freight vehicle.',
  sections: [
    {
      id: 'logistics',
      label: 'Logistics Teams',
      summary: 'Find transporters for your routes. Compare the space they share, dispatch a vehicle and keep your customer informed.',
      action: 'Create a business account',
      href: '/signup?audience=BUSINESS',
    },
    {
      id: 'transporters',
      label: 'Transporters',
      summary: 'Manage one vehicle or a fleet. Assign drivers, report available space and choose which partners see your routes and location.',
      action: 'Create a transporter account',
      href: '/signup?audience=PROVIDER',
    },
  ],
});
