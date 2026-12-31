# Content Desk

From an idea to a finished post, for every kind of content.

**Start:** double-click `Start Content Desk.command`, or run `npm start` and open http://localhost:4310

Needs a Mac on macOS 26 or later, Node 24 or later, ffmpeg and the Xcode command line tools.

`npm run bottles` and `npm run tools` copies Node, ffmpeg, Whisper and the browser that draws the videos into the `tools` folder of the app, with every library they need. A copy of the whole folder then works on another Apple silicon Mac without installing anything. The folder is about 380 MB and stays out of git.

- `npm run build:native` builds the Mac helper for speech and text images
- `npm test` runs the cutting and question tests, `npm run check` checks the types
- `data/` holds the database and all recordings. Back it up. It is not in git.

**Claude (optional):** add an API key in Settings. It is checked first, then kept in `~/.config/content-hub/claude.env`, outside the project and readable only by this Mac user. Settings also lists every use with its cost. Without a key there, `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart` works too.
Settings has a model for each job; every job starts on Claude Opus 5.6, except changing scripts and planning shots, which start on Claude Sonnet 5.6. If a request is declined, Opus and Sonnet fall back to another Claude model; Haiku does not. Words, profile details and frames of the references you study are sent. Your own photos and videos never are. Opus 5.6 requires 30-day data retention.

| File | Job |
|---|---|
| `src/server.ts` | Pages, API, private client links |
| `src/pipeline.ts` | Recording to posts, one job at a time |
| `src/archive.ts` | Archive, put back and delete, for Reels, posts, references, ideas and profiles. Archiving hides and keeps everything; deleting also removes the files this app made or copied, never the person's own |
| `src/cut.ts` | Caption lines, pause cutting, number check |
| `src/media.ts` | ffmpeg work and carousel images |
| `src/verify.ts` | Looks at every finished file: pictures, movement, colours, loudness, sound and the closing card |
| `src/pace.ts` | Finds weak seconds: nothing happens, the picture stays the same, words go too fast to read, or nothing changes in the first two seconds |
| `src/beat.ts` | The beats under a video, and which cuts, captions and cards move onto them |
| `src/lettering.ts` | Caption size, one line each, and only one thing arriving at a time |
| `src/claims.ts` | Finds facts and promises, and the words that need proof, for each kind of trade |
| `src/prompt.ts` | The teleprompter and the filming checklist on the phone link |
| `src/backup.ts` | Copies all work to a folder every night |
| `src/world.ts`, `src/skins.ts`, `src/studio.ts` | The world of each brand, and what its letters, cards, grounds, cuts and ending look like |
| `src/cast.ts`, `src/film.ts` | The 3D characters of each brand, and filming them |
| `public/three/` | 3D objects for motion graphics, drawn by Three.js and moved by GSAP (`npm run three` builds them) |
| `characters/` | The people, places, things, light and movement of the toy studio, drawn by Blender |
| `src/sound.ts` | The tune and the small sounds of each world, made by the app itself |
| `src/words.ts` | When every word of a voice is spoken, for captions and lips |
| `src/ai.ts` | Claude requests |
| `src/models.ts` | Model for each job, daily list and prices, suggestions |
| `src/questions.ts` | Starter questions |
| `native/mediakit.swift` | Apple speech recognition and text drawing |
| `src/measure.ts` | Cuts, sound and pace of a reference video |
| `src/learn.ts` | References, studies, playbook, own results. Ads and organic content each have their own references, folder and playbook, and never learn from each other |
| `src/photos.ts` | The photos each business should take itself, and saving them under clear names |
| `src/write.ts` | What Claude is asked for: studies, playbook, hooks, scripts, checks, shots, edits |
| `src/reels.ts` | A Reel from idea to posted |
| `src/video.ts` | Edits the filmed clips into a finished Reel |
| `src/styles.ts`, `src/styled.ts`, `src/styles/film.js` | The fourteen editing styles for filmed videos: what each one shows, and drawing it |
| `src/folders.ts`, `src/shoot.ts` | The folders of each business, the folder of a video you shoot, and taking its files in |
| `src/spell.ts` | Captions of a recorded voice: the words that were said, spelled like the script |
| `src/voice.ts` | AI voice services (Google Gemini, Sarvam AI, ElevenLabs) |
| `src/people.ts` | The drawn people of a story and their faces |
| `src/tools.ts`, `src/toolpath.ts` | Put the separate programs inside the app and find them there |
| `src/hear.ts` | Listens to an AI voice with Whisper and finds unclear lines |
| `src/import-desk.ts` | Brings in the old Content Desk |
| `public/` | The screens and the client page |

