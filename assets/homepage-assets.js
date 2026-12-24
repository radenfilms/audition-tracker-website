/* Central asset map for the cinematic homepage.
   Swap a path here when real photography or product screens arrive.
   Keep originals elsewhere; serve these optimised files. */
window.AT_HOME_ASSETS = {
  hero: {
    desktop: "assets/cinematic/hero-actor-stage.webp",
    mobile: "assets/cinematic/hero-actor-stage-mobile.webp",
    alt: "An actor standing alone on a dark theatre stage under a warm spotlight",
    focal: "70% 55%",
    mobileFocal: "50% 42%"
  },
  work: [
    {
      id: "rehearsing",
      src: "assets/cinematic/actor-rehearsing.webp",
      alt: "An actor rehearsing alone at home with script pages",
      line: "The hours spent preparing.",
      focal: "32% 40%"
    },
    {
      id: "self-tape",
      src: "assets/cinematic/actress-self-tape.webp",
      alt: "An actress recording a late-night self-tape at home",
      line: "The late-night self-tapes.",
      focal: "68% 42%"
    },
    {
      id: "waiting",
      src: "assets/cinematic/actor-audition-waiting.webp",
      alt: "An actor waiting outside an audition room with sides",
      line: "The waiting.",
      focal: "28% 45%"
    },
    {
      id: "outcome",
      src: "assets/cinematic/actress-waiting-for-outcome.webp",
      alt: "An actress checking her phone beside a rain-streaked window",
      line: "The uncertainty.",
      focal: "72% 40%"
    },
    {
      id: "courage",
      src: "assets/cinematic/actor-quiet-determination.webp",
      alt: "An actor walking towards an audition with a script under his arm",
      line: "The courage to keep putting yourself out there.",
      focal: "62% 40%"
    }
  ],
  clarity: {
    src: "assets/cinematic/clarity-actor-preparing.webp",
    alt: "An actor peacefully preparing a script in a sunlit apartment",
    focal: "35% 40%"
  },
  patterns: {
    src: "assets/cinematic/patterns-actress-discovery.webp",
    alt: "An actress recognising something encouraging while looking at her phone",
    focal: "62% 38%"
  },
  confidence: {
    src: "assets/cinematic/confidence-actor-walking.webp",
    alt: "An actor walking through a city street in warm morning light",
    focal: "70% 35%"
  },
  financials: {
    src: "assets/cinematic/financials-actor-business.webp",
    alt: "A freelance actor reviewing notes, receipts and a laptop at home",
    focal: "38% 42%"
  },
  founder: {
    src: "assets/cinematic/founder-marko.webp",
    alt: "Marko Raden, actor and founder of Audition Tracker",
    focal: "50% 28%"
  },
  closing: {
    desktop: "assets/cinematic/closing-actor-golden-light.webp",
    mobile: "assets/cinematic/closing-actor-golden-light-mobile.webp",
    alt: "An actor walking through a backstage doorway towards warm golden light",
    focal: "72% 55%",
    mobileFocal: "50% 62%"
  },
  screens: {
    home: { src: "assets/Screenshots/home.jpg", alt: "Audition Tracker Home screen with upcoming auditions", w: 470, h: 980 },
    auditions: { src: "assets/Screenshots/auditions.jpg", alt: "Auditions list with status, dates and attachments", w: 470, h: 980 },
    calendar: { src: "assets/Screenshots/calendar.jpg", alt: "Calendar with Month and Agenda views", w: 470, h: 1024 },
    stats: { src: "assets/Screenshots/stats.jpg", alt: "Statistics page with booking rate and outcome chart", w: 470, h: 980 },
    statsActivity: { src: "assets/Screenshots/stats-activity.jpg", alt: "Statistics page with monthly activity and sources", w: 470, h: 1024 },
    contacts: { src: "assets/Screenshots/contacts.jpg", alt: "Contacts page with booking history for each casting contact", w: 470, h: 968 },
    financials: { src: "assets/Screenshots/financials.jpg", alt: "Financials page for income, expenses and reports", w: 1206, h: 2622 },
    measurements: { src: "assets/Screenshots/measurements.jpg", alt: "Measurements page for casting and fittings", w: 1206, h: 2622 },
    connectDashboard: {
      src: "assets/cinematic/connect-dashboard.webp",
      alt: "Audition Tracker Connect Requests dashboard with demo tour requests and live statuses",
      w: 700,
      h: 340
    }
  },
  stories: [
    {
      id: "the-professional",
      title: "The Professional",
      description: "A short film about treating the work as a craft, even on the days nobody is watching.",
      poster: "assets/cinematic/stories/the-professional.webp?v=20261224h",
      audio: "assets/cinematic/stories/the-professional.mp3?v=20261223c",
      video: null,
      status: "audio"
    },
    {
      id: "rejection",
      title: "The Rejection That Wasn’t a Rejection",
      description: "A short film about the audition that did not book, and the door it still left open.",
      poster: "assets/cinematic/stories/rejection-that-wasnt.webp?v=20261224h",
      video: null,
      status: "preview"
    },
    {
      id: "switch-off",
      title: "The Actor Who Couldn’t Switch Off",
      description: "A short film about carrying a scene home, and learning when to put it down.",
      poster: "assets/cinematic/stories/couldnt-switch-off.webp?v=20261224h",
      video: null,
      status: "preview"
    },
    {
      id: "type",
      title: "The Actor Who Didn’t Know Her Type",
      description: "A short film about seeing the roles you keep being asked to play.",
      poster: "assets/cinematic/stories/didnt-know-his-type.webp?v=20261224h",
      video: null,
      status: "preview"
    },
    {
      id: "bad-year",
      title: "The Actor Who Thought It Was a Bad Year",
      description: "A short film about a year that felt empty until the work was counted properly.",
      poster: "assets/cinematic/stories/thought-it-was-a-bad-year.webp?v=20261224h",
      video: null,
      status: "preview"
    },
    {
      id: "waiting",
      title: "The Actor Who Was Waiting",
      description: "A short film about the quiet stretch between tapes, and choosing to stay ready.",
      poster: "assets/cinematic/stories/who-was-waiting.webp?v=20261224h",
      video: null,
      status: "preview"
    }
  ]
};
