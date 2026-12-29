# প্রত্যয়নপত্র খসড়া প্যাড (Smart Certificate Pad Generator)

HTML, CSS ও JavaScript দিয়ে তৈরি PWA। কোনো server, login, database, paid API বা tracking নেই।

**এটি শুধু খসড়া তৈরি করে।** "খসড়া / অনুমোদনের জন্য" watermark শুরুতে বন্ধ থাকে, **সেটিংস** থেকে চালু করা যায়। স্বাক্ষর বা সিল যোগ করার ব্যবস্থা নেই। তথ্য যাচাই ও অনুমোদন কর্তৃপক্ষের দায়িত্ব।

## ১. কীভাবে চালু করবেন
`index.html`-এ ডাবল ক্লিক করলে চলবে না (ব্রাউজার ফন্ট ও PDF ইঞ্জিন আটকে দেয়)। একটি local server লাগবে:

1. ZIP ফাইলটি extract করুন।
2. কম্পিউটারে Python থাকলে `certificate-app` ফোল্ডারে terminal খুলে লিখুন: `python -m http.server 8000`
3. ব্রাউজারে `http://localhost:8000` খুলুন।

শুধু মোবাইল থাকলে সরাসরি ধাপ ২ অনুসরণ করুন।

## ২. GitHub Pages-এ বিনামূল্যে প্রকাশ
1. github.com-এ একটি বিনামূল্যের account খুলুন।
2. **New repository** চাপুন, নাম দিন `certificate-pad`, **Public** রাখুন, তারপর Create।
3. **Add file → Upload files** চাপুন। `certificate-app` ফোল্ডারের **ভেতরের** সব ফাইল ও ফোল্ডার (`index.html`, `assets`, `lib` ইত্যাদি) টেনে আনুন, তারপর **Commit changes**। ফোল্ডারসহ upload কম্পিউটার থেকে করা সহজ।
4. **Settings → Pages**-এ যান। Source: **Deploy from a branch**, Branch: **main**, Folder: **/(root)**, তারপর Save।
5. কয়েক মিনিট পর `https://আপনার-username.github.io/certificate-pad/` ঠিকানায় অ্যাপ চালু হবে।

Public repository সবাই দেখতে পারে। লোগো, প্রতিষ্ঠানের নাম ও মোবাইল নম্বর সেখানে থাকবে। কোনো ব্যক্তির তথ্য, নমুনা সনদ বা তৈরি করা PDF upload করবেন না।

## ৩. Android Chrome থেকে Install
1. Chrome-এ আপনার GitHub Pages ঠিকানা খুলুন।
2. উপরে "অফলাইনে ব্যবহারের জন্য প্রস্তুত" লেখা আসা পর্যন্ত অপেক্ষা করুন।
3. **অ্যাপ ইনস্টল** বোতাম চাপুন, অথবা Chrome menu (⋮) → **Add to Home screen / Install app**।

## ৪. Letterhead বা লোগো পরিবর্তন
- **সেটিংস → Letterhead upload**: সম্পূর্ণ A4 portrait পাতার ছবি দিন (আদর্শ মাপ 1654×2339 px)। আপনার দেওয়া header থেকে তৈরি `assets/img/letterhead-a4.jpg` ব্যবহার করতে পারেন।
- letterhead দিলে অ্যাপের নিজস্ব header লুকিয়ে যায়। লেখা header-এর উপর উঠলে **Letterhead header-এর উচ্চতা** বাড়ান।
- **Logo upload** শুধু লোগো বদলায়।
- **আপলোড করা ছবি সরান** চাপলে মূল design ফিরে আসে।

আপলোড করা ছবি শুধু ওই ডিভাইসের ব্রাউজারে থাকে। সব ডিভাইসে বদলাতে চাইলে `assets/img/logo.png` ফাইলটি বদলান।

## ৫. Default লেখা পরিবর্তন
**সেটিংস → Default template**-এ লেখা সম্পাদনা করুন। ব্যবহারযোগ্য চিহ্ন:
`{নাম}` `{জন্মতারিখ}` `{পরিচয়}` `{পিতার নাম}` `{মাতার নাম}` `{ঠিকানা}` `{বাসিন্দা}` `{পরিবার}` `{চরিত্র}`

