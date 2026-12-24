import type { RelationshipType } from "../types/song";

// All landing page copy and song data lives here so it can change without touching markup.
// Every connection below is a documented one. No album art is bundled: nodes show a
// generated record label. Add `albumArtUrl` to a song to show its real cover instead.

export interface GraphSong {
  id: string;
  title: string;
  artist: string;
  year: number;
  albumArtUrl?: string;
  original?: boolean;
}

export interface GraphLink {
  from: string;
  to: string;
  type: RelationshipType;
}

export interface LayoutSong extends GraphSong {
  x: number;
  y: number;
}

// Names and definitions match the Relationship Legend on the Create page.
export const relationshipCopy: Record<RelationshipType, { name: string; verb: string; definition: string }> = {
  sample: { name: "Sample", verb: "samples", definition: "Uses a portion of the original recording." },
  interpolation: { name: "Interpolation", verb: "interpolates", definition: "Re-records elements without using the original audio." },
  parody: { name: "Parody", verb: "parodies", definition: "Imitates the work for comic or critical effect." },
};

export const hero = {
  eyebrow: "Music sample relationship visualizer",
  title: "Visualize how your favorite songs are connected.",
  subtitle:
    "Add an original song and the tracks that sampled, interpolated or parodied it. Then keep going with the songs built on those. SampleViz draws the family tree, so you can play it, ask about it and share it.",
  graphCaption:
    "An example graph: the Amen Break, a six-second drum solo from a 1969 B-side, and three songs built on it. Drag a song to move it.",
};

// The Amen Break family, laid out like My Viz: originals on top, the songs that used them fanned out below.
export const amenGraph: { songs: LayoutSong[]; links: GraphLink[] } = {
  songs: [
    { id: "amen", title: "Amen, Brother", artist: "The Winstons", year: 1969, original: true, x: 250, y: 0 },
    { id: "psyche", title: "Psyché Rock", artist: "Pierre Henry & Michel Colombier", year: 1967, original: true, x: 520, y: 0 },
    { id: "mantronix", title: "King of the Beats", artist: "Mantronix", year: 1988, x: 0, y: 220 },
    { id: "nwa", title: "Straight Outta Compton", artist: "N.W.A", year: 1988, x: 250, y: 320 },
    { id: "futurama", title: "Futurama Theme", artist: "Christopher Tyng", year: 1999, x: 520, y: 220 },
  ],
  links: [
    { from: "amen", to: "mantronix", type: "sample" },
    { from: "amen", to: "nwa", type: "sample" },
    { from: "amen", to: "futurama", type: "sample" },
    { from: "psyche", to: "futurama", type: "interpolation" },
  ],
};

export const threeWaysIntro =
  "When you add a song to a graph, you choose how it relates to the original. Each kind of connection gets its own color.";

export const threeWays: {
  type: RelationshipType;
  newer: { title: string; artist: string; year: number };
  older: { title: string; artist: string; year: number };
  connector: string;
}[] = [
  {
    type: "sample",
    newer: { title: "Hotline Bling", artist: "Drake", year: 2015 },
    older: { title: "Why Can't We Live Together", artist: "Timmy Thomas", year: 1972 },
    connector: "is built on",
  },
  {
    type: "interpolation",
    newer: { title: "7 rings", artist: "Ariana Grande", year: 2019 },
    older: { title: "My Favorite Things", artist: "Rodgers & Hammerstein", year: 1959 },
    connector: "reworks",
  },
  {
    type: "parody",
    newer: { title: "Amish Paradise", artist: "“Weird Al” Yankovic", year: 1996 },
    older: { title: "Gangsta's Paradise", artist: "Coolio feat. L.V.", year: 1995 },
    connector: "sends up",
  },
];

export const familyTree: {
  eyebrow: string; title: string; intro: string; caption: string; songs: LayoutSong[]; links: GraphLink[];
} = {
  eyebrow: "Family trees",
  title: "Follow a sound through the decades",
  intro:
    "A song that samples can be sampled too. Add songs to any song in your graph, generation after generation, then switch to the timeline to see them in order of release.",
  caption: "An example: a 1979 funk groove becomes a Daft Punk single, and that single becomes a Kanye West hit.",
  songs: [
    { id: "cola", title: "Cola Bottle Baby", artist: "Edwin Birdsong", year: 1979, original: true, x: 0, y: 0 },
    { id: "harder", title: "Harder, Better, Faster, Stronger", artist: "Daft Punk", year: 2001, x: 360, y: 50 },
    { id: "stronger", title: "Stronger", artist: "Kanye West", year: 2007, x: 720, y: 100 },
  ],
  links: [
    { from: "cola", to: "harder", type: "sample" },
    { from: "harder", to: "stronger", type: "sample" },
  ],
};

// The same chain running down instead of across, for phones.
export const familyTreeOnPhones: LayoutSong[] = familyTree.songs.map((song, i) => ({ ...song, x: 0, y: i * 130 }));

export const sharing = {
  eyebrow: "Share",
  title: "Send your graph to anyone",
  intro: "Save a graph, press Share, and you get a public link with a preview picture of your family tree.",
  points: [
    { title: "No account needed to look", text: "Visitors can explore the graph, play the songs and ask the historian." },
    { title: "Only you can change it", text: "Your edits show up on the same link the next time someone opens it." },
    { title: "Turn it off whenever you like", text: "The link stops working, and your graph stays in your account." },
  ],
  message: "Look where the Amen Break ended up",
  previewTitle: "Amen, Brother by The Winstons: sample family tree",
  previewText: "See how it lives on in King of the Beats, Straight Outta Compton, Futurama Theme.",
  note: "Example of a shared link in a chat. How it looks depends on the app.",
};

