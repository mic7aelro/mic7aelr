# Michael Rodriguez portfolio

This project uses Next.js 16, React 19, TypeScript, and the App Router.

## Writing configuration

The `/writing` route provides public posts, comments, and comment reactions. The `/writing/admin` route provides the private author workspace.

Add these server environment variables in Vercel for production. Use `.env.local` for local development. Do not prefix these variables with `NEXT_PUBLIC_`.

```text
MONGODB_URI=
MONGODB_DB=portfolio
WRITING_ADMIN_USERNAME=
WRITING_ADMIN_PASSWORD=
WRITING_SESSION_SECRET=
```

Use a long random value for `WRITING_SESSION_SECRET`. Use a unique password for `WRITING_ADMIN_PASSWORD`. Store secret values in Vercel, not in GitHub.

MongoDB uses these collections:

- `writing_groups`
- `writing_areas`
- `writing_posts`
- `writing_comments`
- `writing_reactions`
- `writing_drafts`

The author writes and edits all text directly. The site sends no content to an external model.

### Comic lookup

The Add comic form can fill the fields from Open Library. Enter a title, an
ISBN, or an Amazon link. An Amazon book link contains the ISBN-10 as the ASIN,
so the server reads the ISBN from the link. Open Library needs no API key and
no account, so this feature adds no environment variable.

Open Library returns the data of one printing. The year is the year of that
printing, not the year of the first release. Search results include reprints
and translations. Check every value before you save.

The author session also protects the `/comics` route. Select **Author login** in the comics header to sign in. One session covers the writing pages and the comics pages.

## Ponder

The `/ponder` route lists small experiments with Jev and other AI models. Each experiment has its own route under `/ponder`. To add an experiment, add one item to `src/data/ponder.ts` and one route under `src/app/ponder`.

### Password and environment variables

Every page under `/ponder` and every route under `/api/ponder` needs a shared password. A visitor enters the password on the `/ponder` page. The server then sets a signed cookie that lasts 30 days. The **Lock** button in the header ends the session.

Add these server environment variables in Vercel for production. Use `.env.local` for local development. Do not prefix them with `NEXT_PUBLIC_`.

```text
PONDER_PASSWORD=
TYPESAFE_API_KEY=
```

- `PONDER_PASSWORD` is the shared password. Without it, Ponder stays locked. Changing the password ends every session.
- `TYPESAFE_API_KEY` is the Jev key. Without it, the games still open, but Jev is unavailable. The Christmas closet also uses this key.

The password route allows 10 tries each 10 minutes for each address.

### CFOP with Jev

The `/ponder/rubiks-cube` route solves a Rubik's Cube from a scramble.

- `src/lib/cube.ts` is the cube simulator.
- `src/lib/cfop-algs.ts` lists the algorithms: F2L, OLL, PLL, COLL, and Winter Variation.
- `src/lib/cfop-tables.ts` checks every algorithm in the simulator and builds the lookup tables.
- `src/lib/cfop-solve.ts` is the solver. Code recognizes each case and checks each step. Jev makes the choices that have no single right answer.
- `src/lib/jev.ts` is the Jev client. The server calls Jev. The browser never sees the API key.

Without `TYPESAFE_API_KEY`, the solver still works. It uses the shortest option at each choice, and the page says that Jev is unavailable.

Each solve makes up to 10 requests to Jev. The API route allows 10 solves each minute for each address.

Run `npm test` to check the simulator, the algorithm tables, and the solver.

## Christmas

The `/christmas` route asks for a name, then shows the present for that person on the same page. Each present also has its own address: `/christmas/marla`, `/christmas/mom`, `/christmas/dad`, `/christmas/mel`, `/christmas/robby` and `/christmas/nieces`. No page links to these routes, and search engines do not index them. The routes have no password.

- `src/data/christmas.ts` lists the presents. Change `gift` to change what a present shows.
- `src/lib/christmas-names.ts` finds the present for a name. This repository is public, so `src/data/christmas.ts` holds a hash of each name. To add a name, run this command and put the result in `names`:

  ```bash
  node --input-type=module -e "import { hashName } from './src/lib/christmas-names.ts'; console.log(hashName('NAME'))"
  ```

- `src/lib/paper-tear.ts` holds the geometry of the tear.
- `src/components/christmas/paper.ts` draws the paper on a canvas.

### Verse jar

The `/christmas/verse-jar` route takes any word and gives a Bible verse. It uses no AI, and it sends no text to a server.