## The Mac app
`npm run app` makes `Content Desk.app` and a DMG in `dist/`. Everything it needs is inside, except Blender for the 3D characters. It needs macOS 26 or newer and an Apple chip. Only files in git go in: no keys, scripts or videos.

The app keeps its work in `~/Library/Application Support/Content Desk/data`. **File, Use another data folder** points it at the `data` folder of an older copy. If Content Desk already runs, the app shows that one and does not start a second. It is not signed with an Apple developer account, so on another Mac the first opening has to be allowed in System Settings, Privacy & Security.

**The window.** The Mac app has its own menus and keys (new content, settings, and one key for each page), follows light or dark, chooses folders in the usual Mac window, keeps the Mac awake while something is made, and sends a notice when it is ready and you are in another app. The page asks for these through `mac()` in `public/common.js`.

**The welcome.** A new brand is set up in six steps beside a phone that shows it: `public/start.js`. It can be left and continued at any step.

**Updates.** The app looks at the GitHub releases when it opens and every 6 hours, fetches a new version and puts it in place when you quit or press Restart. Only the changed part is fetched, a few MB. When one of the large tools changed, it asks before it downloads the whole DMG. Each file must have the sum GitHub lists, and the finished copy must match its own seal, or nothing is replaced. If a new version does not start, the one before it can come back. Settings, App turns this off. Code: `mac/Update.swift`.

**A new version.** Raise `version` in `package.json`, commit and push, run `npm run app`, try the DMG, then `npm run release -- notes.md`. It publishes only when GitHub has both files unchanged.

## The way through

Home shows one thing to do next, the coming 7 days and what follows. Everything being made is on one page, Content, in stages. The open item is beside the list (on a phone it opens on its own), and it moves to the next stage by itself.

- **Menu:** Home, Ideas (topics, hooks, questions), Content, Calendar (month, festivals), Results.
- **Stages in Content:** Write, Film (for Reels you film), Edit (voice, clips, video), Check, Post, Archive.
- **Set up:** Learn (references, playbook, video style), Brand, Settings.

Code: `public/desk.js`. Old links still open the right page.

## Brand first

No post is made for a profile until its Brand page has all five: logo and design, a folder with their own photos or clips, 3 posts they like, who it is for, and what they do with at least 3 real customer questions. The server refuses recordings before that, from the phone link too.

- The content folder is only read. Folders whose name starts with "Reference" or "Storyboard" are skipped, so other people's posts and sketches never get into a post.
- Customer questions become the questions to answer. The general ready-made list is used only when someone presses "Use general questions".
- Slides and the end card use the profile's logo, colours, font and one of three styles (Bold, Clean, Photo). Code: `src/design.ts`, `src/brand.ts`.
- A photo is added by itself only when its file or folder name shares a word with the slide. Otherwise people choose it under Change.
- With Claude on, the Brand page, the first part of the guide text and the closest references are sent with each request. Your own photos and videos are not.
- Reels are filmed new, so they need everything except the photo folder.

## Calendar: every kind of content

Reels, carousels, pictures, stories, text posts and long videos on one calendar, with festivals and what is already planned in Marketing Hub.

- **New** picks the kind, the topic, the day and how a Reel is made: with AI, or shot by you. **Plan ahead** suggests a mix for the coming weeks. Nothing is written until you ask for it.
- Carousels, pictures and stories are drawn in the brand's design, so they need the finished Brand page. Text posts and long videos (title, description, script) need everything except the photo folder.
- A written post waits in Content, Check. After it is kept, **Schedule and post** sends it to Marketing Hub.

