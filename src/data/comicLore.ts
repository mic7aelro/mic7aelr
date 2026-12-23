/**
 * Short lore entries for the comics hub.
 *
 * Each entry gives a short summary and lists the books in the collection that
 * hold the key stories for that entry. The goal is to answer "what do I read
 * for this character or event?". The entries do not try to cover the full
 * history of a character.
 *
 * `bookIds` can name a book that the owner added through the comics page and
 * that lives only in the database. A page drops an id that it cannot find.
 */
export type LoreKind = 'character' | 'team' | 'event' | 'setting';

export type LoreEntry = {
  slug: string;
  name: string;
  kind: LoreKind;
  universe: 'dc' | 'marvel';
  /** One line that tells what the entry is. */
  tagline: string;
  /** Two to four short paragraphs. */
  summary: string[];
  /** The first appearance, for a character or a team. */
  firstAppearance?: string;
  /** The creators of the character or the event. */
  createdBy?: string;
  /** The publication years, for an event. */
  published?: string;
  /** The books in the collection, in the suggested reading order. */
  bookIds: string[];
  /** The slugs of connected entries. */
  related: string[];
};

export const loreKindLabels: Record<LoreKind, string> = {
  character: 'Character',
  team: 'Team',
  event: 'Event',
  setting: 'Setting',
};