`{বাসিন্দা}`, `{পরিবার}`, `{চরিত্র}` বাক্যগুলো ফর্মে টিক দিলেই কেবল যুক্ত হয়।

সেটিংস শুধু ওই ডিভাইসে থাকে। সবার জন্য স্থায়ীভাবে বদলাতে `app.js`-এর উপরের `DEFAULTS` অংশ সম্পাদনা করুন।

## ৬. নতুন ব্যক্তির PDF তৈরি
1. **Reset Form** চাপুন।
2. তথ্য পূরণ করুন। তারিখ বাংলা সংখ্যায় চাইলে "তারিখের সংখ্যা" থেকে বাংলা নির্বাচন করুন।
3. যে বক্তব্য নিজে যাচাই করেছেন শুধু সেগুলোতে টিক দিন।
4. **Preview Certificate** চেপে দেখে নিন। লেখা না ধরলে **স্বয়ংক্রিয়ভাবে মানিয়ে নিন** চাপুন।
5. **Download Draft PDF** চাপুন। ফাইলের নাম হবে `Draft_রেফারেন্স_নাম.pdf`।
6. **Print** করলে Paper: A4, Scale: 100%, Margins: None, Background graphics: On রাখুন।

## আগের ফাইল ও সংশোধন
- বাম পাশের **☰** menu: হোম, আগের ফাইল, সংশোধন।
- সংরক্ষণ, Download বা Print করলে ফর্মের তথ্য (পরিচয়পত্র নম্বরসহ) এই ডিভাইসে জমা হয়। শেয়ার করা ফোনে সাবধান থাকুন।
- **সংশোধন**-এ রেফারেন্স নম্বর দিন, পরিবর্তন করে আবার সংরক্ষণ বা Download করুন।
- এই তালিকা অন্য ফোনে যায় না। Browser data মুছলে বা **Clear All Data** চাপলে মুছে যায়।

## ৭. Offline ব্যবহার
অনলাইনে একবার খুলে "অফলাইনে ব্যবহারের জন্য প্রস্তুত" দেখার পর internet ছাড়াই ফর্ম, preview, QR ও PDF কাজ করে। Browser data বা site storage মুছলে আবার একবার অনলাইনে খুলতে হবে।

## গোপনীয়তা
- অ্যাপ কোনো তথ্য বাইরে পাঠায় না।
- অসমাপ্ত ফর্ম মনে রাখা হয় কেবল "মনে রাখুন" টিক দিলে; সংরক্ষিত ফাইল "আগের ফাইল"-এ থাকে। **Clear All Data** সব মুছে দেয়। Download করা PDF আলাদাভাবে মুছতে হবে।
- QR-এ শুধু রেফারেন্স ও একটি random ID থাকে (জলছাপ চালু থাকলে "UNVERIFIED-DRAFT" লেখাও থাকে)। অনুমোদিত URL দিলে URL-এর সাথে রেফারেন্স ও ID থাকে। রেফারেন্স নম্বরে ব্যক্তিগত তথ্য লিখবেন না।
- এটি কোনো verification system নয়।

## আপডেট করা
কোনো ফাইল বদলালে `service-worker.js`-এর `VERSION` বাড়ান (`certpad-v1` → `certpad-v2`), নাহলে ফোনে পুরনো কপি থাকবে।

## ফাইল ও গঠন
| ফাইল | কাজ |
|---|---|
| `index.html`, `style.css` | ফর্ম, A4 preview, print |
| `app.js` | template, যাচাই, সেটিংস, QR |
| `pdf.js` | PDF writer: preview-এর অবস্থান মেপে font embed করা A4 PDF |
| `manifest.json`, `service-worker.js` | install ও offline |
| `lib/` | harfbuzzjs (বাংলা যুক্তাক্ষর shaping), qrcode-generator |
| `assets/fonts/` | Hind Siliguri, Tinos (SIL/Apache লাইসেন্স) |

সাধারণ PDF library (যেমন jsPDF) বাংলা যুক্তাক্ষর ভেঙে ফেলে, তাই HarfBuzz ব্যবহার করা হয়েছে।