- `src/data/verses.ts` holds the verses and the words of each theme. The text is the King James Version.
- `src/lib/verse-match.ts` finds verses for a word. It looks for a theme first, then for the word in the verses. If it finds nothing, it uses a verse that is good on any day.
- `src/lib/shake.ts` reads the motion of the phone. A phone sends motion data only over HTTPS or from `localhost`.

### Snow globe

The `/christmas/snow-globe` route is a snow globe for Mel. She shakes the phone, the snow falls, a music box plays, and an affirmation comes. It uses no AI, and it sends nothing to a server.

- `src/data/affirmations.ts` holds the words. Each one stands on a place in the Bible, in simple words. The first shake always gives the first line. Do not change the `id` of a line, because the browser keeps it.
- `src/lib/snow-globe-save.ts` gives each line one time before a line comes again. The kept words stay in the browser.
- `src/lib/music-box.ts` makes the music. The tune is "Silent Night" (1818), one phrase for each shake.
- `src/components/christmas/globe/` draws the globe with three.js. `CHILDREN` in `figures.ts` is the number of children next to the mother.

### Jets grid

The `/christmas/jets-grid` route is a grid game about players of the Jets. Each square needs a player who fits two clues. A new grid comes every day.

- `src/lib/jets-grid.ts` holds the clues, the rules and the search.
- The game is easy on purpose. The decade clues start with the 2000s. No clue asks for the weight, the offensive line or the number of seasons. Each square has at least two well-known players since 2000. Players from 1960 to now are still correct answers for the other clues.
- The game saves only the seed of a grid. When you change the clues, increase `RULES` and keep the old lists, so that the saved grids stay the same.
- `src/data/jets-players.json` holds the players. `scripts/build-jets-data.mjs` makes this file from the public nflverse data (CC BY 4.0). The page must show the name of this source.
- The roster data starts in 1960, the draft data in 1980 and the season data in 1999. The clues say so where it matters.
- A right answer lands face down in its square. A tap turns the card and shows its rarity and its overall, from 70 to 100. The overall is also the points, so the best grid gives 900. A Pink Diamond or better comes out of a pack, and the player walks out of the tunnel (`Walkout.tsx`). A tap skips to the card. The overalls of the rarities follow NBA 2K. After a reload, all cards are face up.
- `scripts/find-jets-faces.mjs` finds the public photo of each Jet and writes only its id to `src/data/jets-faces.json`. The photos stay on the servers of the NFL and ESPN. Almost all Jets since 2010 have a photo. A player without a photo gets a card with a large overall.
- In the history, a tap on a grid opens it with its clues and cards.
- The team logos come from the public image server of ESPN. This repository holds no logos. If a logo does not load, the name of the team shows.

- `src/lib/jets-rarity.ts` gives each answer a card, from Gold to GOAT. The game estimates how many fans would think of the player. Fewer fans means a better card. A Dark Matter card or better opens from a pack.
- `src/lib/jets-save.ts` holds the daily grid, the unlimited grid and the history. All of it stays in the browser of the player.

### Pretend phone

The `/christmas/phone` route is a pretend phone. A child calls a friend from the contacts, the phone rings, and the child accepts the call.

- `src/data/phone.ts` lists the friends.
- The calls are in the private bucket `christmas_phone`. `scripts/upload-phone-calls.mjs` puts them there. This repository holds no video, sound or picture of the characters.
- A name of the nieces on `/christmas` opens the phone. `src/lib/phone-gate.ts` checks the name on the server and sets a signed cookie. Without the cookie, the phone goes to `/christmas`, and the server sends no call.
- `src/lib/ringtone-synth.ts` makes the ringtone.

### Fitting room

The `/christmas/fitting-room` route is a fitting room for Marla. She adds a photo and screenshots of clothes, and an AI model makes a picture of her in the clothes.

