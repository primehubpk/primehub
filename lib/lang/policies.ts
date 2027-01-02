import type { Lang } from './index';

/**
 * The shop's own rules are saved in English in the admin. These are the same lines in the other two
 * languages. A line that is changed in the admin is shown as it was written there.
 */
const LINES: Array<[english: string, roman: string, urdu: string]> = [
  ['By shopping at PrimeHub, you agree to the following terms:', 'PrimeHub se khareedari par ye sharten lagti hain:', 'پرائم ہب سے خریداری پر یہ شرائط لاگو ہیں:'],
  ['Order Confirmation', 'Order pakka hona', 'آرڈر پکا ہونا'],
  ['All orders placed on the website are subject to confirmation via WhatsApp or Phone Call.', 'Website par diya gaya har order WhatsApp ya phone call par pakka kiya jata hai.', 'ویب سائٹ پر دیا گیا ہر آرڈر واٹس ایپ یا فون کال پر پکا کیا جاتا ہے۔'],
  ['Delivery Timeline', 'Delivery ka waqt', 'ڈیلیوری کا وقت'],
  ['Standard delivery takes 3-5 working days within Pakistan. International shipping times vary by location.', 'Pakistan mein delivery 3 se 5 kaam ke din leti hai. Doosre mulkon ka waqt jagah ke hisaab se hota hai.', 'پاکستان میں ڈیلیوری 3 سے 5 کام کے دن لیتی ہے۔ دوسرے ملکوں کا وقت جگہ کے حساب سے ہوتا ہے۔'],
  ['Pricing', 'Qeemat', 'قیمت'],
  ['We reserve the right to change prices and deals without prior notice. However, confirmed orders will be honored at the price at the time of purchase.', 'Qeemat aur deals pehle bataye baghair badal sakti hain. Jo order pakka ho chuka, wo usi waqt ki qeemat par milega.', 'قیمتیں اور ڈیلز پہلے بتائے بغیر بدل سکتی ہیں۔ جو آرڈر پکا ہو چکا، وہ اسی وقت کی قیمت پر ملے گا۔'],
  ['Since bangles are fragile items, we have a very clear policy to protect both the buyer and the seller:', 'Choorian nazuk hoti hain, is liye khareedne wale aur bechne wale dono ke liye saaf usool hain:', 'چوڑیاں نازک ہوتی ہیں، اس لیے خریدنے والے اور بیچنے والے دونوں کے لیے صاف اصول ہیں:'],
  ['Damage on Arrival', 'Tooti hui pohanche to', 'ٹوٹی ہوئی پہنچے تو'],
  ['If you receive broken bangles, we offer a 100% Exchange or Refund.', 'Choorian tooti hui milein to hum poori badal kar dete hain ya poore paise wapas.', 'چوڑیاں ٹوٹی ہوئی ملیں تو ہم پوری بدل کر دیتے ہیں یا پورے پیسے واپس۔'],
  ['Unboxing Video (Mandatory)', 'Parcel kholne ki video (zaroori)', 'پارسل کھولنے کی ویڈیو (ضروری)'],
  ['To claim a return for damaged items, customers must provide a clear unboxing video recorded while opening the parcel for the first time. Without a video, claims cannot be processed.', 'Tooti cheez ki wapsi ke liye pehli dafa parcel kholte waqt ki saaf video zaroori hai. Video ke baghair wapsi nahi ho sakti.', 'ٹوٹی چیز کی واپسی کے لیے پہلی دفعہ پارسل کھولتے وقت کی صاف ویڈیو ضروری ہے۔ ویڈیو کے بغیر واپسی نہیں ہو سکتی۔'],
  ['Timeframe', 'Kitne waqt mein', 'کتنے وقت میں'],
  ['Any issues must be reported via WhatsApp within 24 hours of receiving the delivery.', 'Koi bhi masla ho to parcel milne ke 24 ghante ke andar WhatsApp par batayein.', 'کوئی بھی مسئلہ ہو تو پارسل ملنے کے 24 گھنٹے کے اندر واٹس ایپ پر بتائیں۔'],
  ['Change of Mind', 'Irada badal jaye to', 'ارادہ بدل جائے تو'],
  ["We do not offer returns or exchanges for 'change of mind' or incorrect size selection by the customer. Please check the size guide carefully before ordering.", 'Irada badalne par ya ghalat size chunne par wapsi ya tabdeeli nahi hoti. Order se pehle Size details dhyan se dekh lein.', 'ارادہ بدلنے پر یا غلط سائز چننے پر واپسی یا تبدیلی نہیں ہوتی۔ آرڈر سے پہلے سائز کی تفصیل دھیان سے دیکھ لیں۔'],
  ['Refund Process', 'Paise wapas', 'پیسے واپس'],
  ['Once approved, refunds are processed within 3-5 working days via EasyPaisa, JazzCash, or Bank Transfer.', 'Manzoori ke baad paise 3 se 5 kaam ke din mein EasyPaisa, JazzCash ya bank se wapas hote hain.', 'منظوری کے بعد پیسے 3 سے 5 کام کے دن میں ایزی پیسہ، جاز کیش یا بینک سے واپس ہوتے ہیں۔'],
  ['At PrimeHub, we value your privacy. We only collect essential information like your Name, Phone Number, and Delivery Address to process your orders and provide a better shopping experience.', 'PrimeHub mein aap ki maloomat ki qadar hai. Hum sirf zaroori cheezein lete hain: naam, phone number aur delivery ka pata, taake order pohanch sake aur khareedari asaan ho.', 'پرائم ہب میں آپ کی معلومات کی قدر ہے۔ ہم صرف ضروری چیزیں لیتے ہیں: نام، فون نمبر اور ڈیلیوری کا پتا، تاکہ آرڈر پہنچ سکے اور خریداری آسان ہو۔'],
  ['Data Usage', 'Maloomat ka istemal', 'معلومات کا استعمال'],
  ['Your information is used solely for order delivery and customer support via WhatsApp.', 'Aap ki maloomat sirf order pohanchane aur WhatsApp par madad ke liye istemal hoti hai.', 'آپ کی معلومات صرف آرڈر پہنچانے اور واٹس ایپ پر مدد کے لیے استعمال ہوتی ہیں۔'],
  ['Security', 'Hifazat', 'حفاظت'],
  ['We do not sell or share your personal data with third-party marketing agencies.', 'Hum aap ki maloomat kisi ishtihaari company ko na bechte hain na dete hain.', 'ہم آپ کی معلومات کسی اشتہاری کمپنی کو نہ بیچتے ہیں نہ دیتے ہیں۔'],
  ['Payments', 'Paise dena', 'پیسے دینا'],
  ['Since we primarily offer Cash on Delivery (COD) and WhatsApp-based ordering, we do not store your credit card or bank details on our servers.', 'Zyada tar order cash on delivery aur WhatsApp par hote hain, is liye hum aap ke card ya bank ki tafseel apne paas nahi rakhte.', 'زیادہ تر آرڈر کیش آن ڈیلیوری اور واٹس ایپ پر ہوتے ہیں، اس لیے ہم آپ کے کارڈ یا بینک کی تفصیل اپنے پاس نہیں رکھتے۔'],
  ['Cookies', 'Cookies', 'کوکیز'],
  ['Our website uses cookies to remember your cart items and preferences.', 'Website aap ka cart aur pasand yaad rakhne ke liye cookies istemal karti hai.', 'ویب سائٹ آپ کا کارٹ اور پسند یاد رکھنے کے لیے کوکیز استعمال کرتی ہے۔'],
];
const KNOWN = new Map(LINES.map(([english, ro, ur]) => [english, { en: english, ro, ur }]));
const say = (line: string, lang: Lang) => KNOWN.get(line.trim())?.[lang] ?? line;

/** "Heading: text" lines become a heading and its text. */
export const policy = (text: string, lang: Lang) => text.split('\n').filter((line) => line.trim()).map((line) => {
  const parts = /^([A-Z][\w ()-]{2,40}):\s+(.+)$/.exec(line);
  return parts ? { head: say(parts[1], lang), text: say(parts[2], lang) } : { head: '', text: say(line, lang) };
});
