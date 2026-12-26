// Starter questions: things people can answer from memory, like on a call.
// Each has the spoken question (q) and a short on-video title (t) in three languages.
export type Lang = "english" | "hinglish" | "hindi";
export type Kind = "service" | "shop" | "creator";
type Row = { theme: string; kinds?: Kind[]; q: Record<Lang, string>; t: Record<Lang, string> };
const r = (theme: string, kinds: Kind[] | undefined, en: [string, string], hg: [string, string], hi: [string, string]): Row => ({
  theme, kinds, q: { english: en[0], hinglish: hg[0], hindi: hi[0] }, t: { english: en[1], hinglish: hg[1], hindi: hi[1] },
});

export const BANK: Row[] = [
  r("mistake", undefined, ["What mistake do you see people make again and again? What should they do instead?", "The mistake I see most"], ["Log kaunsi galti baar baar karte hain? Uski jagah kya karna chahiye?", "Sabse common galti"], ["लोग कौन सी गलती बार-बार करते हैं? उसकी जगह क्या करना चाहिए?", "सबसे आम गलती"]),
  r("faq", undefined, ["What question do people ask you the most? Answer it the way you would on a call.", "You ask me this every week"], ["Log aapse sabse zyada kya poochhte hain? Jaise call par batate ho, waise hi batao.", "Yeh sawaal sab poochhte hain"], ["लोग आपसे सबसे ज़्यादा क्या पूछते हैं? जैसे कॉल पर बताते हैं, वैसे ही बताइए।", "यह सवाल सब पूछते हैं"]),
  r("myth", undefined, ["What do most people believe about your work that is not true?", "This is not true"], ["Aapke kaam ke baare mein log kya galat sochte hain?", "Yeh sach nahi hai"], ["आपके काम के बारे में लोग क्या गलत सोचते हैं?", "यह सच नहीं है"]),
  r("story", undefined, ["Tell me about one person you helped. What was wrong, and what changed?", "What changed for them"], ["Kisi ek insaan ke baare mein batao jiski aapne madad ki. Pehle kya dikkat thi, phir kya badla?", "Unke liye kya badla"], ["किसी एक इंसान के बारे में बताइए जिसकी आपने मदद की। पहले क्या दिक्कत थी, फिर क्या बदला?", "उनके लिए क्या बदला"]),
  r("howto", undefined, ["What is one useful thing people can do on their own today, without paying anyone?", "Do this yourself today"], ["Aisi ek cheez batao jo log aaj khud kar sakte hain, bina paise diye.", "Yeh aaj khud karo"], ["ऐसी एक चीज़ बताइए जो लोग आज खुद कर सकते हैं, बिना पैसे दिए।", "यह आज खुद कीजिए"]),
  r("opinion", undefined, ["What does everyone in your field do that you disagree with? Why?", "I don't agree with this"], ["Aapki field mein sab kya karte hain jisse aap sehmat nahi ho? Kyun?", "Main isse sehmat nahi"], ["आपके क्षेत्र में सब क्या करते हैं जिससे आप सहमत नहीं हैं? क्यों?", "मैं इससे सहमत नहीं"]),

  r("price", ["service"], ["What does your service cost, and what makes the price go up or down?", "What it really costs"], ["Aapki service ka kharcha kitna hai, aur price kis cheez se badalta hai?", "Asli kharcha kitna hai"], ["आपकी सेवा का खर्च कितना है, और दाम किस चीज़ से बदलता है?", "असली खर्च कितना है"]),
  r("behind", ["service"], ["Walk me through what happens after someone says yes to you. Step by step.", "What happens after you say yes"], ["Jab koi client haan bolta hai, uske baad kya hota hai? Step by step batao.", "Haan bolne ke baad kya hota hai"], ["जब कोई ग्राहक हाँ बोलता है, उसके बाद क्या होता है? एक-एक कदम बताइए।", "हाँ कहने के बाद क्या होता है"]),
  r("choose", ["service"], ["How should someone choose between you and others? What should they check first?", "Check this before you hire"], ["Kisi ko sahi service kaise chunni chahiye? Pehle kya check kare?", "Hire karne se pehle yeh dekho"], ["सही सेवा कैसे चुनें? पहले क्या देखना चाहिए?", "काम देने से पहले यह देखें"]),
  r("sign", ["service"], ["How does someone know they need your help? What signs should they look for?", "Signs you should not ignore"], ["Kaise pata chale ki ab help chahiye? Kaunse signs dekhne chahiye?", "In signs ko ignore mat karo"], ["कैसे पता चले कि अब मदद चाहिए? कौन से संकेत देखने चाहिए?", "इन संकेतों को अनदेखा न करें"]),

  r("choose", ["shop"], ["How does someone pick the right product from you? What do you ask them first?", "How to pick the right one"], ["Customer sahi product kaise chune? Aap pehle kya poochhte ho?", "Sahi wala kaise chunein"], ["ग्राहक सही चीज़ कैसे चुने? आप पहले क्या पूछते हैं?", "सही वाला कैसे चुनें"]),
  r("behind", ["shop"], ["How is your product made or chosen? Tell me the part customers never see.", "The part you never see"], ["Aapka product kaise banta ya select hota hai? Woh batao jo customer kabhi nahi dekhta.", "Yeh aapne kabhi nahi dekha"], ["आपकी चीज़ कैसे बनती या चुनी जाती है? वह बताइए जो ग्राहक कभी नहीं देखता।", "यह आपने कभी नहीं देखा"]),
  r("howto", ["shop"], ["What is the right way to use your product? What do people get wrong?", "You may be using it wrong"], ["Aapka product use karne ka sahi tareeka kya hai? Log kya galat karte hain?", "Shayad aap galat use kar rahe ho"], ["आपकी चीज़ इस्तेमाल करने का सही तरीका क्या है? लोग क्या गलत करते हैं?", "शायद आप गलत इस्तेमाल कर रहे हैं"]),
  r("price", ["shop"], ["Why does a cheap one cost less? What does the customer lose?", "Why the cheap one is cheap"], ["Sasta wala sasta kyun hota hai? Customer ko kya nuksaan hota hai?", "Sasta wala sasta kyun hai"], ["सस्ता वाला सस्ता क्यों होता है? ग्राहक को क्या नुकसान होता है?", "सस्ता वाला सस्ता क्यों है"]),

  r("lesson", ["creator"], ["What did you learn the hard way this year?", "I learned this the hard way"], ["Is saal aapne kaunsi baat mushkil se seekhi?", "Yeh mushkil se seekha"], ["इस साल आपने कौन सी बात मुश्किल से सीखी?", "यह मुश्किल से सीखा"]),
  r("behind", ["creator"], ["Take me through a normal day. Which part would surprise people?", "What my day really looks like"], ["Apna ek normal din batao. Kaunsa part logon ko surprise karega?", "Mera din asal mein aisa hai"], ["अपना एक आम दिन बताइए। कौन सा हिस्सा लोगों को चौंकाएगा?", "मेरा दिन असल में ऐसा है"]),
  r("list", ["creator"], ["Which three things do you use or do every week, and why?", "3 things I use every week"], ["Kaunsi teen cheezein aap har hafte use karte ho, aur kyun?", "Har hafte ki 3 cheezein"], ["कौन सी तीन चीज़ें आप हर हफ्ते इस्तेमाल करते हैं, और क्यों?", "हर हफ्ते की 3 चीज़ें"]),
  r("start", ["creator"], ["If you had to start again from zero, what would you do first?", "If I started from zero"], ["Agar zero se shuru karna ho, toh pehle kya karoge?", "Agar zero se shuru karun"], ["अगर शून्य से शुरू करना हो, तो पहले क्या करेंगे?", "अगर शून्य से शुरू करूँ"]),
];

export function bankFor(kind: Kind): Row[] {
  return BANK.filter((b) => !b.kinds || b.kinds.includes(kind));
}

/** Pick n questions: unused first, themes that did well first, and no theme twice while others remain. */
export function pick(kind: Kind, lang: Lang, usedTexts: string[], themeOrder: string[], n: number) {
  const useCount = (x: Row) => usedTexts.filter((u) => u === x.q[lang]).length;
  const rank = (x: Row) => { const i = themeOrder.indexOf(x.theme); return i < 0 ? themeOrder.length : i; };
  const pool = bankFor(kind).map((x, i) => ({ x, i })).sort((a, b) => useCount(a.x) - useCount(b.x) || rank(a.x) - rank(b.x) || a.i - b.i);
  const out: Row[] = [];
  for (const allowRepeat of [false, true])
    for (const { x } of pool)
      if (out.length < n && !out.includes(x) && (allowRepeat || !out.some((o) => o.theme === x.theme))) out.push(x);
  return out.map((x) => ({ theme: x.theme, text: x.q[lang], title: x.t[lang] }));
}
