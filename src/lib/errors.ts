const messages: Record<string,string> = {
  INVALID_COVER_VIDEO:'Enter a YouTube video link or clear the field to remove the cover video.',
  BUSINESS_MANAGER_NAME_REQUIRED:'Add the business owner’s first name in Account details before submitting their National ID.',
  VERIFICATION_REVIEW_NOTE_REQUIRED:'Enter a reason or a next step for the person who submitted this document.',
  VERIFICATION_SUBJECT_CHANGED:'The account details changed. Submit a new document for the current details.',
  ACCOUNT_HANDLE_UNAVAILABLE:'That handle is already in use. Choose another.',
  INVALID_ACCOUNT_HANDLE:'Use 2–64 lowercase letters, numbers, underscores or hyphens for your handle.',
  INVALID_PUBLIC_ACCOUNT_NAME:'Enter a public account name of up to 140 characters.',
  INVALID_PUBLIC_ACCOUNT_IDENTITY:'Enter a public account name and handle.',
  CONTACT_NAME_REQUIRED:'Enter a person or company name (up to 100 characters).',
  TRACKING_MODE_LOCKED:'The agreed tracking mode cannot be changed.',
  VEHICLE_TRACKING_REVIEW_HOLD:'This vehicle is under review. You can continue active shipments. Contact Loadgistic Support before starting new work.',
  TRACKING_OWNER_SHARES_ACCESS:'Choose one registered shipment owner. Share guest access using a separate link and code.',
  TRACKING_REGISTERED_OWNER_REQUIRED:'Choose an existing shipper or broker account as the shipment owner.',
  TRACKING_EMAIL_SHARING_RETIRED:'Share a Tracking link and its separate code instead of adding guest emails.',
  TRACKING_LINK_REQUIRED:'Open the shipment’s current tracking link and enter its code.',
  TRACKING_OWNER_APPROVAL_REQUIRED:'The shipment owner must approve unloading before this shipment can finish.',
  TRACKING_HANDOVER_PROOF_REQUIRED:'Take a photo before recording loading or unloading.',
  TRACKING_PROOF_CAPTURE_REQUIRED:'Take a photo in Loadgistic before saving this update.',
  TRACKING_PROOF_CAPTURE_EXPIRED:'This camera capture expired. Take a new photo.',
  TRACKING_PROOF_CAPTURE_CHANGED:'This shipment changed. Refresh Tracking and take a new photo for the current step.',
  TRACKING_PROOF_CAPTURE_FORBIDDEN:'Only the driver assigned to this shipment can take the photo.',
  CARGO_PHOTO_CAPTURE_REQUIRED:'Take a new photo with the camera in Loadgistic.',
  PHOTO_IMAGE_INVALID:'The photo could not be read. Take a new photo and try again.',
  TRACKING_LOADING_PROOF_REQUIRED:'Record loading with photo proof before continuing the shipment.',
  TRACKING_SESSION_EXPIRED:'Tracking access ended. Open the link and enter its code again.',
  TRACKING_APPROVAL_FORBIDDEN:'Only the authorized shipment owner can approve unloading.',
  TRACKING_NOT_READY_FOR_APPROVAL:'Unloading and its photo proof must be saved before approval.',
  TRACKING_APPEAL_NOT_READY:'Appeals are available while waiting for unloading approval.',
  TRACKING_APPEAL_REASON_REQUIRED:'Explain the approval problem in 5 to 1,000 characters.',
  TRACKING_INVESTIGATION_REQUIRED:'Choose a decision and record what you checked.',
  TRACKING_APPEAL_CLOSED:'This appeal has already been resolved. Refresh its history.',
  TRACKING_STAFF_RELEASE_REQUIRED:'Ask the team to review and release this agreed tracking session.',
  TRACKING_DELIVERY_DATE_REQUIRED:'Choose the expected delivery date agreed with the shipment owner.',
  TRACKING_DELIVERY_DATE_LOCKED:'The agreed delivery date is locked after loading. Ask the team to review a change.',

  INVALID_SHARING_MODE:'Choose who can see this vehicle.',
  EXCLUSIVE_EMAIL_REQUIRED:'Enter the one email that can see this vehicle.',
  EXCLUSIVE_RECIPIENT_ONLY:'This vehicle is exclusive to one email. Change its sharing setting before adding other access.',

  SUPPORT_ASSIGNEE_UNAVAILABLE:'Choose an active, available support team member.',
  SUPPORT_ASSIGNEE_AT_CAPACITY:'That team member is at their chat limit. Choose someone else.',
  INVALID_SUPPORT_RESOLUTION:'Enter a closing note of up to 500 characters.',
  INVALID_BROKERAGE_ASSIGNEE:'Choose an active brokerage team member.',
  INVALID_TRANSPORT_REQUEST:'Check your route, name and phone number.',
  INVALID_TRANSPORT_FOLLOW_UP:'Choose a status and keep your note under 1,000 characters.',
  TRANSPORT_REQUEST_CHANGED:'Another team member updated this record. Reload before saving your changes.',
  TRANSPORT_REQUEST_UNAVAILABLE:'We could not confirm your request. Please try again.',
  INVALID_TRANSPORT_VIEW:'Choose a valid request list.',
  VEHICLE_OWNER_INACTIVE:'The provider account must be active before this vehicle can return to service.',
  INVALID_WORKSPACE_CORRECTION:'Enter a business name of 2–120 characters and a reason of 5–500 characters.',
  WORKSPACE_CHANGED:'The business name changed while you were editing. Reload and review it before trying again.',
  INVALID_LIFECYCLE_COMMAND:'Check the fields and enter a reason of 5–500 characters.',
  LIFECYCLE_CONFIRMATION_REQUIRED:'Confirm the action before continuing.',
  LIFECYCLE_OPERATION_FAILED:'We could not confirm the change. Check the record before trying again.',
  TRUCK_HAS_ACTIVE_TRACKING:'Resolve active Tracking before changing or retiring this vehicle.',
  SINGLE_TRUCK_LIMIT:'You can use one vehicle at a time. Use Change vehicle for a replacement.',
  TRUCK_CHANGED:'Your current vehicle changed. Refresh before trying again.',
  TRUCK_CHANGE_REQUIRED:'Use Change vehicle to replace your current vehicle.',
  TRUCK_CHANGE_CONFIRMATION_REQUIRED:'Confirm that you want to replace your current vehicle.',
  INVALID_VEHICLE_USE_BASIS:'Choose whether the vehicle is owned, financed, or used with permission.',
  INVALID_DRIVING_MODE:'Choose whether you drive a vehicle.',
  DRIVER_ASSIGNED:'Unassign your current vehicle before switching to fleet-only work.',
  DRIVING_MODE_UPDATE_FAILED:'We could not confirm your driving preference. Refresh and try again.',
  PROVIDER_VERIFICATION_REQUIRED:'One vehicle can go live without reviewed documents. Verify ownership or an eligible operating licence before taking more vehicles live.',
  TRUCK_NOT_LIVE:'This vehicle is still a draft. Its provider needs to choose Go live before sharing capacity.',
  LOCATION_SOURCE_PENDING:'The selected GPS device needs a new location before capacity can be shared. Check its connection or choose another location source in Fleet.',
  PROVIDER_AUTHORITY_UNAVAILABLE:'We could not check the vehicle verification right now. Refresh and try again.',
  AUTHORITY_SOURCE_NOT_APPROVED:'Approve a current document before confirming this vehicle relationship.',
  AUTHORITY_SOURCE_MISMATCH:'This document does not match the vehicle, provider or relationship being reviewed.',
  AUTHORITY_ALREADY_CONFIRMED:'This relationship is already confirmed. Refresh its review history.',
  AUTHORITY_ALREADY_REVOKED:'This relationship review has already been revoked.',
  AUTHORITY_CONTEXT_CHANGED:'The vehicle or document changed. Reload and check the current details before confirming.',
  AUTHORITY_REVIEW_NOTE_REQUIRED:'Record what you checked before confirming the relationship.',
  AUTHORITY_EXPIRY_REQUIRED:'Enter the permission or licence expiry date.',
  AUTHORITY_EXPIRY_INVALID:'Choose a current expiry date within the document’s validity.',
  AUTHORITY_HOLDER_BASIS_REQUIRED:'Confirm whether the provider owns the vehicle or is buying it through financing.',
  INVALID_AUTHORITY_FACT:'Choose the relationship supported by this document and confirm your checks.',
  INVALID_PUBLICATION_STATE:'Choose Go live or Move to draft.',
  INDEPENDENT_MULTIPLE_CURRENT_TRUCKS:'Your vehicle records need a correction. Contact Support.',
  TRACKING_TERMINAL:'Completed or cancelled Tracking cannot be changed.',
  TRACKING_CHANGED:'This Tracking changed while you were editing. Reload and review it before trying again.',
  TRACKING_ASSIGNMENT_UNCHANGED:'Choose another vehicle or update its Driver assignment first.',
  TRACKING_ROUTE_LOCKED:'The route cannot be changed after Loading begins.',

  INVALID_PORTRAIT_COMMAND:'That photo action is not available. Reload and try again.',
  PORTRAIT_REQUIRED:'Choose a Driver photo to upload.',
  PORTRAIT_IMAGE_INVALID:'Choose a valid, still JPG, PNG or WebP photo under 25 megapixels.',
  PORTRAIT_CONSENT_REQUIRED:'Confirm that you agree to make this photo public.',
  PORTRAIT_UPLOAD_BUSY:'An earlier photo upload is still pending. Try again later.',
  SUPPORT_UPLOAD_BUSY:'Several files are still uploading. Wait before trying again.',
  SUPPORT_ATTACHMENT_FAILED:'We could not confirm the attachment. Check the conversation before trying again.',
  PORTRAIT_OPERATION_FAILED:'We could not confirm the photo change. Reload to check your current photo.',
  INVALID_ACCOUNT_DETAILS:'Enter a name of 2–100 characters and a valid phone number, or leave the phone blank.',
  ACCOUNT_DETAILS_FAILED:'Account details could not be saved. Please try again.',
  INVALID_DRIVER_CONTACT:'Enter a driver name, valid email, and contact phone number.',
  DRIVER_ALREADY_IN_FLEET:'This driver already belongs to your fleet. Use Driver access to manage them.',
  INVITATION_LIMIT_REACHED:'Your fleet has 100 pending invitations. Cancel unused invitations before adding more.',
  INVITATION_NOT_AVAILABLE:'This invitation has expired, was cancelled, or belongs to another email. Ask the fleet owner for a new invitation.',
  DRIVER_ACCOUNT_CONFLICT:'This account already belongs to a provider or another workspace. Contact support before changing fleets.',
  FLEET_DRIVER_OPERATION_FAILED:'We could not save the driver change. Please try again.',
  INVALID_CREDENTIALS: 'The email or password is incorrect.',
  FORBIDDEN: 'You do not have permission to perform that action.',
  NOT_FOUND: 'The requested record was not found.',
  INVALID_SERVICE_MODE: 'Loadgistic currently supports Road Freight shipments only.',
  INVALID_TRACKING_MODE: 'Choose Status only or Status and approximate location.',
  INVALID_TRACKING_CODE: 'That tracking code is invalid or has expired.',
  INVALID_EMAIL: 'Enter a valid customer owner email address.',
  SHIPMENT_PARTY_EMAILS_MUST_DIFFER: 'Use a different email for the shipper and receiver.',
  INVALID_CARGO_SUMMARY: 'Describe the cargo in 3 to 500 characters.',
  INVALID_DELIVERY_DATE: 'Delivery cannot be before pickup.',
  INVALID_TRACKING_MODE_CHANGE: 'This tracking mode cannot be changed that way.',
  TRACKING_LOCATION_REQUIRED: 'The Driver device location did not resolve to a current area.',
  TRACKING_LOCATION_NOT_ENABLED: 'This shipment uses status updates. Choose the current shipment status instead.',
  TRACKING_GPS_LOCATION_AUTOMATIC: 'This shipment uses the vehicle’s GPS device for location.',
  TRACKING_DEVICE_LOCATION_REQUIRED: 'Approximate tracking location accepts only the assigned Driver device location.',
  ASSIGNED_DRIVER_LOCATION_REQUIRED: 'The assigned Driver must make this travel update from their workspace.',
  INVALID_APPROXIMATE_LOCATION: 'Refresh the approximate device location and try again.',
  DEVICE_LOCATION_DRIVER_ONLY: 'Only the assigned Driver may update this vehicle location.',
  TRACKING_ACCESS_DENIED: 'That email, Tracking code, and one-time code could not be verified.',
  INVALID_TRACKING_RECIPIENTS: 'Enter no more than 20 valid additional tracking emails.',
  TRACKING_RECIPIENTS_CLOSED: 'Tracking parties cannot be changed after this shipment is complete.',
  TRACKING_RECIPIENT_EXISTS: 'That email already has access to this shipment.',
  TRACKING_RECIPIENT_LIMIT: 'This shipment already has the maximum number of tracking parties.',
  TRACKING_OWNER_RECIPIENT_REQUIRED: 'The customer owner must remain authorized for this shipment.',
  INVALID_DISTRIBUTION_MODE: 'Choose how this shipment should be shared.',
  INVALID_MOVEMENT_SCOPE: 'Choose Local or Long-distance routes.',
  LOCALITY_REQUIRED: 'Choose an Ethiopian city, town, or local area from the search results.',
  INVALID_LOCALITY: 'Choose a valid Ethiopian place from the search results.',
  INVALID_SERVICE_RADIUS: 'Choose an operating radius from 5 to 100 km.',
  INVALID_ETHIOPIA_POINT: 'Place pickup and drop-off pins within Ethiopia.',
  INVALID_PRICE_MODE: 'Choose a valid pricing option.',
  FIXED_PRICE_REQUIRED: 'Enter the fixed amount in Ethiopian birr.',
  TARGET_PRICE_REQUIRED: 'Enter the target amount in Ethiopian birr.',
  MISSING_REQUIRED_FIELDS: 'Complete the required fields.',
  PROVIDER_REQUIRED: 'Choose a provider for a direct request.',
  INVALID_PROVIDER: 'The selected provider is invalid.',
  BUSINESS_PARTY_REQUIRED: 'Choose the other Business from the search results.',
  EXTERNAL_PARTY_REQUIRED: 'Enter the external shipper or receiver name.',
  INVALID_BUSINESS_PARTY: 'The selected Business is invalid.',
  INVALID_ETB_AMOUNT: 'Enter a valid amount in Ethiopian birr.',
  INVALID_STATUS_TRANSITION: 'That status change is not allowed from the current status.',
  NOTE_REQUIRED: 'Enter a note before saving.',
  INVALID_VEHICLE: 'Choose one of your active vehicles.',
  INVALID_VEHICLE_INPUT: 'Complete the vehicle details and try again.',
  INVALID_VEHICLE_MAKE: 'Enter a vehicle make between 2 and 60 characters.',
  INVALID_VEHICLE_MODEL: 'Enter a vehicle model between 1 and 60 characters.',
  INVALID_VEHICLE_PLATE: 'Enter a plate number between 2 and 32 characters.',
  INVALID_VEHICLE_CONFIGURATION: 'Choose a supported cargo configuration.',
  SHIPMENT_VEHICLE_REQUIRED: 'Choose a vehicle with an assigned driver before starting this shipment.',
  CAPACITY_CONFIGURATION_REQUIRED: 'A fleet owner must configure this vehicle before it can return On Duty.',
  CAPACITY_AVAILABLE_SPACE_CONFIGURATION_REQUIRED: 'Ask your fleet owner to enter available space before marking this vehicle Available.',
  CAPACITY_DRIVER_LOCATION_REQUIRED: 'The assigned Driver must allow device location before this vehicle can be published.',
  CAPACITY_LOCATION_ACTIVE_REQUIRED: 'Set this vehicle to Empty or Partial before refreshing its public location.',
  CAPACITY_REPORT_CHANGED: 'The vehicle or trip plan changed. Refresh and try again.',
  CAPACITY_REVIEW_CHANGED: 'This space review has changed. Refresh the vehicle and check its available space again.',
  INVALID_CAPACITY_STATUS: 'Choose Empty, Partial, or Off Duty.',
  INVALID_AVAILABLE_PERCENT: 'Enter 1% to 99% of space still free.',
  INVALID_CAPACITY_INPUT: 'Some capacity details are invalid. Check the selected route or area and try again.',
  PLANNED_ROUTE_REQUIRED: 'Choose the cities for the current route.',
  INVALID_CAPACITY_JOURNEY_TIME: 'Enter a valid journey date and time.',
  INVALID_TRIP_ORDER: 'Choose distinct cities. If adding times, enter a complete window that fits the vehicle’s schedule.',
  INVALID_CAPACITY_JOURNEY_RANGE: 'Journey arrival must be at or after departure.',
  INVALID_AVAILABILITY_GEOMETRY: 'Choose an availability route or service area.',
  DRIVER_REQUIRED_FOR_CAPACITY: 'Assign a driver to this vehicle before publishing capacity.',
  SUPABASE_PROVIDER_CAPACITY_PUBLISH_FAILED: 'Capacity could not be saved right now. Your changes are still here; please retry.',
  SUPABASE_PROVIDER_REGULAR_CAPACITY_ADD_FAILED: 'Preferred route could not be saved right now. Your changes are still here; please retry.',
  SUPABASE_PROVIDER_REGULAR_CAPACITY_REMOVE_FAILED: 'Preferred route could not be removed right now. Please retry.',
  ACCEPTED_LOADS_REQUIRED: 'Choose which shipments you accept.',
  CAPACITY_AREA_REQUIRED: 'Allow the Driver device location before publishing this vehicle.',
  INVALID_CAPACITY_RADIUS: 'Choose a valid area.',
  CAPACITY_ROUTE_POINTS_REQUIRED: 'Choose two to five cities for this route.',
  CAPACITY_AREA_BOUNDARY_INVALID:'Choose surrounding cities in order around the edge, without crossing lines.',
  CAPACITY_AREA_BOUNDARY_REQUIRED: 'Choose three to five surrounding cities for this area.',
  CAPACITY_PLACE_DUPLICATE: 'Choose each city only once in this route or area.',
  INVALID_CAPACITY_VISIBILITY: 'Choose Public or Partners.',
  INVALID_ROUTE_DATE: 'The selected travel day cannot be in the past.',
  PLANNED_SPACE_STATUS_REQUIRED: 'Choose Full or Partial cargo space for the planned route.',
  ROUTE_ENDPOINTS_REQUIRED: 'Complete both cities for the route, or leave both blank.',
  INVALID_ROUTE_INTENT: 'Choose Anywhere or Specific route.',
  FREIGHT_LOAD_TYPE_REQUIRED: 'Choose whether this shipment needs the whole vehicle or only part of it.',
  RECEIVER_CONTACT_REQUIRED: 'Add the receiver first name and phone before assigning this shipment.',
  RECEIVER_CONTACT_NOT_READY: 'Receiver contact can be added after the shipment is agreed.',
  LOAD_PROOF_ALREADY_REQUESTED: 'Shipment proof has already been requested.',
  INVALID_INTEREST: 'Choose an interested transporter for this proof.',
  ROUTE_LOCATIONS_MUST_DIFFER: 'Origin and destination branches must be different.',
  CORRIDOR_ALREADY_EXISTS: 'That preferred route is already saved.',
  CAPACITY_ROUTE_ALREADY_EXISTS: 'That preferred route is already saved.',
  REGULAR_CAPACITY_LIMIT: 'This vehicle already has a preferred route. Edit or remove it first.',
  REGULAR_TRUCK_DRIVER_REQUIRED: 'Open Preferred route from your vehicle. Contact Loadgistic if you cannot see it.',
  TRUCK_DRIVER_CHANGED: 'Vehicle assignment changed. Refresh the vehicle, then try again.',
  INVALID_PROOF_TYPE: 'Choose a valid proof type.',
  FILE_REQUIRED: 'Choose a file to upload.',
  FILE_TOO_LARGE: 'The file is larger than the allowed limit.',
  UNSUPPORTED_FILE_TYPE: 'Upload a JPG, PNG, WebP, or PDF file.',
  FILE_CONTENT_MISMATCH: 'The file contents do not match the selected file type.',
  UPLOAD_REJECTED: 'This file did not pass the security check. Choose another file.',
  UPLOAD_SCANNER_UNAVAILABLE: 'File upload is temporarily unavailable. Try again later.',
  UPLOAD_SCANNER_NOT_CONFIGURED: 'File upload is temporarily unavailable. Try again later.',
  PRIVATE_STORAGE_QUARANTINE_FAILED: 'File upload is temporarily unavailable. Try again later.',
  PRIVATE_STORAGE_WRITE_FAILED: 'The private file could not be stored. Try again.',
  PRIVATE_STORAGE_READ_FAILED: 'The private file is temporarily unavailable.',
  NOT_DIRECT_REQUEST: 'Only a direct request can be accepted from this action.',
  DIRECT_REQUEST_NOT_PENDING: 'This direct request has already been handled.',
  INVALID_STATUS: 'Choose a valid review status.',
  APPLICATION_ALREADY_REVIEWED: 'This application already has a final review outcome.',
  PAYMENT_PROOF_ALREADY_REVIEWED: 'This payment proof already has a final review outcome.',
  INVALID_VERIFICATION_TYPE: 'Choose a verification type that matches this profile or Driver.',
  TRUCK_AUTHORIZATION_DETAILS_REQUIRED: 'Choose the authorized vehicle and a future expiry date.',
  VERIFICATION_DOCUMENT_REQUIRED: 'Enter the document name and attach the verification document.',
  VERIFICATION_ALREADY_SUBMITTED: 'This verification already has a pending or approved request.',
  VERIFICATION_ALREADY_REVIEWED: 'This verification request already has a final decision.',
  REVIEW_NOT_ALLOWED: 'Only the verified customer owner can review a provider within 30 days of completion.',
  REVIEW_DISPUTE_NOT_ALLOWED: 'Only one-, two-, or three-star reviews can be disputed.',
  REVIEW_ALREADY_DISPUTED: 'This review already has a dispute on record.',
  REVIEW_DISPUTE_REASON_REQUIRED: 'Explain the dispute in at least five characters.',
  ISSUE_NOTE_REQUIRED: 'Describe the shipment issue before saving.',
  PROOF_NOT_ALLOWED_FOR_STATUS: 'Proof files are accepted only for loading, unloading, or an issue.',
  INVALID_RATING: 'Choose a rating from one to five.',
  LOW_RATING_NOTE_REQUIRED: 'Add a note explaining a one-, two-, or three-star rating for administrator review.',
  REVIEW_ALREADY_SUBMITTED: 'This Business has already reviewed the other participant for this shipment.',
  INVALID_RATING_REVIEW_STATUS: 'Choose Publish or Dismiss for this rating.',
  RATING_REVIEW_NOTE_REQUIRED: 'Record an investigation note before completing this rating review.',
  RATING_ALREADY_REVIEWED: 'This rating already has a final review outcome.',
  PASSWORD_TOO_SHORT: 'Use a password with at least 10 characters.',
  EMAIL_ALREADY_EXISTS: 'An account already exists for that email.',
  INVALID_APPLICATION_TYPE: 'Choose a valid business or provider type.',
  SUBSCRIPTION_NOT_FOUND: 'No subscription is assigned to this workspace yet.',
  SUBSCRIPTION_ACCESS_REQUIRED: 'This account is not linked to a transport workspace.',
  BILLING_RETIRED: 'This feature is no longer available.',
  SPONSORED_ACCESS_BUSINESS_ONLY: 'Sponsored free access is available only to approved Businesses.',
  PAYMENT_NOT_REQUIRED: 'This feature is no longer available.',
  PUBLIC_SUPPORT_CLOSED: 'Live support is available to transport providers in their dashboard.',
  INVALID_PLATFORM_CONTROLS: 'Choose a valid mode and a daily count between 1 and 8.',
  ACCESS_ACTIVATION_CONFIRMATION_REQUIRED: 'This feature is no longer available.',
  PLATFORM_CONTROLS_FAILED: 'Settings could not be saved. Please try again.',
  FEATURED_AUTOMATION_FAILED: 'The daily selection could not be prepared. Please try again.',
  FEATURED_DRIVER_DUPLICATE: 'Choose each driver only once for this day.',
  INVALID_NETWORK_TARGET: 'Choose an eligible Business or transport provider.',
  INVALID_NETWORK_ACTION: 'Choose a valid network action.',
  NETWORK_RELATIONSHIP_NOT_FOUND: 'That network relationship was not found.',
  NETWORK_REQUEST_NOT_ACTIONABLE: 'That network request is no longer available.',
  ADMIN_SELF_SUSPENSION_DENIED: 'An administrator cannot suspend their own account.',
  INVALID_ADMIN_RECORD_TYPE: 'Choose a supported account or vehicle record.',
  INVALID_ADMIN_OPERATIONS_VIEW: 'Choose a supported platform record view.',
  INVALID_SUPPORT_CATEGORY: 'Choose what you need help with.',
  INVALID_SUPPORT_MESSAGE: 'Enter a message of up to 2,000 characters.',
  SUPPORT_MESSAGE_REQUIRED: 'Enter a message before sending.',
  SUPPORT_MESSAGE_TOO_LONG: 'Keep the support message under 2,000 characters.',
  SUPPORT_MESSAGE_RATE_LIMITED: 'Too many messages were sent. Wait a minute and try again.',
  SUPPORT_CONVERSATION_ALREADY_OPEN: 'Your current support conversation is already open.',
  SUPPORT_CONVERSATION_CLOSED: 'This support conversation is closed.',
  SUPPORT_CONVERSATION_NOT_WAITING: 'That conversation has already been assigned.',
  SUPPORT_AGENT_UNAVAILABLE: 'Set yourself available before taking another conversation.',
  SUPPORT_AGENT_AT_CAPACITY: 'Close an assigned conversation before taking another.',
  INVALID_SUPPORT_AGENT_LIMIT: 'Choose an agent limit from 1 to 20 open conversations.',
  INVALID_SUPPORT_VIEW: 'Choose Assigned, Waiting, or Closed support conversations.'
  ,INVALID_PRIVATE_CONTACT_EMAIL: 'Enter a valid email address.'
  ,INVALID_CALLBACK_PHONE: 'Enter a valid callback phone number, or leave it blank.'
  ,CALLBACK_PHONE_REQUIRED: 'Enter a callback phone number so our team can reconnect if the chat is interrupted.'
  ,SHARED_CAPACITY_ACCESS_DENIED: 'That email and one-time code could not be verified.'
  ,GUEST_CONVERSATION_ALREADY_OPEN: 'A conversation for this email is already open. Use the recovery code to return to it.'
  ,GUEST_SUPPORT_ACCESS_DENIED: 'That email and recovery code could not be verified.'
  ,GUEST_FILE_SCANNING_REQUIRED: 'File sharing is temporarily unavailable. Send the written message and our team will follow up.'
  ,FEATURED_DATE_INVALID: 'Choose a valid feature date.'
  ,FEATURED_TIKTOK_URL_INVALID: 'Enter a secure TikTok link, or leave it blank.'
  ,FEATURED_DAY_NOT_FOUND: 'That featured day could not be found. Reload and try again.'
  ,FEATURED_DAY_NOT_PUBLISHED: 'Publish this programme before changing its TikTok Live status.'
  ,FEATURED_TIKTOK_REQUIRED: 'Add a TikTok Live link before changing its broadcast status.'
  ,FEATURED_BROADCAST_STATE_INVALID: 'That TikTok Live status change is not available.'
  ,FEATURED_BROADCAST_ALREADY_ENDED: 'This TikTok Live broadcast is already marked ended.'
  ,FEATURED_BROADCAST_NOT_SCHEDULED: 'This day has no scheduled TikTok Live to start.'
  ,FEATURED_BROADCAST_NOT_LIVE: 'Mark the TikTok broadcast Live before ending it.'
  ,SUPABASE_FEATURED_BROADCAST_FAILED: 'We could not save the TikTok Live status. Reload and try again.'
  ,FEATURED_PROVIDER_REQUIRED: 'Choose at least one eligible transporter before publishing.'
  ,FEATURED_PROVIDER_DUPLICATE: 'Each transporter can appear only once per day.'
  ,FEATURED_PROVIDER_INVALID: 'One of the selected transporters is no longer based in this city or town.'
  ,FEATURED_PROVIDER_INELIGIBLE: 'One of the selected transporters no longer meets the review requirements.'
  ,FEATURED_HEADLINE_INVALID: 'Keep the featured-transporter headline between 3 and 90 characters.'
  ,FEATURED_INTRODUCTION_INVALID: 'Keep the featured-transporter introduction between 10 and 240 characters.'
  ,FEATURED_BROADCAST_TIME_INVALID: 'Choose valid livestream start and end times.'
  ,FEATURED_BROADCAST_WINDOW_INVALID: 'The livestream end time must be later than its start time.'
  ,FEATURED_SCHEDULE_MODE_INVALID: 'Choose Automatic or Manual scheduling.'
  ,FEATURED_SCHEDULE_TIME_INVALID: 'Choose valid daily schedule times.'
  ,FEATURED_SCHEDULE_WINDOW_INVALID: 'Keep the programme between 10:30 PM and 11:59 PM EAT.'
  ,FEATURED_SPONSOR_BREAK_COUNT_INVALID: 'Choose between zero and four sponsor mentions.'
  ,FEATURED_TARGET_COUNT_INVALID: 'Choose between 1 and 8 Transport Providers.'
  ,FEATURED_TARGET_COUNT_MISMATCH: 'Select the exact number of Transport Providers set for this programme.'
  ,FEATURED_TRUCK_THEME_INVALID: 'Choose the vehicle type assigned to this date.'
  ,FEATURED_TRUCK_INVALID: 'One selected vehicle is no longer available.'
  ,FEATURED_TRUCK_DUPLICATE: 'Each vehicle can appear only once in a programme.'
  ,FEATURED_TRUCK_INELIGIBLE: 'One selected vehicle no longer has a public transporter contact.'
  ,FEATURED_DRIVER_REQUIRED: 'Assign an active Driver to every featured vehicle.'
  ,FEATURED_SPONSOR_BREAK_FREQUENCY_INVALID: 'Place an interlude after every 2, 3, or 4 vehicles.'
  ,FEATURED_SPONSOR_BREAK_DURATION_INVALID: 'Choose a one- or two-minute sponsor mention.'
  ,FEATURED_SCHEDULE_CAPACITY_EXCEEDED: 'These Transport Providers and sponsor mentions do not fit inside 10:30 PM–11:59 PM EAT.'
  ,FEATURED_MANUAL_SCHEDULE_INVALID: 'Give every selected Transport Provider a valid start and end time.'
  ,FEATURED_MANUAL_SCHEDULE_INCOMPLETE: 'Give every selected Transport Provider one programme interval.'
  ,FEATURED_MANUAL_SCHEDULE_OUTSIDE_SESSION: 'Keep manual times between 10:30 PM and 11:59 PM EAT.'
  ,FEATURED_MANUAL_SCHEDULE_TOO_SHORT: 'Give every Transport Provider at least 10 minutes.'
  ,FEATURED_MANUAL_SCHEDULE_OVERLAP: 'Provider times cannot overlap or change programme order.'
  ,FEATURED_MANUAL_BREAK_INVALID: 'Use at most four sponsor mentions, each no longer than two minutes.'
  ,SPONSORSHIP_DATE_RANGE_INVALID: 'Choose an inclusive sponsored-placement period of no more than one year.'
  ,SPONSORSHIP_POSITION_INVALID: 'Choose sponsored position 1 through 5.'
  ,SPONSORSHIP_KIND_INVALID: 'Choose a Loadgistic transporter or an outside advertiser.'
  ,SPONSORSHIP_PROVIDER_INVALID: 'Choose an eligible Loadgistic transporter.'
  ,SPONSORSHIP_PROVIDER_INELIGIBLE: 'That transporter no longer meets the public review requirements.'
  ,SPONSOR_NAME_INVALID: 'Enter an advertiser name between 2 and 100 characters.'
  ,SPONSOR_DESCRIPTION_INVALID: 'Enter a clear advertiser description between 10 and 240 characters.'
  ,SPONSOR_WEBSITE_INVALID: 'Enter a complete HTTPS website address.'
  ,SPONSOR_CONTACT_REQUIRED: 'Add an HTTPS website or public phone number for this advertiser.'
  ,SPONSORSHIP_OVERLAP: 'That sponsor or sponsored position is already scheduled during part of this period.'
  ,SPONSORSHIP_NOT_FOUND: 'That sponsored placement no longer exists.'
  ,PROVIDER_BASE_REGION_REQUIRED: 'Choose the transporter’s region or city administration.'
  ,PROFILE_IMAGE_REQUIRED: 'Choose a transporter profile image.'
  ,PROFILE_IMAGE_TYPE_INVALID: 'Upload a JPG, PNG, or WebP transporter image.'
};

export function errorMessage(error: unknown) {
  const code = error instanceof Error ? error.message : 'UNKNOWN_ERROR';
  return messages[code] || messages[code.split(':')[0]] || 'Something went wrong. Please try again.';
}
