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
    "Add an original song and the tracks that sampled, interpolated or parodied it. SampleViz draws the connections as an interactive graph you can rearrange, play and ask questions about.",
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

export const historian = {
  title: "Ask the music historian",
  intro:
    "Every visualization you save comes with a built-in music historian. Ask it about the connections you added and it tells you the story behind them.",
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
  ],
};

export const ctas = {
  primary: { label: "Create a visualization", to: "/create" },
  secondary: { label: "View my visualizations", to: "/my-viz" },
};
