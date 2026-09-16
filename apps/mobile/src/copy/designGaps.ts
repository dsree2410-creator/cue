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
  intro: "This is who Cue calls when you use SOS.",
  nameLabel: "Name",
  relationshipLabel: "Relationship",
  phoneLabel: "Phone number",
  save: "Save emergency contact",
  saved: (name: string) => `${name} saved as your emergency contact.`,
  errors: {
    nameRequired: "Enter a name.",
    relationshipRequired: "Enter how you know this person.",
    phoneInvalid: "Enter a valid phone number, including the country code.",
  },
} as const;