export const loreEntries: LoreEntry[] = [
  // DC
  {
    slug: 'batman',
    name: 'Batman',
    kind: 'character',
    universe: 'dc',
    tagline: 'Bruce Wayne, the detective who protects Gotham City.',
    firstAppearance: 'Detective Comics #27 (1939)',
    createdBy: 'Bill Finger and Bob Kane',
    summary: [
      'A criminal kills Thomas and Martha Wayne in front of their son, Bruce. Bruce trains his body and his mind for years. He then returns to Gotham City as Batman.',
      'Batman has no superpowers. He uses detective skill, preparation, and technology. He refuses to kill, and many of his best stories test that rule.',
      'Batman works with a family of allies: Alfred Pennyworth, James Gordon, and a series of partners who use the name Robin.',
    ],
    bookIds: [
      'batman-year-one', 'man-who-laughs', 'haunted-knight', 'long-halloween', 'dark-victory',
      'killing-joke', 'death-in-family', 'lonely-place-dying', 'hush', 'under-red-hood',
      'batman-ego', 'dark-knight-returns', 'batman-vol-1-the-court-of-owls', 'absolute-batman-1',
    ],
    related: ['joker', 'robin', 'superman', 'gotham-city', 'dark-nights-metal-saga'],
  },
  {
    slug: 'joker',
    name: 'The Joker',
    kind: 'character',
    universe: 'dc',
    tagline: 'The criminal who is the opposite of Batman in every way.',
    firstAppearance: 'Batman #1 (1940)',
    createdBy: 'Bill Finger, Bob Kane, and Jerry Robinson',
    summary: [
      'The Joker is the most famous enemy of Batman. His real name and his origin are not known. Different stories give different versions, and the Joker himself says that he prefers his past to be "multiple choice".',
      'The Joker causes chaos to prove that any person can become like him after one bad day. Batman refuses to kill him, so the conflict between them never ends.',
    ],
    bookIds: ['man-who-laughs', 'killing-joke', 'death-in-family', 'three-jokers', 'batman-who-laughs'],
    related: ['batman', 'robin', 'gotham-city'],
  },
  {
    slug: 'robin',
    name: 'Robin',
    kind: 'character',
    universe: 'dc',
    tagline: 'The name that Batman’s young partners carry.',
    firstAppearance: 'Detective Comics #38 (1940), as Dick Grayson',
    createdBy: 'Bill Finger, Bob Kane, and Jerry Robinson',
    summary: [
      'Dick Grayson is the first Robin. He later becomes Nightwing. Jason Todd is the second Robin. The Joker kills Jason in A Death in the Family, and Jason later returns as the Red Hood.',
      'Tim Drake is the third Robin. He finds out who Batman is, and he convinces Batman that Batman still needs a partner.',
    ],
    bookIds: ['dark-victory', 'death-in-family', 'lonely-place-dying', 'under-red-hood', 'three-jokers'],
    related: ['batman', 'joker'],
  },
  {
    slug: 'gotham-city',
    name: 'Gotham City',
    kind: 'setting',
    universe: 'dc',
    tagline: 'The corrupt city that Batman protects.',
    summary: [
      'Gotham City is a dark, crowded city on the east coast of the DC Universe. Organized crime and corrupt police control the city when Batman starts his mission.',
      'The early Batman stories show the change from a city of mob families, such as the Falcones and the Maronis, to a city of costumed criminals.',
    ],
    bookIds: ['batman-year-one', 'long-halloween', 'dark-victory', 'batman-vol-1-the-court-of-owls', 'absolute-batman-1'],
    related: ['batman', 'joker'],
  },
  {
    slug: 'superman',
    name: 'Superman',
    kind: 'character',
    universe: 'dc',
    tagline: 'Kal-El, the last son of Krypton, raised in Kansas.',
    firstAppearance: 'Action Comics #1 (1938)',
    createdBy: 'Jerry Siegel and Joe Shuster',
    summary: [
      'Jor-El sends his infant son to Earth just before the planet Krypton explodes. Jonathan and Martha Kent find the child and raise him as Clark Kent in Smallville, Kansas.',
      'Under the yellow light of the Sun, Clark has great strength, flight, and many other powers. He works as a reporter at the Daily Planet in Metropolis.',
      'Many writers use Superman to ask what a person with almost unlimited power must do with that power.',
    ],
    bookIds: ['all-star-superman', 'red-son', 'up-in-sky', 'superman-batman', 'kingdom-come', 'absolute-superman-1'],
    related: ['batman', 'justice-league', 'supergirl'],
  },
  {
    slug: 'supergirl',
    name: 'Supergirl',
    kind: 'character',
    universe: 'dc',
    tagline: 'Kara Zor-El, the cousin of Superman.',
    firstAppearance: 'Action Comics #252 (1959)',
    createdBy: 'Otto Binder and Al Plastino',
    summary: [
      'Kara Zor-El survives the destruction of Krypton and comes to Earth. Unlike Superman, she remembers Krypton, so she grew up with the loss of her world.',
    ],
    bookIds: ['woman-tomorrow', 'crisis-infinite-earths'],
    related: ['superman', 'crisis-on-infinite-earths'],
  },
  {
    slug: 'justice-league',
    name: 'The Justice League',
    kind: 'team',
    universe: 'dc',
    tagline: 'The main team of heroes in the DC Universe.',
    firstAppearance: 'The Brave and the Bold #28 (1960)',
    createdBy: 'Gardner Fox and Mike Sekowsky',
    summary: [
      'The Justice League joins the strongest heroes of the DC Universe. The core members are Superman, Batman, Wonder Woman, the Flash, Green Lantern, Aquaman, and the Martian Manhunter.',
      'The team stories often deal with trust. In Tower of Babel, an enemy steals the plans that Batman made to stop each member of the team.',
    ],
    bookIds: ['tower-babel', 'new-frontier', 'kingdom-come', 'blackest-night', 'dark-nights-metal'],
    related: ['superman', 'batman', 'green-lantern', 'the-flash'],
  },
  {
    slug: 'green-lantern',
    name: 'Green Lantern',
    kind: 'character',
    universe: 'dc',
    tagline: 'Hal Jordan, a test pilot with a ring powered by will.',
    firstAppearance: 'Showcase #22 (1959)',
    createdBy: 'John Broome and Gil Kane',
    summary: [
      'A dying alien gives Hal Jordan a power ring. The ring makes Hal a member of the Green Lantern Corps, a police force that protects the universe. The ring makes hard-light objects from the will of its wearer.',
      'Geoff Johns brings Hal back in Green Lantern: Rebirth. Johns then adds the emotional spectrum: a different Lantern Corps for each color and each emotion. That idea leads to Blackest Night.',
    ],
    bookIds: ['green-lantern-rebirth', 'blackest-night', 'absolute-green-lantern-1'],
    related: ['blackest-night-event', 'justice-league'],
  },
  {
    slug: 'the-flash',
    name: 'The Flash',
    kind: 'character',
    universe: 'dc',
    tagline: 'Barry Allen, the fastest man alive.',
    firstAppearance: 'Showcase #4 (1956)',
    createdBy: 'Robert Kanigher and Carmine Infantino',
    summary: [
      'Barry Allen is a police scientist. Lightning hits a shelf of chemicals in his lab, and the accident connects him to the Speed Force.',
      'Barry dies to save the multiverse in Crisis on Infinite Earths. He returns many years later. In Flashpoint, he changes the past to save his mother, and that change rewrites the DC Universe.',
    ],
    bookIds: ['crisis-infinite-earths', 'flashpoint', 'absolute-flash-1'],
    related: ['crisis-on-infinite-earths', 'flashpoint-event', 'justice-league'],
  },
  {
    slug: 'crisis-on-infinite-earths',
    name: 'Crisis on Infinite Earths',
    kind: 'event',
    universe: 'dc',
    tagline: 'The event that merges the DC multiverse into one universe.',
    published: '1985–1986',
    createdBy: 'Marv Wolfman and George Pérez',
    summary: [
      'The Anti-Monitor destroys one universe after another with a wave of antimatter. Heroes from many Earths unite to stop him.',
      'At the end, only one Earth remains, with one history. The Flash (Barry Allen) and Supergirl die in the story.',
      'DC uses this event to start its continuity again. Many later events, such as Infinite Crisis and Death Metal, refer back to this story.',
    ],
    bookIds: ['crisis-infinite-earths'],
    related: ['the-flash', 'supergirl', 'dark-nights-metal-saga'],
  },
  {
    slug: 'blackest-night-event',
    name: 'Blackest Night',
    kind: 'event',
    universe: 'dc',
    tagline: 'The dead of the DC Universe return as Black Lanterns.',
    published: '2009–2010',
    createdBy: 'Geoff Johns and Ivan Reis',
    summary: [
      'Nekron, a being of death, gives black power rings to dead heroes and villains. The rings bring the dead back as Black Lanterns.',
      'The Lantern Corps of every color must join together to stop Nekron.',
      'Read Green Lantern: Rebirth first. That book starts the story that leads to this event.',
    ],
    bookIds: ['green-lantern-rebirth', 'blackest-night'],
    related: ['green-lantern', 'justice-league'],
  },
  {
    slug: 'flashpoint-event',
    name: 'Flashpoint',
    kind: 'event',
    universe: 'dc',
    tagline: 'Barry Allen changes the past and breaks the timeline.',
    published: '2011',
    createdBy: 'Geoff Johns and Andy Kubert',
    summary: [
      'Barry Allen wakes up in a world where he has no powers. In this world, Thomas Wayne is Batman, and a war between the Atlanteans and the Amazons destroys Europe.',
      'Barry learns that he caused this world himself. He went back in time to save his mother. At the end of the event, DC starts the New 52 line.',
    ],
    bookIds: ['flashpoint'],
    related: ['the-flash', 'batman'],
  },
  {
    slug: 'dark-nights-metal-saga',
    name: 'The Dark Multiverse saga',
    kind: 'event',
    universe: 'dc',
    tagline: 'Scott Snyder’s story of the nightmare worlds under the multiverse.',
    published: '2017–2021',
    createdBy: 'Scott Snyder and Greg Capullo',
    summary: [
      'Under the multiverse is the Dark Multiverse: worlds made from fears, which normally die fast. Barbatos, a god of that place, uses Batman as a door into the main universe.',
      'Dark Nights: Metal brings in evil versions of Batman. The worst of them is the Batman Who Laughs. Dark Nights: Death Metal ends the story and changes the history of the whole multiverse.',
    ],
    bookIds: ['dark-nights-metal', 'batman-who-laughs', 'death-metal'],
    related: ['batman', 'crisis-on-infinite-earths', 'justice-league'],
  },
  {
    slug: 'absolute-universe',
    name: 'The Absolute Universe',
    kind: 'setting',
    universe: 'dc',
    tagline: 'A separate DC line where the heroes start with less.',
    published: '2024–',
    summary: [
      'The Absolute Universe is a new line of DC books with its own continuity. The main idea is that the heroes do not have the help that they had in the main universe, and their enemies are stronger.',
      'You do not need to read other DC books first. Each Absolute title starts at Volume 1.',
    ],
    bookIds: [
      'absolute-batman-1', 'absolute-batman-2', 'absolute-wonder-woman-1', 'absolute-wonder-woman-2',
      'absolute-superman-1', 'absolute-superman-2', 'absolute-martian-manhunter-1',
      'absolute-green-lantern-1', 'absolute-flash-1',
    ],
    related: ['batman', 'superman', 'green-lantern', 'the-flash'],
  },

  // Marvel
  {
    slug: 'thanos',
    name: 'Thanos',
    kind: 'character',
    universe: 'marvel',
    tagline: 'The Titan who wants to win the love of Death.',
    firstAppearance: 'The Invincible Iron Man #55 (1973)',
    createdBy: 'Jim Starlin',
    summary: [
      'Thanos is an Eternal from Titan, a moon of Saturn. He loves Mistress Death, the physical form of death in the Marvel Universe.',
      'In the Starlin stories, Thanos collects the six Infinity Gems. With the gems in the Infinity Gauntlet, he erases half of all life in the universe as a gift to Death.',
    ],
    bookIds: ['thanos-quest', 'infinity-gauntlet', 'infinity-war', 'infinity-crusade-1', 'infinity-crusade-2', 'infinity-entity'],
    related: ['infinity-gauntlet-event', 'silver-surfer', 'adam-warlock'],
  },
  {
    slug: 'adam-warlock',
    name: 'Adam Warlock',
    kind: 'character',
    universe: 'marvel',
    tagline: 'A created being who becomes the guardian of the Infinity Gems.',
    firstAppearance: 'Fantastic Four #66–67 (1967), as Him',
    createdBy: 'Stan Lee and Jack Kirby',
    summary: [
      'Scientists create Adam Warlock as a perfect human. Jim Starlin later makes him the main hero of the cosmic Marvel stories and the main enemy of Thanos.',
      'After Infinity Gauntlet, Adam forms the Infinity Watch to guard the gems. Infinity War and Infinity Crusade continue his story.',
    ],
    bookIds: ['infinity-gauntlet', 'infinity-war', 'infinity-crusade-1', 'infinity-crusade-2', 'infinity-entity'],
    related: ['thanos', 'infinity-gauntlet-event'],
  },
  {
    slug: 'infinity-gauntlet-event',
    name: 'The Infinity Gauntlet',
    kind: 'event',
    universe: 'marvel',
    tagline: 'Thanos holds all six Infinity Gems.',
    published: '1991',
    createdBy: 'Jim Starlin, George Pérez, and Ron Lim',
    summary: [
      'In Thanos Quest, Thanos takes the six Infinity Gems from the Elders of the Universe. In Infinity Gauntlet, he uses them to erase half of all life.',
      'Adam Warlock leads the surviving heroes and the cosmic beings against Thanos. The story continues in Infinity War and Infinity Crusade.',
    ],
    bookIds: ['thanos-quest', 'infinity-gauntlet', 'infinity-war', 'infinity-crusade-1', 'infinity-crusade-2'],
    related: ['thanos', 'adam-warlock', 'silver-surfer'],
  },
  {
    slug: 'silver-surfer',
    name: 'The Silver Surfer',
    kind: 'character',
    universe: 'marvel',
    tagline: 'Norrin Radd, the former herald of Galactus.',
    firstAppearance: 'Fantastic Four #48 (1966)',
    createdBy: 'Jack Kirby and Stan Lee',
    summary: [
      'Norrin Radd gives his freedom to Galactus to save his home planet, Zenn-La. As the Silver Surfer, he finds new planets for Galactus to eat.',
      'On Earth, the Fantastic Four help him to remember who he was. He turns against Galactus. Since then, he has travelled the universe as a lonely protector.',
    ],
    bookIds: ['silver-surfer-slott-omnibus', 'silver-surfer-black', 'infinity-gauntlet'],
    related: ['fantastic-four', 'thanos', 'annihilation-event'],
  },
  {
    slug: 'fantastic-four',
    name: 'The Fantastic Four',
    kind: 'team',
    universe: 'marvel',
    tagline: 'The first family of the Marvel Universe.',
    firstAppearance: 'Fantastic Four #1 (1961)',
    createdBy: 'Stan Lee and Jack Kirby',
    summary: [
      'Reed Richards, Sue Storm, Johnny Storm, and Ben Grimm get their powers from cosmic rays during a flight into space. They use their powers to explore, not only to fight.',
      'Jonathan Hickman’s run starts with Reed’s plan to "solve everything". That run starts the long story that ends in Secret Wars.',
    ],
    bookIds: [
      'fantastic-four-unthinkable', 'fantastic-four-hickman-1', 'fantastic-four-hickman-2',
      'fantastic-four-hickman-3', 'fantastic-four-hickman-4', 'secret-wars-2015',
    ],
    related: ['doctor-doom', 'silver-surfer', 'secret-wars-event'],
  },
  {
    slug: 'doctor-doom',
    name: 'Doctor Doom',
    kind: 'character',
    universe: 'marvel',
    tagline: 'Victor von Doom, the ruler of Latveria.',
    firstAppearance: 'Fantastic Four #5 (1962)',
    createdBy: 'Stan Lee and Jack Kirby',
    summary: [
      'Victor von Doom is a genius in both science and magic, and he is the ruler of the small country of Latveria. He blames Reed Richards for the accident that scarred his face.',
      'Doom believes that only he can save the world. In Secret Wars, he takes the power of the Beyonders and becomes God Emperor Doom.',
    ],
    bookIds: ['fantastic-four-unthinkable', 'fantastic-four-hickman-1', 'secret-wars-2015', 'one-world-under-doom'],
    related: ['fantastic-four', 'secret-wars-event'],
  },
  {
    slug: 'secret-wars-event',
    name: 'Secret Wars (2015)',
    kind: 'event',
    universe: 'marvel',
    tagline: 'The end of the multiverse and the rise of Battleworld.',
    published: '2015–2016',
    createdBy: 'Jonathan Hickman and Esad Ribić',
    summary: [
      'Incursions happen when two Earths from different universes collide. Each incursion destroys both universes. The Illuminati, a secret group of Marvel’s smartest heroes, cannot stop the incursions.',
      'When the last two Earths collide, Doom saves the pieces of many worlds and joins them into Battleworld, with himself as god.',
      'Read the Hickman Fantastic Four and Avengers runs first. Secret Wars is the end of both runs.',
    ],
    bookIds: [
      'fantastic-four-hickman-1', 'fantastic-four-hickman-4', 'avengers-hickman-1',
      'avengers-hickman-5', 'secret-wars-2015',
    ],
    related: ['doctor-doom', 'fantastic-four', 'avengers'],
  },
  {
    slug: 'avengers',
    name: 'The Avengers',
    kind: 'team',
    universe: 'marvel',
    tagline: 'Earth’s mightiest heroes.',
    firstAppearance: 'The Avengers #1 (1963)',
    createdBy: 'Stan Lee and Jack Kirby',
    summary: [
      'The Avengers join together to fight the threats that no single hero can stop. Captain America, Iron Man, and Thor are the core of the team.',
      'Hickman’s Avengers and New Avengers run in parallel. The Avengers grow into a large team to protect the world, and the Illuminati secretly try to stop the incursions.',
    ],
    bookIds: [
      'avengers-hickman-1', 'avengers-hickman-2', 'avengers-hickman-3', 'avengers-hickman-4',
      'avengers-hickman-5', 'civil-war-a-marvel-comics-event', 'secret-invasion',
    ],
    related: ['secret-wars-event', 'civil-war-event', 'hulk'],
  },
  {
    slug: 'civil-war-event',
    name: 'Civil War',
    kind: 'event',
    universe: 'marvel',
    tagline: 'The heroes split over a law that registers them.',
    published: '2006–2007',
    createdBy: 'Mark Millar and Steve McNiven',
    summary: [
      'A fight between young heroes and villains kills hundreds of people in Stamford, Connecticut. The government then passes the Superhuman Registration Act.',
      'Iron Man supports the law. Captain America refuses it and leads a resistance. The conflict splits the heroes into two sides.',
    ],
    bookIds: ['house-of-m-x-men-new-avengers', 'civil-war-a-marvel-comics-event', 'secret-invasion'],
    related: ['avengers', 'hulk'],
  },
  {
    slug: 'hulk',
    name: 'The Hulk',
    kind: 'character',
    universe: 'marvel',
    tagline: 'Bruce Banner, who changes into a monster when he gets angry.',
    firstAppearance: 'The Incredible Hulk #1 (1962)',
    createdBy: 'Stan Lee and Jack Kirby',
    summary: [
      'Gamma radiation from a bomb test hits the scientist Bruce Banner. After the accident, strong emotion changes him into the Hulk.',
      'In Planet Hulk, the Illuminati send the Hulk away into space. He lands on the planet Sakaar and becomes its king. In World War Hulk, he returns to Earth for revenge.',
    ],
    bookIds: ['planet-hulk', 'hulk-world-war-hulk'],
    related: ['avengers', 'civil-war-event'],
  },
  {
    slug: 'annihilation-event',
    name: 'Annihilation',
    kind: 'event',
    universe: 'marvel',
    tagline: 'A war for the survival of the Marvel cosmos.',
    published: '2006',
    createdBy: 'Keith Giffen, with Dan Abnett and Andy Lanning',
    summary: [
      'Annihilus comes out of the Negative Zone with a large fleet, the Annihilation Wave. The fleet destroys the Nova Corps and much of the known universe.',
      'Richard Rider, the last member of the Nova Corps, leads the defense. This event starts the modern cosmic Marvel line and leads to the modern Guardians of the Galaxy.',
    ],
    bookIds: ['annihilation'],
    related: ['silver-surfer', 'thanos'],
  },
  {
    slug: 'spider-man',
    name: 'Spider-Man',
    kind: 'character',
    universe: 'marvel',
    tagline: 'The name of Peter Parker and of Miles Morales.',
    firstAppearance: 'Amazing Fantasy #15 (1962)',
    createdBy: 'Stan Lee and Steve Ditko',
    summary: [
      'A radioactive spider bites Peter Parker. Peter does not stop a thief, and the same thief later kills his Uncle Ben. Peter learns that with great power there must also come great responsibility.',
      'Miles Morales first appears in Ultimate Fallout #4 (2011), by Brian Michael Bendis and Sara Pichelli. A different spider bites Miles, and he becomes a second Spider-Man in Brooklyn.',
    ],
    bookIds: [
      'spider-man-blue', 'miles-morales-ziglar-1', 'miles-morales-ziglar-2', 'miles-morales-ziglar-3',
      'miles-morales-ziglar-4', 'miles-morales-ziglar-5', 'miles-morales-ziglar-6', 'miles-morales-ziglar-7',
    ],
    related: ['avengers'],
  },
];

export const loreBySlug = new Map(loreEntries.map((entry) => [entry.slug, entry]));

/** The lore entries that list a book, for links from the book details. */
export function loreForBook(bookId: string) {
  return loreEntries.filter((entry) => entry.bookIds.includes(bookId));
}
