// Every string on the public website, copied verbatim from
// `Cue Website.dc.html` (Section 4.3/8 of the handoff). Nothing here is
// paraphrased — the design bundle's copy is the source of truth.
export const siteCopy = {
  header: {
    wordmark: "Cue",
    menuLabel: "Menu",
    nav: [
      { href: "#about", label: "About" },
      { href: "#features", label: "Features" },
      { href: "#how", label: "How it works" },
      { href: "#faq", label: "FAQ" },
    ],
    downloadPill: "Download Cue on Android",
  },
  skipLink: "Skip to content",
  hero: {
    overline: "AI-powered assistive wearable",
    title: "Guiding Your Every Step.",
    subline: "Accessible assistance designed to help visually impaired users experience greater independence",
    cta: "Download Cue on Android",
    finePrint: "Free. Android only. No account needed to try.",
    // The app's real Guiding screen, with what Cue really says (2026-11-26):
    // its own alert wording (feet, a sidestep), a door alert and a turn.
    // Never "Path Clear" — Cue never tells anyone a path is safe.
    phoneMock: {
      time: "9:41",
      title: "Guiding",
      speaking: "Speaking",
      speakingDetail: "Guiding to Home.",
      camera: "Glasses camera",
      directionsTitle: "Directions",
      directionsDetail: "In 30 metres, turn right.",
      alertsLabel: "Live alerts",
      alerts: [
        { title: "Obstacle Ahead", detail: "Sofa ahead, move three feet right." },
        { title: "Obstacle Ahead", detail: "Door ahead, on your left." },
      ],
      repeat: "Repeat",
      stop: "Stop",
    },
  },
  about: {
    overline: "Meet Cue",
    title: "Smart Assistance. Greater Independence.",
    body: "Cue is an AI-powered assistive system worn like glasses. A camera reads the space ahead and a calm voice names the obstacle, the direction and the distance — so you choose a safer path yourself, without waiting for anyone's help.",
  },
  features: {
    title: "Key features",
    cards: [
      {
        icon: "scan-eye",
        // Solid palette discs on the navy cards (2026-11-26 dark website).
        iconBg: "#FFB703",
        iconColor: "#0F1F3D",
        title: "Obstacle Detection",
        body: "Detects obstacles in your path and gives an audio alert before you reach them.",
      },
      {
        icon: "volume-2",
        iconBg: "#1A7F8F",
        iconColor: "#FFFFFF",
        title: "Voice Alerts",
        body: "Clear voice instructions about detected obstacles and the direction they are in.",
      },
      {
        icon: "map-pin",
        iconBg: "#0B172E",
        iconColor: "#FFB703",
        title: "Location Awareness",
        body: "Helps you understand where you are and navigate unfamiliar places.",
      },
    ] as const,
  },
  howItWorks: {
    title: "How it works",
    steps: [
      { title: "Put on Cue", body: "Wear the glasses and start the system before heading out." },
      { title: "Cue understands the surroundings", body: "The camera reads the environment and detects obstacles." },
      { title: "Receive voice guidance", body: "A simple voice alert describes the obstacle, direction, and distance." },
      { title: "Move safely and independently", body: "Act on the alert and keep moving with confidence." },
    ],
  },
  download: {
    title: "Get CUE and Start Your Journey",
    body: "Download the CUE application on your Android device and experience accessible assistance designed to support safer, more independent navigation.",
    cta: "Download CUE",
    badge: "Android only · APK",
    finePrint: "Compatible with Android devices. An internet connection may be required for certain features.",
    /** New in Phase 3 (W6) — the design has no state for "no published
     * release yet"; this replaces the download button when that's true. */
    unavailable: "A download isn't available yet. Check back soon.",
  },
  faq: {
    title: "Frequently asked questions",
    items: [
      { q: "What is CUE?", a: "Cue is an assistive system worn like glasses. A camera reads the space in front of you and a voice tells you what is there." },
      { q: "How does CUE help users?", a: "It names the obstacle, the direction and the distance, so you can decide where to move without asking someone else." },
      { q: "Can CUE be used in unfamiliar or crowded places?", a: "Yes. Cue works indoors and outdoors, and tells you when an area is crowded so you can slow down." },
      { q: "How does CUE alert the user about obstacles?", a: 'With a short spoken alert through open-ear audio, for example "Sofa ahead, move three feet right."' },
      { q: "Is the CUE application available on Android?", a: "Yes. Cue is available for Android. You can download the application from this website." },
    ],
  },
  closingCta: {
    title: "Move with Confidence. Every Step.",
    body: "Experience accessible assistance designed to help you navigate more safely, confidently, and independently.",
    cta: "Download CUE",
  },
  footer: {
    tagline: "Cue is an AI-powered assistive system worn like glasses. It names what is ahead so you can decide where to move.",
    contactLabel: "Contact",
    contactEmail: "cue213133@gmail.com",
    legalLabel: "Legal",
    privacy: "Privacy Policy",
    terms: "Terms & Conditions",
    copyright: "© 2026 Cue. All rights reserved.",
  },
} as const;