- The photos, the clothes and the looks stay in the browser. The server sends them to the AI Gateway of Vercel for one look and does not keep them. Each request asks for a company that does not train on the pictures.
- The first visit shows an example: Marla, a Birkin, and Marla with the Birkin. The three pictures are in the private bucket `christmas_closet`, not in this repository. `scripts/upload-closet-example.mjs` puts them there.
- `Compare.tsx` shows a look with a line between the old photo and the new look.
- The closet stores looks and pieces on shelves in the same browser. A piece can come from a screenshot or from a shop link.
- `src/app/api/christmas/closet/link/route.ts` reads a shop link. It loads the page and up to six photos, then Jev chooses the best photo and the shelf. Without `TYPESAFE_API_KEY`, the first photo is the choice. The server sends only shop photos to Jev, never a photo of Marla.
- The closet shows the logos of the shops that work with a link. `SHOPS` in `src/lib/shop-link.ts` holds the list. Test a shop on the live site before you add it, because some shops refuse only the live server. The logos come from public servers, so this repository holds no shop logos. If a logo does not load, the name of the shop shows.
- Many shops refuse to share a page with a server. The closet then keeps the link and asks for a screenshot.
- Zara refuses its pages, but its photo server answers. On an iPhone, hold the photo, tap Copy, then tap Paste in the closet. The clipboard gives the address of the photo.
- For Revolve and Coach, `photosOfCode` makes the photo address from the item code in the link. A Coach link has a color code only after a person chooses a color.
- `src/lib/public-fetch.ts` connects only to public servers.
- `src/lib/closet.ts` holds the instructions for the model. `src/app/api/christmas/closet/route.ts` holds the models and the daily limit.
- The project needs no AI key, because Vercel gives each request a token. The free credit of the AI Gateway starts after you add a credit card in the Vercel dashboard. When the free credit ends, the fitting room shows a message.

### Garden

The `/christmas/garden` route holds voice notes for Mom. A plant grows while its note plays, and it stays grown after that. Each time Mom plays the note again, 12 more wildflowers grow around the plant. One plant has space for the flowers of 60 more times. The sky follows the time of day.

- `src/data/garden.ts` lists the notes and their plants.
- `src/components/christmas/garden/plants.ts` builds the plants, and `garden-view.ts` draws the garden. `meadow.ts` grows the wildflowers.
- `src/lib/garden-save.ts` holds the rules of the save. The browser keeps the save, and a cookie of the server keeps a copy, because Safari can delete the storage of a page after seven days without a visit. The database does not keep it, so each device has its own garden.
- The recordings stay in the MongoDB bucket `christmas_garden`. They have no passcode, so anyone who has the address of the page can play them.

To upload the recordings, keep them outside this repository. Give each file the id of its note, for example `meal-prayer.m4a`. Then run `node --env-file=.env.local scripts/upload-garden-notes.mjs <folder> --apply`.

### Flight deck

The `/christmas/flight-deck` route is a flight game. The pilot tilts the phone to steer and presses the screen to shoot. The game works only on a wide screen. Before a mission, the pilot holds the phone in a comfortable way and presses Start. That position is the center of the steering.

- `src/lib/flight/levels.ts` builds the missions. Each of the two campaigns has 45 missions.
- `src/lib/flight/sim.ts` holds the rules. It draws nothing, so `flight.test.ts` can fly every mission with a test pilot.
- Over the sea, a ship that touches the water crashes, and the mission is lost. Near the water, the ship goes down more slowly and the pilot gets a warning. The gauge on the left shows the altitude.
- `src/lib/flight/tilt.ts` turns the angles of the phone into steering and removes the shake of the hand.
- `src/lib/flight/synth.ts` makes the sounds of the guns and the explosions. The game loads no sound files.
- `src/components/christmas/flight` draws the ships and the worlds, and plays the sounds. `surfaces.ts` draws the textures, `props.ts` builds the scenery and `sky-bodies.ts` draws the suns and the planets.
- `FLIGHT_MESSAGES` in `src/data/christmas.ts` holds messages that show after a mission. `CEREMONY_MESSAGE` holds a message for the ceremony.
- Each of the four ships has an award. The pilot wins it after a win against the giant of every world with that ship. After the fourth award, a ceremony opens a secret ship. `src/lib/flight/save.ts` holds these rules, and `trophy-room.ts` draws the trophy case and the ceremony.

The browser keeps the progress of the game. The songs stay in the MongoDB bucket `christmas_music`. The music needs `MONGODB_URI`. `src/lib/flight/playlist.ts` chooses the songs by their titles. Each ship has its own first song in a mission. Outside a mission, only The Throne Room plays.

The songs have no passcode now. Anyone who has the address of the game can play them. To add a passcode, set this server environment variable. Then the server sends a song only after the visitor enters the passcode.

```text
DAD_MUSIC_PASSCODE=
```

To upload the songs, keep the MP3 files outside this repository and run `node scripts/upload-flight-music.mjs <folder> --apply`. The file name becomes the title in the game. To start a song at a later time, cut the file before you upload it.
