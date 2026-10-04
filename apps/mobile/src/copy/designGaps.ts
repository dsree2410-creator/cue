// Design-gap screens (M11): no "Add a place" form or emergency-contact
// editor exists anywhere in the design bundle. Built from existing DS
// components; every string here is new and listed in
// docs/phase-2-report.md for approval.

export const addPlaceCopy = {
  intro: "Say the name of the place, then hold still while Cue records where you are.",
  listening: "Listening for the name of the place.",
  heard: (name: string) => `Heard: ${name}.`,
  typedFallbackLabel: "Or type the name",
  recordingLocation: "Recording your location. Hold still.",
  locationRecorded: (name: string) => `${name} saved. Cue found your location.`,
  locationFailed: "Cue could not find your location. Try again outdoors or with location on.",
  save: "Save this place",
  cancel: "Cancel",
  nameRequired: "Say or type a name for this place first.",
  placeLimitReached: "You already have 20 saved places. Remove one before adding another.",
  iconLabel: "Choose an icon",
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
