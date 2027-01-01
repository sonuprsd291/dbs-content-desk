// The storyboard of a shot list: what is in every picture. Claude reads the shots and names the place, the pose, what is in the hands and what lies where.
// The picture itself is drawn by public/board.js, free and sharp at every size.
import { z } from "zod";
import { ask } from "./ai.ts";
import { DATA_NOTE, type Shot, type Shots } from "./write.ts";

export const PLACES = ["plain", "office", "home", "shop", "street", "factory", "kitchen", "clinic", "car", "outdoors", "card"] as const;
export const HANDS = ["down", "hold", "chest", "face", "up", "out", "open", "table", "far", "chin", "point"] as const;
export const THINGS = ["none", "paper", "sheet", "phone", "laptop", "board", "card", "bubble", "chart", "box", "product", "bag", "cup", "plate", "money", "pen", "camera", "mic", "car", "pin", "clock", "chair", "plant", "machine", "building", "person", "arrow", "tick", "cross", "question", "target"] as const;
export const LAMPS = ["none", "window", "sun", "lamp", "soft"] as const;
export const SIDES = ["left", "right", "front", "behind", "above"] as const;
export const CAMERA = ["still", "in", "out", "left", "right", "up", "down", "follow", "zoom"] as const;
export const PARTS = ["none", "body", "leftHand", "rightHand", "bothHands", "thing"] as const;
export const WAYS = ["closer", "away", "left", "right", "up", "down", "apart", "together", "turn"] as const;
const Hand = z.enum(HANDS), Thing = z.enum(THINGS);
const Draw = z.object({
  place: z.enum(PLACES), table: z.boolean(),
  people: z.array(z.object({ at: z.enum(["left", "center", "right"]), look: z.enum(["camera", "left", "right", "down", "away"]), mood: z.enum(["talk", "smile", "serious", "worried"]), left: Hand, right: Hand, holdsLeft: Thing, textLeft: z.string(), holdsRight: Thing, textRight: z.string() })),
  things: z.array(z.object({ kind: Thing, x: z.number(), y: z.number(), size: z.number(), text: z.string(), behind: z.boolean() })),
  hand: z.enum(["none", "left", "right", "both"]), words: z.enum(["top", "middle", "low", "none"]), tone: z.enum(["white", "blue", "red", "dark"]), camera: z.enum(CAMERA),
  light: z.object({ kind: z.enum(LAMPS), from: z.enum(SIDES), bounce: z.enum(["none", "left", "right"]) }),
  hook: z.object({ what: z.string(), at: z.enum(PARTS), thing: z.number() }),
  motion: z.array(z.object({ way: z.enum(WAYS), at: z.enum(PARTS), thing: z.number(), what: z.string() })),
});
export type Draw = z.infer<typeof Draw>;
const BoardOut = z.object({ shots: z.array(z.object({ n: z.number(), draw: Draw })) });
const SYSTEM = `You are a storyboard artist. For every shot you say what is in its picture, a tall 9:16 frame, so that a person who never filmed before sees at once how to stand, what to hold and what lies where. An app draws it from your answer.
Draw the one moment of the shot that matters most, exactly as its action and framing say. Two shots that differ must look different.
place: where it is filmed. card: a picture made in the edit, with nothing filmed. table: true when a person sits or stands behind a table, or when a shot from above looks down on a table.
people: who is seen, also when only the face is. Empty for a shot from above, a close picture of a thing and a card. left and right are always as seen on the screen.
left and right of a person say where that hand is. down: hanging. hold: in front of the chest. chest: flat on the heart. face: beside the face. up: raised above the head. out: stretched towards the camera. open: an open gesture. table: on the table. far: on the table, far to the side. chin: thinking. point: pointing at the camera.
holdsLeft, holdsRight: what is in that hand, or none. When both hands hold one thing, both are hold and only holdsLeft names it. textLeft, textRight: what can be read on it, at most 4 words taken from the shot, or empty.
things: what else is seen, at most 5. A thing that somebody holds is not named again. x and y are the middle of it in percent of the picture from the left and from the top, size is its width in percent. Things do not cover each other, the face or the words on screen, which stand between 13 and 30 percent from the top when words is top. behind: true for a thing in the room behind the person. text: at most 6 words that are readable on it, or empty. paper lies across, sheet stands tall.
hand: for a shot from above or a close picture, the hand that reaches in from below.
words: where the words on screen stand. tone: the colour behind them, dark for a dark card.
light: the lamp that lights this shot as its light says. kind: window, sun, lamp for a bulb or a hard light, soft for a soft box or a ring light, none for a card. from: the side it comes from as seen on the screen; front is behind the camera. When it says in front and to one side, name that side. bounce: the side of a white card that throws light back, or none.
hook: the one prop or thing in the picture that stops the thumb: odd, held up, opened, or hiding an answer. what: its name in at most 4 words, such as Two folded notes. at: where it is, what a hand of the first person holds or a thing of the list; thing: its number in things, counted from 1, otherwise 0. Only where such a thing is really seen and matters, above all in the first 3 seconds and where something is revealed. Otherwise what is empty and at is none. An ordinary table, chair or laptop is no hook.
camera: how the phone itself moves. still when it stands on its tripod. zoom when the picture is only made larger in the edit.
motion: what people and things do while the phone films, at most 2. at and thing: what moves, in the same way; body is the whole person. way: closer is towards the phone, apart is two things pushed away from each other. what: what to do in at most 5 plain words, such as Step forward or Open the note. Empty when nobody moves more than the face.
Every shot is answered once, with its own number. ${DATA_NOTE}`;
const line = (x: Shot) => [`${x.n}. ${x.size}, ${x.angle}`, `place: ${x.scene}`, `action: ${x.action}`, `framing: ${x.comp}`, x.props && `props: ${x.props}`, x.text && `words on screen: ${x.text}`, x.line && `says: ${x.line}`].filter(Boolean).join(" | ");
/** What is in every picture, by the number of the shot. */
export async function drawBoard(profileId: number, shots: Shot[]): Promise<Map<number, Draw>> {
  const out = await ask("board", profileId, SYSTEM, `<shots>\n${shots.map(line).join("\n")}\n</shots>`, BoardOut);
  return new Map(out.shots.map((x) => [x.n, x.draw]));
}
/** Puts the pictures into the list as it is now. A shot that was changed meanwhile keeps its simple picture. */
export function withBoard(now: Shots, asked: Shot[], drawn: Map<number, Draw>): Shots {
  return { ...now, shots: now.shots.map((s) => { const was = asked.find((x) => x.n === s.n), d = drawn.get(s.n); return d && was && line(was) === line(s) ? { ...s, draw: d } : s; }) };
}
