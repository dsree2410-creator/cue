// Design-gap screens (M11): no "Add a place" form or emergency-contact
// editor exists anywhere in the design bundle. Built from existing DS
// components; every string here is new and listed in
// docs/phase-2-report.md for approval.

// Final submission: a place is either an address found with Google Places,
// or your exact current GPS position (address from the phone's geocoder).
// Its real coordinates are saved; nothing is made up.
export const addPlaceCopy = {
  intro: "Find the place by its address or name, or save where you are standing now. Then give it a name.",
  addressLabel: "Address or place name",
  findAddress: "Find address",
  searching: (q: string) => `Searching for ${q}.`,
  found: (count: number) => (count === 1 ? "1 address found. Tap it to choose it." : `${count} addresses found. Tap the right one to choose it.`),
  noneFound: (q: string) => `Couldn't find ${q}. Try adding the area or city.`,
  searchUnavailable: "Address search isn't available right now. Check the internet, or save your current location instead.",
  searchNotConfigured: "Address search isn't set up yet. You can save your current location instead.",
  resultsHeading: "Choose the address",
  useCurrent: "Save my current location",
  locating: "Finding your exact location. Hold still.",
  located: (address: string | null) =>
    address ? `Got your location: ${address}. Give it a name, then save.` : "Got your location. No street address is known for it, so Cue will save its GPS position. Give it a name, then save.",
  locationFailed: "Cue could not find your location. Check that location is on, or try outdoors.",
  locationDenied: "Location permission is off, so Cue can't save where you are. Allow location for Cue in the phone's settings.",
  chosen: (name: string, address: string) => `Chosen: ${name}, ${address}. Check the name, then save.`,
  selectedTitle: "Location chosen",
  noAddress: "No street address known: saved by GPS position",
  nameLabel: "Name for this place",
  sayName: "Say the name",
  listening: "Say the name for this place.",
  heard: (name: string) => `Heard: ${name}.`,
  noVoice: "Voice input needs the microphone. Type the name instead.",
  save: "Save this place",
  cancel: "Cancel",
  saved: (name: string) => `${name} saved.`,
  saveFailed: "Couldn't save the place. Check the internet and try again.",
  nameRequired: "Say or type a name for this place first.",
  locationRequired: "Choose an address, or save your current location, first.",
  placeLimitReached: "You already have 20 saved places. Remove one before adding another.",
  iconLabel: "Choose an icon",
} as const;

/** Deleting a saved place: long press on Places (final submission). */
export const placesCopy = {
  rowHint: "Double tap to start guiding. Double tap and hold to delete.",
  deleteAction: "Delete place",
  confirmTitle: (name: string) => `Delete ${name}?`,
  confirmBody: "It will be removed from your saved places.",
  confirmSpoken: (name: string) => `Delete ${name}? Choose Delete or Cancel.`,
  delete: "Delete",
  cancel: "Cancel",
  kept: (name: string) => `${name} kept.`,
  deleted: (name: string) => `${name} deleted.`,
  deleteFailed: (name: string) => `Couldn't delete ${name}. Check the internet and try again.`,
} as const;

export const emergencyContactCopy = {
  title: "Emergency contacts",
  intro:
    "Cue calls these people in order when you use SOS. Priority 1 is called first. On the emergency screen, double-tap to switch to the next one before calling, or to call the next one during a call.",
  nameLabel: "Name",
  relationshipLabel: "Relationship",
  phoneLabel: "Phone number",
  priority: (n: number) => `Priority ${n}`,
  rowLabel: (n: number, name: string, relationship: string, phone: string) => `Priority ${n}: ${name}, ${relationship}, ${phone}`,
  addHeading: "Add a contact",
  editHeading: (name: string) => `Edit ${name}`,
  add: "Add contact",
  update: "Save changes",
  cancelEdit: "Cancel",
  moveUp: "Move up",
  moveDown: "Move down",
  edit: "Edit",
  remove: "Remove",
  moveUpLabel: (name: string) => `Move ${name} up`,
  moveDownLabel: (name: string) => `Move ${name} down`,
  editLabel: (name: string) => `Edit ${name}`,
  removeLabel: (name: string) => `Remove ${name}`,
  full: (max: number) => `You have ${max} emergency contacts, the most Cue allows. Remove one to add another.`,
  none: "No emergency contacts yet. Add at least one so SOS can call for help.",
  added: (name: string, n: number) => `${name} added as priority ${n}.`,
  updated: (name: string) => `${name} updated.`,
  removed: (name: string) => `${name} removed.`,
  moved: (name: string, n: number) => `${name} is now priority ${n}.`,
  saveFailed: "Couldn't save your emergency contacts. Check your connection and try again.",
  errors: {
    nameRequired: "Enter a name.",
    relationshipRequired: "Enter how you know this person.",
    phoneInvalid: "Enter a valid phone number, including the country code.",
  },
} as const;