## Marketing Hub

Settings, "Connect Marketing Hub". You sign in on the Hub's own page. This app keeps only the pass, in `~/.config/content-hub/marketing-hub.json`, readable by you alone. If the Hub asks you to connect again, **Schedule and post** offers it and then brings you back to the same post.

- Clients come in as profiles, or are linked to a profile that is already here.
- A post is sent with its words, date, time (India) and files, and waits there for approval. Sending again replaces it. Files are sent only if the Hub has the `create_media_upload` tool; without it, only the words go.
- When the Hub reports that a post went out, it is marked as posted here, with its link.
- **Both ways** (`src/link.ts`, needs the Hub's `content_hub_sync` tool): every 3 minutes the title, day and state of each Reel and post of a linked client go to the Hub's Content Hub page. No scripts, captions or files. What someone asks for there becomes a planned item in the calendar here. Nothing is written until you ask for it.
- The Hub cannot call this computer, so requests are collected only while this app runs. Its "Open in Content Hub" links work only on this computer.
- Sending needs the box "Also let Claude make changes" on the Hub's sign-in page. Without it the app says it can only look, and offers to connect again.
- `MARKETING_HUB_URL` points the app at another Hub address, for testing.

## Backup

Settings, Backup: choose a folder, best on another disk. After 2 in the morning, or as soon as the app is open again, everything in the data folder is copied there; only what changed is written. The seven databases before it are kept in `older`. Keys are never in it. Home says when the last one was made, and warns after three days without one. To go back, copy the folder to this Mac and choose it with File, Use another data folder.

## Festivals and special days

The second view of the calendar lists the Indian and world days of the next 12 months that fit a profile, each linked to one of its products (Brand page, "Products to promote").

- **What fits:** `src/days.ts` holds the days. Each has words it must match in the niche, offers, audience or products, and a meaning for each kind of buyer: families, people who need a service, or businesses. Any day can be switched on or off.
- **What is made:** a carousel, 21 days before its posting date, waiting in Check. It needs the finished brand, plus the product's customer worry, the answer to it, and its photo. Without Claude only the opening line is ours. With Claude, all slides are written from the same facts.
- **Never:** days of prayer or mourning are shown but never used to sell. An archived or deleted post is not made again by itself.
- **Dates:** moving festivals are listed for 2027, 2028 and 2029. 2028 and 2029 come from one published calendar (Drik Panchang). **Check them against the Government of India list when it comes out, and add 2030 to `LATER` before the end of 2029.** `npm test` fails when next year has no dates. A year that was not checked gives no date, not a guess.
- The app must be running to make posts. It looks when it starts, every hour and after a change.

## Learn and Reels

The loop: a reference is studied, the studies become the playbook, every script, shot plan and edit plan is written from the playbook, and the views of posted Reels go back into the next script and the next playbook.

- **Learn, References:** add a video, up to 6 screenshots, or a link with a note. New videos in the chosen folder are picked up within a minute; the folder is only read. Cuts, first cut, shot length and loudness are measured on this Mac. The study has five parts: opening, storytelling, visuals, music and sound, editing.
- **Learn, Playbook:** rules by part with the references that show them, formats, what makes people share, voice and edit style. Your own rules come before all others. "Update" reads every study again and keeps the old version in the database.
- **Film:** (Content, Film) tick the Reels to film in one sitting. You get one shoot order for all of them, one list of what to bring, and see which Reels still need a shot plan.
- **Reels:** five named steps. Each one is **Made with AI** (Script, Voice, Video, Post, Results) or **I shoot it** (Script, Film, Video, Post, Results). Choose it when you plan it, in the calendar or on its page; the next one starts with your last choice. The step moves on by itself when the voice or the video is ready, and goes back when a change makes the video old. The script gets a score out of 100. A script with an `[ADD: ...]` mark cannot be approved.
- **Ads:** New content asks **Organic** or **Ad**. A Reel, a picture or a carousel can be an ad. It has a goal, an offer, its own rules and score, main texts and headlines to copy, and three other openings to test. An opening becomes a version of its own with one press. The app never starts an ad or spends money: you add it in Meta Ads Manager, then write down what it cost, and the next ads learn which opening brought the cheapest enquiry. Paid numbers never mix with organic ones. A filmed ad uses the same fourteen editing styles as organic content. As an ad each one also shows the brand from the first picture, puts the offer on screen when it is said, keeps all words where Meta does not cover them, and ends with an arrow to the real button.
- **I shoot it:** an approved script gets the folder `Shoot/<date> <title>` in the business folder, with Raw clips, Extra shots, Voiceover, Music, and a text file with the script and shot list. What you put in is found while the app is open and edited with one button. Your files are copied, never moved, changed or deleted.
- **Without Claude:** everything stored can be read and used, ideas come from the studies, and scripts, shots and edit plans start as outlines to fill in. New studies, hooks and full scripts need Claude.
- **Video:** add everything filmed and press "Make my video". Speech is read on this Mac. Claude picks the takes, order, zooms, hook and cards from the words only; it never gets the picture or sound. ffmpeg cuts and mixes, HyperFrames draws the words and the closing card. Result: 1080 x 1920, 30 fps, -14 LUFS. Without Claude every line stays, pauses are cut and captions are added.
- **Editing style:** a video you film gets one of fourteen styles: eight for talking, six for clips without speech. "Choose for me" looks at the clips and says why. The choice can count for one video or for every video of the brand, and "Your brand's own look" is always there. Changing the style of a finished video uses no Claude credit. The small films in `public/styles` are made from our own 3D story.
- **AI voice (optional):** a service chosen in Settings or in the Reel reads the quoted words of the script. Keys are kept in `~/.config/content-hub/voice.env`; only the words are sent. Google Gemini: free within its limits while billing is off, and Google may read free-tier text. Sarvam AI: ₹100 credit, then ₹20 per 10,000 characters (Bulbul V4 Flash); it may train on text unless you opt out in the account; Hinglish is first put into Hindi letters by Claude. ElevenLabs: needs a paid plan for API and business use. Sarvam AI was tested with a real key on a full Reel (26 December 2026); Google and ElevenLabs only with stand-ins.
- **Voice check:** every new AI voice, and every change of its speed, is listened to by Whisper on this computer. Claude's small model compares the text that was heard with the script; the sound is never sent. A line is shown only when it was unclear every time it was heard (up to three times). "Say it again" replaces only that line (the lines next to it are spoken too, so the tone fits), listens to it, and keeps the old one when two takes are not clearer. It needs `brew install whisper-cpp` and the file `ggml-large-v3-turbo-q5_0.bin` (574 MB, MIT licence) from https://huggingface.co/ggerganov/whisper.cpp in `data/models/`. Without them the voice still works and the app says it was not checked. It cannot judge feeling.
- **Claude models:** once a day the app reads Claude's model list and price page (free) and suggests; it never switches by itself. Best value comes from one comparison on 26 December 2026, on one real script, judged without seeing the names: writing Opus (Sonnet close; Haiku generic and made up a personal story), checking Sonnet (as thorough as Opus at about half the cost; Haiku too lenient), editing Sonnet (same cut as Opus for 40% less; Haiku lost half a sentence), Hindi letters Haiku (all equal). Studying references was not compared. On 29 December 2026 changing scripts and planning shots were compared on two real scripts: Sonnet as good as Opus for about half the cost; Haiku dropped spoken words and got times wrong. A change now sends back only the lines that change, and shots are planned only for an approved Reel that the person films. One script is a small test: run it again before trusting it for other kinds of content.
- **Worlds:** every brand lives in a world of its own, chosen from what it sells: toy studio, paper, garden, cloth, wood, glass and gold, or machines, each in three cuts. The world decides how people are built and move, the sets, light, camera, letters, cards, cuts, tune and small sounds. No two brands get the same one until all are taken. Change it under Learn, Video style; videos you already have stay as they are.
- **3D characters:** each brand gets its own cast in its world, made by Claude from what the brand sells and never like that of another brand. See and change it under Brand, Look. Needs Blender, which is free. Blender draws 15 pictures a second and the Mac adds the ones in between, so movement is smooth without a hot computer. A video films only the scenes that changed. Without Blender the people are drawn flat.
- **The brand's tune:** it plays softly under the voice, so nothing is silent. Your own song takes its place. Turn it off under Clips and music.
- **The check of a finished video:** the app measures the file itself, on this Mac. What it finds is shown in plain words with one fix or "Keep anyway". Until one of the two is pressed, the video cannot be sent to Marketing Hub. Videos made before this check get a "Check this video" button.
- **Weak seconds:** shown as marks along the video. Shorten cuts a quiet part out (0.4 seconds stay), a card can be added, or the moment is kept. These never stop you from posting.
- **On the beat:** in the fourteen filmed styles, cuts, captions and cards move to the nearest beat of the music when it is within 0.12 seconds, never into a spoken word. Learn, "Follow the music" turns it off for a brand. Drawn videos keep following the voice.
- **First two seconds:** a script gets points only when something visible happens by second two, and the finished file is checked for it too.
- **Filming:** for a video you shoot, the phone link has a teleprompter (speed, letter size, mirror) and a checklist with what to say, what to show, the framing, takes and a star for the best one. Claude looks at the starred take first. Lines turn green once the clips were listened to on the Mac. The link shows the script of videos that are being filmed, so share it only with people who may read it.
- **Captions of drawn videos:** capitals are 5 to 8 percent of the width, one size in a look, in letters without serifs. A line that is too long is made shorter by the small Claude model, or split at a comma when Claude is off. A caption waits when a word of the scene arrives in the same 0.3 seconds.
- **Facts and promises:** brands in medicine, supplements, money or teaching get a list of every claim with room for its source. Words like guaranteed, cures, 100% or best in India stop scheduling and "I posted it" until "I have proof" is ticked for that exact sentence. Everything is found on this Mac. Brand, What you do, changes the rules or turns them off. It is a help, not legal advice.
- **The closing card** stands still for its last second. The tune fades out under it and no new sound is heard after the last word.
- **Edit by hand:** opens the HyperFrames editor on this Mac. "Use my edit" keeps that work; changing lines in Content Desk afterwards replaces it.
- **Video files:** `data/edits/<reel>/`. The first upload is replaced by a clean copy, so keep the originals. Deleting the Reel deletes this folder.
- **Music:** sound is measured and seen as a picture, not heard. Songs are not named.
- **The old Content Desk:** `npm run import:desk -- "<exported file>.json" "<folder with the videos>"`. It can be run again without doubling anything.

## How it keeps learning
- **Each profile learns only from its own references.** A folder that belongs to one profile cannot be given to another, and what one profile learns never changes another one's scripts, edits or look.
- **Ad references** have their own folder (videos and pictures, also in folders inside it) and their own playbook with parts for concept, hook, presentation, product placement, offer, proof, doubts and the ask. Only ads use it: scripts, shot plans, edit plans, the edit of the video, picture ads and carousels. Before 3 ads are studied, an ad follows the built-in ad rules, the measured pace of the saved ads and the closest one of them.
- **References come in** from the folder chosen on the Brand page (checked every minute), from a pasted link (needs `yt-dlp`, never uses a login), or as a video or screenshots.
- **Each one is studied once** (`study` in `src/write.ts`): cuts, sound, words, and 20 frames, including captions, movement and what makes people react.
- **`keepLearning` in `src/learn.ts`** runs every minute. When there is something new (a reference, an instruction, repeated change requests, results), Claude gets only that and changes only the rules it is about. It waits 10 minutes between updates, and an hour after an error.
- **Instructions**: Learn, Instructions. The person's own text comes first in every step and beats every reference.
- **Style**: `src/look.ts` holds the choices, `src/scenes.ts` draws them, `src/video.ts` puts the video together. Two profiles are never allowed the same style (`apart`). Choices made by hand on the Style screen stay.
- Drawings written by Claude are cleaned in `art()`: only known shapes and numbers pass, never code.