export const historian = {
  title: "Ask the music historian",
  intro:
    "Every graph comes with a built-in music historian. Ask it about the connections you added and it tells you the story behind them.",
  note: "Example conversation. In the app, answers are written live for the graph you are viewing.",
  messages: [
    { role: "user" as const, text: "How is Amish Paradise connected to Stevie Wonder?" },
    {
      role: "assistant" as const,
      text: "In two steps. “Amish Paradise” (1996) is “Weird Al” Yankovic’s parody of Coolio’s “Gangsta’s Paradise” (1995). Coolio’s track interpolates “Pastime Paradise” from Stevie Wonder’s 1976 album Songs in the Key of Life, keeping its melody with new lyrics on top.",
    },
    { role: "user" as const, text: "Where was Gangsta's Paradise first heard?" },
    {
      role: "assistant" as const,
      text: "On the soundtrack of the 1995 film Dangerous Minds. It went on to win the Grammy for Best Rap Solo Performance.",
    },
  ],
  graph: {
    songs: [
      { id: "pastime", title: "Pastime Paradise", artist: "Stevie Wonder", year: 1976, original: true, x: 0, y: 0 },
      { id: "gangsta", title: "Gangsta's Paradise", artist: "Coolio feat. L.V.", year: 1995, x: 0, y: 170 },
      { id: "amish", title: "Amish Paradise", artist: "“Weird Al” Yankovic", year: 1996, x: 0, y: 340 },
    ] as LayoutSong[],
    links: [
      { from: "pastime", to: "gangsta", type: "interpolation" },
      { from: "gangsta", to: "amish", type: "parody" },
    ] as GraphLink[],
  },
};

export const galleryCopy = {
  eyebrow: "Example graphs",
  title: "Need an idea? Start with a classic",
  body: "Eight well-known connections to try building first. Open one to start a graph with the original song filled in.",
  cta: "Build this graph",
};

export const gallery: {
  title: string;
  root: string;
  rootArtist: string;
  year: number;
  descendants: { title: string; type: RelationshipType }[];
  // Each song was built on the one before it, instead of all of them on the root.
  chain?: boolean;
  query: string;
}[] = [
  {
    title: "The Amen Break family",
    root: "Amen, Brother",
    rootArtist: "The Winstons",
    year: 1969,
    descendants: [
      { title: "King of the Beats", type: "sample" },
      { title: "Straight Outta Compton", type: "sample" },
      { title: "Futurama Theme", type: "sample" },
    ],
    query: "Amen, Brother",
  },
  {
    title: "Three Paradises",
    root: "Pastime Paradise",
    rootArtist: "Stevie Wonder",
    year: 1976,
    descendants: [
      { title: "Gangsta's Paradise", type: "interpolation" },
      { title: "Amish Paradise", type: "parody" },
    ],
    chain: true,
    query: "Pastime Paradise",
  },
  {
    title: "Dido, looped",
    root: "Thank You",
    rootArtist: "Dido",
    year: 1999,
    descendants: [{ title: "Stan", type: "sample" }],
    query: "Thank You",
  },
  {
    title: "An organ from Miami",
    root: "Why Can't We Live Together",
    rootArtist: "Timmy Thomas",
    year: 1972,
    descendants: [{ title: "Hotline Bling", type: "sample" }],
    query: "Why Can't We Live Together",
  },
  {
    title: "Ray Charles, re-sung",
    root: "I Got a Woman",
    rootArtist: "Ray Charles",
    year: 1954,
    descendants: [{ title: "Gold Digger", type: "interpolation" }],
    query: "I Got a Woman",
  },
  {
    title: "Broadway to Billboard",
    root: "My Favorite Things",
    rootArtist: "Rodgers & Hammerstein",
    year: 1959,
    descendants: [{ title: "7 rings", type: "interpolation" }],
    query: "My Favorite Things",
  },
  {
    title: "That bassline",
    root: "Under Pressure",
    rootArtist: "Queen & David Bowie",
    year: 1981,
    descendants: [{ title: "Ice Ice Baby", type: "sample" }],
    query: "Under Pressure",
  },
  {
    title: "A tribute, sampled",
    root: "Every Breath You Take",
    rootArtist: "The Police",
    year: 1983,
    descendants: [{ title: "I'll Be Missing You", type: "sample" }],
    query: "Every Breath You Take",
  },
];

export const finalCta = {
  eyebrow: "Get started",
  title: "Build your first graph",
  body: "You bring the connections, SampleViz draws them.",
  steps: [
    { title: "Add the original song", text: "Paste its Spotify link and the title, artist and cover fill in." },
    { title: "Add the songs connected to it", text: "Mark each one as a sample, an interpolation or a parody." },
    { title: "Explore your graph", text: "Drag songs around, play them, and ask the historian about the connections." },
    { title: "Grow and share it", text: "Add the songs built on those songs, then save the graph and send a public link." },
  ],
};

export const ctas = {
  primary: { label: "Create a visualization", to: "/create" },
  secondary: { label: "View my visualizations", to: "/my-viz" },
};
