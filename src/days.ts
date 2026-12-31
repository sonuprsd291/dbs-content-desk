import type { Lang } from "./questions.ts";

/** Who the profile sells to. The same day means different things to a gift shop, a repair shop and an agency. */
export type Who = "buy" | "serve" | "biz";
export type Moment = "gift" | "festive" | "before" | "start" | "season" | "sale" | "topic";
export type Day = {
  key: string; name: string; hi?: string; from: "India" | "World";
  on: string | ((y: number) => string);     // "MM-DD" every year, or worked out for a year
  dates?: Record<number, string>;           // festivals that move: only years that were checked
  or?: Record<number, string>;              // another date that a good calendar gives
  unsure?: true;                            // only one good calendar gave this date
  lead: number;                             // post this many days before
  as: Partial<Record<Who, Moment>>;         // empty for a who = it does not fit them
  words?: RegExp;                           // only for profiles that are about this
  quiet?: true;                             // a day of prayer or mourning: never sell on it
};

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
/** The nth weekday of a month (0 = Sunday). */
const nth = (m: number, weekday: number, n: number, add = 0) => (y: number) => {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return new Date(Date.UTC(y, m - 1, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7 + add)).toISOString().slice(0, 10);
};
/** Whole words, so "spa" does not match "spare parts". A star means any ending. */
const w = (list: string) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.split("|").map((x) => (x.endsWith("*") ? x.slice(0, -1) + "\\p{L}*" : x + "(?:s|es)?")).join("|")})(?![\\p{L}\\p{N}])`, "iu");
const moves = "";
const everyone = { buy: "festive", serve: "before", biz: "season" } as const;
const about = { buy: "topic", serve: "topic", biz: "topic" } as const;
/** 2028 and 2029, and for some a second date that is also kept. From Drik Panchang (New Delhi), read on 31 December 2026, and compared with the position of sun and moon on each day.
 *  The Government of India list for these years is not out yet, and Eid, Bakrid and Muharram follow the moon as it is seen. Compare them again when the list comes. */
const LATER: Record<string, [y28: string, y29: string, or28?: string, or29?: string]> = {
  lohri: ["01-14", "01-13"], sankranti: ["01-15", "01-14"], pongal: ["01-15", "01-14"], basant: ["01-31", "01-19"], shivratri: ["02-23", "02-11"], eid: ["02-27", "02-15"], holi: ["03-11", "03-01"], goodfriday: ["04-14", "03-30"], easter: ["04-16", "04-01"],
  ugadi: ["03-27", "04-14"], baisakhi: ["04-13", "04-14"], ramnavami: ["04-03", "04-23", "04-04"], akshaya: ["04-27", "05-16"], bakrid: ["05-05", "04-24"], buddha: ["05-08", "05-27"], muharram: ["06-03", "05-24"], rakhi: ["08-05", "08-23"], janmashtami: ["08-13", "09-01", "", "08-31"],
  ganesh: ["08-23", "09-11"], onam: ["09-01", "08-22"], navratri: ["09-19", "10-08"], durga: ["09-26", "10-14"], dussehra: ["09-27", "10-16"], karwa: ["10-07", "10-26"], dhanteras: ["10-15", "11-04"], diwali: ["10-17", "11-05"], chhath: ["10-23", "11-11"], gurunanak: ["11-02", "11-21"],
};
const m = (key: string, name: string, date: string, lead: number, as: Day["as"], more: Partial<Day> & { alt?: string } = {}): Day => {
  const { alt, ...rest } = more;
  const [d28, d29, or28, or29] = LATER[key], or: Record<number, string> = {}; if (alt) or[2027] = `2027-${alt}`; if (or28) or[2028] = `2028-${or28}`; if (or29) or[2029] = `2029-${or29}`;
  return { key, name, from: "India", on: moves, dates: { 2027: `2027-${date}`, 2028: `2028-${d28}`, 2029: `2029-${d29}` }, ...(Object.keys(or).length ? { or } : {}), lead, as, ...rest };
};
const f = (key: string, name: string, on: Day["on"], from: Day["from"], lead: number, as: Day["as"], more: Partial<Day> = {}): Day => ({ key, name, on, from, lead, as, ...more });

// Fixed days were checked against public lists on 26 December 2026; New Financial Year, Valentine's Day and Halloween are common knowledge.
// Dhanteras, Akshaya Tritiya and the start of Navratri are in neither official list below; they come from one Hindu calendar.
// Moving dates for 2027: Government of India holiday list (F.No. 12/2/2023-JCA, July 2026) compared with Drik Panchang, New Delhi.
export const DAYS: Day[] = [
  f("newyear", "New Year", "01-01", "World", 5, { buy: "festive", serve: "start", biz: "start" }, { hi: "नया साल" }),
  m("lohri", "Lohri", "01-13", 5, { buy: "festive" }, { hi: "लोहड़ी", alt: "01-14", words: w("punjab|ludhiana|amritsar|chandigarh|haryana") }),
  m("sankranti", "Makar Sankranti", "01-14", 6, { buy: "festive" }, { hi: "मकर संक्रांति", alt: "01-15", words: w("gujarat|ahmedabad|surat|rajasthan|jaipur|sweet|mithai|kite") }),
  m("pongal", "Pongal", "01-15", 7, everyone, { hi: "पोंगल", words: w("tamil|chennai|coimbatore|madurai") }),
  f("startup", "National Startup Day", "01-16", "India", 3, about, { hi: "राष्ट्रीय स्टार्टअप दिवस", words: w("startup|start-up|founder|d2c") }),
  f("republic", "Republic Day", "01-26", "India", 6, { buy: "sale" }, { hi: "गणतंत्र दिवस" }),
  m("basant", "Basant Panchami", "02-11", 5, about, { hi: "बसंत पंचमी", words: w("school|coaching|tuition|music class|book|saree|ethnic wear") }),
  f("valentine", "Valentine's Day", "02-14", "World", 9, { buy: "gift" }, { hi: "वैलेंटाइन डे", words: w("gift*|jewel*|flower|cake|chocolate|fashion|cloth*|perfume|cosmetic|beauty|salon|spa|restaurant|cafe|candle|tattoo") }),
  m("shivratri", "Maha Shivratri", "03-06", 3, {}, { hi: "महाशिवरात्रि", quiet: true }),
  f("women", "International Women's Day", "03-08", "World", 6, about, { hi: "अंतरराष्ट्रीय महिला दिवस", words: w("women|ladies|salon|beauty|cosmetic|skincare|jewel*|saree|kurti|maternity|gynaec*|mahila") }),
  m("eid", "Eid al-Fitr", "03-10", 10, { buy: "festive" }, { hi: "ईद उल-फ़ित्र", words: w("cloth*|fashion|ethnic wear|kurta|sweet|mithai|perfume|attar|jewel*|footwear|dry fruit") }),
  f("consumer", "World Consumer Rights Day", "03-15", "World", 4, about, { hi: "विश्व उपभोक्ता अधिकार दिवस", words: w("repair|service centre|service center|warranty|insurance|lawyer") }),
  f("oral", "World Oral Health Day", "03-20", "World", 5, about, { hi: "विश्व मुख स्वास्थ्य दिवस", words: w("dental|dentist|teeth|tooth") }),
  f("water", "World Water Day", "03-22", "World", 5, about, { hi: "विश्व जल दिवस", words: w("water purifier|water tank|water bottle|water filter|plumb*") }),
  m("holi", "Holi", "03-23", 11, everyone, { hi: "होली", alt: "03-22" }),
  m("goodfriday", "Good Friday", "03-26", 1, {}, { hi: "गुड फ्राइडे", quiet: true }),
  m("easter", "Easter", "03-28", 6, { buy: "festive" }, { from: "World", hi: "ईस्टर", words: w("cake|chocolate|bakery|goa|kerala|gift*") }),
  f("backup", "World Backup Day", "03-31", "World", 6, about, { hi: "विश्व बैकअप दिवस", words: w("laptop|computer|data recovery|cloud|software|hard disk|hard drive|ssd|mobile repair") }),
  f("fy", "New Financial Year", "04-01", "India", 10, { biz: "start" }, { hi: "नया वित्तीय वर्ष" }),
  f("health", "World Health Day", "04-07", "World", 5, about, { hi: "विश्व स्वास्थ्य दिवस", words: w("clinic|hospital|doctor|pharma*|medicine|fitness|gym|diet*|nutrition*|physio*") }),
  m("ugadi", "Ugadi and Gudi Padwa", "04-07", 8, everyone, { hi: "उगादी और गुड़ी पड़वा", words: w("maharashtra|mumbai|pune|nagpur|karnataka|bengaluru|bangalore|hyderabad|telangana|andhra") }),
  m("baisakhi", "Baisakhi", "04-14", 6, { buy: "festive" }, { hi: "बैसाखी", words: w("punjab|ludhiana|amritsar|chandigarh") }),
  m("ramnavami", "Ram Navami", "04-15", 3, {}, { hi: "राम नवमी", quiet: true }),
  f("earth", "Earth Day", "04-22", "World", 6, about, { hi: "पृथ्वी दिवस", words: w("eco|eco-friendly|sustainab*|packaging|organic|solar|recycl*|bamboo|biodegrad*|carton") }),
  f("book", "World Book Day", "04-23", "World", 4, about, { hi: "विश्व पुस्तक दिवस", words: w("book|library|publish*|stationery|school|coaching") }),
  m("akshaya", "Akshaya Tritiya", "05-09", 10, { buy: "festive" }, { hi: "अक्षय तृतीया", unsure: true, words: w("jewel*|gold|silver|diamond|property|real estate|car dealer") }),
  f("mother", "Mother's Day", nth(5, 0, 2), "World", 9, { buy: "gift", serve: "gift" }, { hi: "मदर्स डे", words: w("gift*|jewel*|flower|cake|chocolate|fashion|cloth*|saree|cosmetic|beauty|salon|spa|skincare|kitchen|appliance|candle|decor|restaurant") }),
  f("tech", "National Technology Day", "05-11", "India", 4, about, { hi: "राष्ट्रीय प्रौद्योगिकी दिवस", words: w("laptop|computer|software|electronics|automation|app development|website development") }),
  m("bakrid", "Eid al-Adha", "05-17", 2, {}, { hi: "ईद उल-अज़हा", quiet: true }),
  m("buddha", "Buddha Purnima", "05-20", 2, {}, { hi: "बुद्ध पूर्णिमा", quiet: true }),
  f("bicycle", "World Bicycle Day", "06-03", "World", 4, about, { hi: "विश्व साइकिल दिवस", words: w("cycle|bicycle|fitness|gym") }),
  f("environment", "World Environment Day", "06-05", "World", 7, about, { hi: "विश्व पर्यावरण दिवस", words: w("eco|eco-friendly|sustainab*|packaging|organic|solar|recycl*|bamboo|biodegrad*|carton|plant nursery") }),
  m("muharram", "Muharram", "06-16", 1, {}, { hi: "मुहर्रम", alt: "06-15", quiet: true }),
  f("father", "Father's Day", nth(6, 0, 3), "World", 9, { buy: "gift", serve: "gift" }, { hi: "फ़ादर्स डे", words: w("gift*|wrist watch|wallet|perfume|fashion|cloth*|shirt|footwear|gadget|electronics|grooming|cake|chocolate|restaurant") }),
  f("yoga", "International Yoga Day", "06-21", "World", 6, about, { hi: "अंतरराष्ट्रीय योग दिवस", words: w("yoga|fitness|gym|wellness|physio*|ayurved*|diet*|activewear") }),
  f("music", "World Music Day", "06-21", "World", 4, about, { hi: "विश्व संगीत दिवस", words: w("music|guitar|speaker|headphone|singer|dj") }),
  f("msme", "MSME Day", "06-27", "World", 5, { biz: "topic" }, { hi: "एमएसएमई दिवस", words: w("small business|msme|business owner|manufactur*|service business") }),
  f("social", "Social Media Day", "06-30", "World", 4, about, { hi: "सोशल मीडिया डे", words: w("social media|instagram|meta ads|content creat*|influencer") }),
  f("doctor", "National Doctors' Day", "07-01", "India", 5, about, { hi: "राष्ट्रीय चिकित्सक दिवस", words: w("doctor|clinic|hospital|pharma*") }),
  f("bagfree", "Plastic Bag Free Day", "07-03", "World", 5, about, { hi: "प्लास्टिक बैग मुक्त दिवस", words: w("packaging|eco|eco-friendly|carton|jute|paper bag|sustainab*") }),
  f("chocolate", "World Chocolate Day", "07-07", "World", 5, about, { hi: "विश्व चॉकलेट दिवस", words: w("chocolate|bakery|cake|dessert") }),
  f("friend", "Friendship Day", nth(8, 0, 1), "World", 7, { buy: "gift" }, { hi: "फ्रेंडशिप डे", words: w("gift*|cafe|restaurant|jewel*|bracelet|fashion|cloth*|cake|chocolate|tattoo") }),
  f("handloom", "National Handloom Day", "08-07", "India", 5, about, { hi: "राष्ट्रीय हथकरघा दिवस", words: w("handloom|saree|weav*|khadi|textile|ethnic wear|cotton") }),
  f("independence", "Independence Day", "08-15", "India", 8, { buy: "sale" }, { hi: "स्वतंत्रता दिवस" }),
  m("rakhi", "Raksha Bandhan", "08-17", 12, { buy: "gift", biz: "season" }, { hi: "रक्षा बंधन" }),
  f("photo", "World Photography Day", "08-19", "World", 4, about, { hi: "विश्व फोटोग्राफी दिवस", words: w("photo*|camera|videograph*") }),
  m("janmashtami", "Janmashtami", "08-25", 6, { buy: "festive" }, { hi: "जन्माष्टमी", words: w("sweet|mithai|dairy|puja|pooja|kids wear|ethnic wear") }),
  m("ganesh", "Ganesh Chaturthi", "09-04", 10, everyone, { hi: "गणेश चतुर्थी", words: w("maharashtra|mumbai|pune|nagpur|goa|hyderabad|sweet|mithai|puja|pooja|decor") }),
  f("teacher", "Teachers' Day", "09-05", "India", 6, about, { hi: "शिक्षक दिवस", words: w("teacher|school|coaching|tuition|stationery|gift*") }),
  m("onam", "Onam", "09-12", 10, everyone, { hi: "ओणम", words: w("kerala|kochi|malayal*|trivandrum") }),
  f("engineer", "Engineers' Day", "09-15", "India", 4, about, { hi: "अभियंता दिवस", words: w("engineer*|construction|machine|machinery|industrial") }),
  f("tourism", "World Tourism Day", "09-27", "World", 6, about, { hi: "विश्व पर्यटन दिवस", words: w("travel|tour|tourism|hotel|resort|homestay|luggage") }),
  f("heart", "World Heart Day", "09-29", "World", 5, about, { hi: "विश्व हृदय दिवस", words: w("cardi*|heart|gym|fitness|diet*|edible oil") }),
  m("navratri", "Navratri", "10-01", 9, { buy: "festive" }, { hi: "नवरात्रि", alt: "09-30", unsure: true, words: w("cloth*|fashion|ethnic wear|lehenga|jewel*|sweet|decor|puja|pooja|beauty|salon|gujarat") }),
  f("coffee", "International Coffee Day", "10-01", "World", 5, about, { hi: "अंतरराष्ट्रीय कॉफ़ी दिवस", words: w("coffee|cafe") }),
  f("animal", "World Animal Day", "10-04", "World", 5, about, { hi: "विश्व पशु दिवस", words: w("pet|vet|veterinary|dog|animal") }),
  m("durga", "Durga Puja", "10-07", 11, everyone, { hi: "दुर्गा पूजा", words: w("bengal|kolkata|assam|odisha") }),
  m("dussehra", "Dussehra", "10-09", 7, { buy: "festive", serve: "before" }, { hi: "दशहरा" }),
  f("mental", "World Mental Health Day", "10-10", "World", 5, about, { hi: "विश्व मानसिक स्वास्थ्य दिवस", words: w("mental|counsel*|therap*|psych*") }),
  f("ewaste", "International E-waste Day", "10-14", "World", 5, about, { hi: "अंतरराष्ट्रीय ई-कचरा दिवस", words: w("laptop|computer|electronics|mobile repair|refurbish*") }),
  f("food", "World Food Day", "10-16", "World", 5, about, { hi: "विश्व खाद्य दिवस", words: w("food|restaurant|cater*|snack|grocery") }),
  m("karwa", "Karwa Chauth", "10-18", 9, { buy: "gift", serve: "before" }, { hi: "करवा चौथ", words: w("jewel*|saree|ethnic wear|cosmetic|beauty|salon|mehndi|mehendi|fashion|cloth*|gift*") }),
  m("dhanteras", "Dhanteras", "10-27", 10, { buy: "festive" }, { hi: "धनतेरस", unsure: true, words: w("jewel*|gold|silver|utensil|kitchen|appliance|electronics|laptop|furniture|mobile phone") }),
  m("diwali", "Diwali", "10-29", 24, { buy: "gift", serve: "before", biz: "season" }, { hi: "दिवाली" }),
  f("halloween", "Halloween", "10-31", "World", 7, { buy: "festive" }, { hi: "हैलोवीन", words: w("costume|party|bakery|usa|canada|export*") }),
  m("chhath", "Chhath Puja", "11-04", 6, { buy: "festive" }, { hi: "छठ पूजा", words: w("bihar|patna|jharkhand|purvanchal|puja|pooja") }),
  f("children", "Children's Day", "11-14", "India", 6, about, { hi: "बाल दिवस", words: w("kid|child*|toy|school|paediatric*|pediatric*|baby") }),
  f("diabetes", "World Diabetes Day", "11-14", "World", 5, about, { hi: "विश्व मधुमेह दिवस", words: w("diabet*|clinic|hospital|diet*|sugar-free|sugar free|pharma*") }),
  m("gurunanak", "Guru Nanak Jayanti", "11-14", 2, {}, { hi: "गुरु नानक जयंती", quiet: true }),
  f("blackfriday", "Black Friday", nth(11, 4, 4, 1), "World", 9, { buy: "sale", biz: "season" }, { hi: "ब्लैक फ्राइडे", words: w("d2c|ecommerce|e-commerce|online store|shopify|electronics|laptop|gadget|fashion|cloth*|cosmetic|skincare|export*") }),
  f("christmas", "Christmas", "12-25", "World", 11, { buy: "gift" }, { hi: "क्रिसमस", words: w("gift*|cake|chocolate|bakery|decor|fashion|cloth*|toy|jewel*|restaurant|cafe|hotel|travel|goa|kerala|export*") }),
];

export function whoOf(p: any): Who {
  if (/business(es)?\b|brands?\b|manufactur|compan(y|ies)|founders?\b|agenc|wholesale|distributor|dealers?\b|start-?ups?\b|clinic owners|shop owners|\bb2b\b/i.test(p.audience)) return "biz";
  return p.kind === "service" ? "serve" : "buy";
}
export const shift = (d: string, n: number) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const dateIn = (d: Day, y: number) => (d.dates ? d.dates[y] ?? "" : typeof d.on === "function" ? d.on(y) : `${y}-${d.on}`);

export type Planned = { key: string; day: Day; name: string; date: string; or: string; post: string; moment: Moment; fits: boolean };
/** Every day from now for a year. `fits` says if it suits this profile; the person can still switch a day on or off. */
export function upcoming(p: any, text: string, today: string, span = 365): Planned[] {
  const who = whoOf(p), end = shift(today, span), y = Number(today.slice(0, 4)), out: Planned[] = [];
  for (const day of DAYS) for (const year of [y, y + 1]) {
    const date = dateIn(day, year), or = day.or?.[year] ?? "";
    if (!date || date < today || date > end) continue;
    const post = shift(or && or < date ? or : date, -day.lead);
    out.push({ key: `${day.key}-${year}`, day, name: p.language === "hindi" && day.hi ? day.hi : day.name, date, or, post: post < today ? today : post, moment: day.as[who] ?? "topic", fits: !day.quiet && !!day.as[who] && (!day.words || day.words.test(text)) });
  }
  return out.sort((a, b) => a.post.localeCompare(b.post) || a.date.localeCompare(b.date));
}
/** The last year for which moving festivals are in the list. */
export const KNOWN_TO = Math.max(...DAYS.flatMap((d) => Object.keys(d.dates ?? {}).map(Number)));

/** Only the opening line is ours, and it always names the product. Everything after it is in the client's own words. */
const SAY: Record<Moment, Record<Lang, [hook: string, talk: string]>> = {
  gift: { english: ["{p} as a {day} gift?", "Someone wants to give {p} for {day}. How do you help them choose?"], hinglish: ["{day} par {p} gift karna hai?", "Koi {day} par {p} gift karna chahta hai. Sahi choose karne mein aap kaise help karte ho?"], hindi: ["{day} पर {p} तोहफ़े में देना है?", "कोई {day} पर {p} देना चाहता है। सही चुनने में आप कैसे मदद करते हैं?"] },
  festive: { english: ["Buying {p} for {day}?", "What should people check before they buy {p} for {day}?"], hinglish: ["{day} par {p} lena hai?", "{day} ke liye {p} lene se pehle log kya check karein?"], hindi: ["{day} पर {p} लेना है?", "{day} के लिए {p} लेने से पहले लोग क्या देखें?"] },
  before: { english: ["{p}: get it done before {day}", "Why should someone get {p} done before {day} and not after?"], hinglish: ["{p}: {day} se pehle karwa lo", "{p} ka kaam {day} se pehle kyun karwana chahiye, baad mein kyun nahi?"], hindi: ["{p}: {day} से पहले करवा लें", "{p} का काम {day} से पहले क्यों करवाना चाहिए, बाद में क्यों नहीं?"] },
  start: { english: ["{day}: start with {p}", "Why should someone start the {day} with {p}?"], hinglish: ["{day} ki shuruaat {p} se", "{day} mein shuruaat {p} se kyun karni chahiye?"], hindi: ["{day} की शुरुआत {p} से", "{day} में शुरुआत {p} से क्यों करनी चाहिए?"] },
  season: { english: ["{day} is coming. Is your {p} ready?", "What should a business do with {p} before {day}?"], hinglish: ["{day} aa raha hai. {p} ready hai?", "{day} se pehle business ko {p} mein kya karna chahiye?"], hindi: ["{day} आ रहा है। {p} तैयार है?", "{day} से पहले कारोबार को {p} में क्या करना चाहिए?"] },
  sale: { english: ["Buying {p} this {day}?", "Who should buy {p} this {day}, and who should not?"], hinglish: ["Is {day} par {p} lena hai?", "Is {day} par {p} kisko lena chahiye aur kisko nahi?"], hindi: ["इस {day} पर {p} लेना है?", "इस {day} पर {p} किसे लेना चाहिए और किसे नहीं?"] },
  topic: { english: ["{day}: what people ask about {p}", "It is {day}. What do people get wrong about {p}?"], hinglish: ["{day}: {p} ke baare mein log kya poochte hain", "{day} hai. {p} ke baare mein log kya galat samajhte hain?"], hindi: ["{day}: {p} के बारे में लोग क्या पूछते हैं", "{day} है। {p} के बारे में लोग क्या ग़लत समझते हैं?"] },
};
export type Product = { id: number; name: string; worry: string; what: string; photo: string };
export function sayFor(x: Planned, lang: Lang, product: Product, ask: string) {
  const [hook, talk] = SAY[x.moment][lang].map((s) => s.replaceAll("{day}", x.name).replaceAll("{p}", product.name));
  return { hook, talk, slides: [hook, product.worry, product.what, ask], caption: [hook, product.worry, `${product.name}: ${product.what}`, ask].join("\n\n") };
}
/** The product this day is really about, else the one used least so far. */
export const productFor = (x: Planned, list: Product[], used: Map<number, number>) => (x.day.words && list.find((q) => x.day.words!.test(`${q.name} ${q.worry} ${q.what}`))) || [...list].sort((a, b) => (used.get(a.id) ?? 0) - (used.get(b.id) ?? 0))[0];
