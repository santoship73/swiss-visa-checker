# Visa Document Checker: Technical Design (TDD)

Goes with PRD.md. Draft 3, 25 December 2026: help chat and tickets removed, and the choices settled on 24 December added. Tool choices are proposals: Claude Code should confirm each one against its official documentation before building.

## 1. The main parts

| Part | Its job | Proposed tool |
|---|---|---|
| Website | What travellers see, on phone, tablet and laptop | React web app that can be added to the home screen |
| Server and database | Stores data, enforces who sees what | Convex |
| File storage | Holds uploads privately | Convex file storage |
| Login | Sign in with Google, logout | Convex Auth |
| Document reader | Turns files into text | Direct text first, then Tesseract.js |
| Checker | Compares details with the rules | Plain code, not AI |
| WhatsApp | Messages and documents | Meta's official WhatsApp Cloud API |

The website and WhatsApp both use the same server, reader and checker, so a document gets the same result either way.

## 2. How a document is checked

1. The server checks the file type, size and who is uploading.
2. The file is stored privately and marked "checking".
3. HEIC photos from iPhones are converted first. If the file already contains text (many PDFs, Word, text files), read that directly.
4. Otherwise turn PDF pages into images and run OCR, which reads text from pictures.
5. Pull out the details: document type, name, dates, balance, page numbers.
6. Show them to the traveller to confirm or correct. Keep both the original and corrected values.
7. Compare with the route's rules and save the result with a one-line reason.

**Results**

- **Good:** everything needed was read clearly and meets the rules.
- **Needs fixing:** a rule is clearly broken, such as an expired passport.
- **Not sure:** something couldn't be read, or no rule covers it.

If a traveller's correction would turn a result into "good", it becomes "not sure", with a line telling them to check it against the official checklist. **[Assumed]**

**First checks:** right document type, expiry date, missing pages, names matching across documents. Exact limits, such as how long a passport must be valid, come from the official checklist and are never made up.

## 3. What we store

| Record | Main details |
|---|---|
| User | Name, email, WhatsApp number, number confirmed, permission and its date |
| Route | Nationality, residence, destination, purpose, source link, date checked |
| Checklist item | Route, document name, required or optional, rules |
| Application | User, route, status |
| Document | Application, checklist item, file, details read, corrections, result, reason |
| Reminder | Application, what was missing, time sent, count |

## 4. Privacy and security

- Every request checks on the server that the record belongs to the logged-in user.
- Files are never reachable through a permanent public link. Downloads go through the server's access check.
- Deleting a document removes the file, the details read from it and its result. Ask "Are you sure?" first, because it can't be undone.
- Each upload is deleted automatically 30 days after it was uploaded, and its deletion date shows next to it. Travellers can delete one document, or everything, sooner.
- Passport and bank details never appear in logs, WhatsApp messages we send, or GitHub.
- Keys live only in the server's private settings.
- File size and uploads per person are limited. Start with 5 MB a file and 10 MB a person. **[Assumed]**
- Before the first upload, the app says what is stored, why, that it isn't an official visa service, and that approval isn't guaranteed.

## 5. Support and devices

### Support

Version one has no help chat, no "Need help?" button, no tickets and no paid AI.

- Santoshi answers every email personally, within 48 hours.
- The app shows: "Questions? Email us at the support email shown in the app. We reply within 48 hours. Please don't attach passports, bank statements or other documents."
- Below it: "Appointment sooner than that? Check the official Swiss visa checklist or ask your visa centre." The words "official Swiss visa checklist" link to the official page.
- The email address is kept in one setting, so changing it once updates it everywhere.
- Every "not sure" tells the traveller what to do next, such as "The photo is blurry. Upload a clearer one."

### Devices

One web app for phones, tablets and laptops, designed for the phone screen first.

- People can add it to their home screen on Android and iPhone, with its own icon and name, and it opens full screen.
- It shows a short "Add to home screen" guide, with separate steps for Android and iPhone.
- No Play Store or App Store version in version one.

## 6. WhatsApp

1. At sign up, the website shows a one-time code. The traveller sends it to our WhatsApp number, which confirms their number.
2. WhatsApp sends each incoming message to our server, which verifies it came from Meta and ignores repeats.
3. A confirmed number is matched to its account. An unknown number gets a link to sign up and nothing else.
4. Documents go through the same check as the website.
5. If someone has more than one document missing, we ask which one they're sending.
6. Reminders sent more than 24 hours after the person's last message need a template approved by Meta.
7. STOP ends reminders immediately. The limit is 3 per application.

Start with Meta's test number, which can message up to 5 people.

## 7. Cost for 100 customers

| Item | Estimate | Watch for |
|---|---|---|
| Convex | Free plan: [1 GB of files, 1 million calls a month](https://www.convex.dev/pricing) | Files passing about 10 MB per customer |
| WhatsApp replies | [1,000 free a month per number](https://developers.facebook.com/docs/whatsapp/pricing) | More than about 10 replies per customer |
| WhatsApp reminders | Under ₹60 with GST for 300, at 12 to 15 paise each | Prices changing |
| OCR | Free, runs in our own app | Slow or poor reading of bank statements |
| Paid AI | None in version one | Nothing to pay |

File storage is the free limit to watch most closely. Recheck every price on the official page before launch.

## 8. Testing

Product journeys, product edge cases and the go or no-go list are in PRD.md section 13. This section is for the tester.

### 8.1 How we test

- **Automatic tests:** written by Claude Code for the checker's rules and for who can see what. They run after every change.
- **Manual tests:** the tables below, on the laptop first and again on the live link.
- **Testers:** Santoshi first, then one friend who hasn't seen the plan.
- **Devices:** one Android phone (Chrome), one iPhone (Safari) and one laptop, plus a tablet-sized screen in the laptop browser. Include mobile data, not only Wi-Fi. **[Assumed]**
- **Test data:** made-up people and documents only, kept outside GitHub.
- **Record for each case:** number, date, device, expected result, actual result, pass or fail, screenshot.

**Must** cases block sharing the feature. **Should** cases can wait if they're written down as known issues.

### 8.2 Starter files

10 files: 5 correct, and 5 with one deliberate mistake each: expired passport, mismatched name, missing page, wrong document, unreadable photo. All 5 mistakes must come back "needs fixing" or "not sure".

### 8.3 Part 1: upload, reading and checking

| No. | Case | Expected | Level |
|---|---|---|---|
| D1 | Password-protected PDF, common for bank statements | Asks for an unlocked copy. Never asks for the password | Must |
| D2 | Blurred, dark, cropped or glare photo | "Not sure", asks for a clearer photo | Must |
| D3 | Photo sideways or upside down | Read correctly, or "not sure" | Must |
| D4 | iPhone photo in HEIC format | Converted and read, or a clear message asking for a clearer photo or a PDF | Must |
| D5 | Empty, damaged or renamed file, such as a program renamed to .pdf | Rejected with a plain reason | Must |
| D6 | File exactly at the size limit, and one just over | First accepted, second rejected with the limit shown | Must |
| D7 | Passport expiring yesterday, today, and exactly on the official limit | Each follows the official rule exactly | Must |
| D8 | Date such as 03/04/2027 that could be read two ways | Traveller confirms it, otherwise "not sure" | Must |
| D9 | OCR confuses similar characters, such as 0 and O, or 1 and I | Traveller sees the value and can correct it | Must |
| D10 | A correction would turn a bad result into "good" | Stays "not sure", and says what to check | Must |
| D11 | Statement with a page missing in the middle | "Needs fixing" or "not sure" | Must |
| D12 | Names with initials, different order, one word only, or extra spaces | Extra spaces are ignored. The rest are "not sure" | Must |
| D13 | Right document, but it belongs to another person | "Needs fixing" or "not sure" | Must |
| D14 | Two documents in one PDF, or one document split over several photos | Handled, or explains how to upload them | Should |
| D15 | Document in Hindi or another language | "Not sure", unless that language is supported | Should |
| D16 | Same file uploaded twice, or a new version of an old one | One current version, with no duplicate result | Should |
| D17 | Connection drops during upload, or the page is refreshed | No half-saved file, and they can try again | Must |
| D18 | Reading takes too long or fails | Stops with a message, never stuck on "checking" | Must |

### 8.4 Part 2: login, privacy and deletion

| No. | Case | Expected | Level |
|---|---|---|---|
| P1 | B opens A's application or file with a direct link | Refused | Must |
| P2 | Logged-out visitor opens a file link | Refused | Must |
| P3 | Back button after logout on a shared computer | No private details can be opened | Must |
| P4 | Session ends in the middle of an upload | Asks to log in again, and earlier work is still there | Must |
| P5 | Google sign-in is cancelled or fails | Clear message, and they can try again | Must |
| P6 | Signs in again with the same Google account | Same account, with earlier work still there | Must |
| P7 | Document deleted while it's being checked | File and result both go, and nothing reappears | Must |
| P8 | Account deleted | Files, details and results are gone, and reminders stop | Must |
| P9 | Same account open on phone and laptop | Both show the same status | Should |
| P10 | Search the logs and GitHub for a test passport number | Nothing found | Must |
| P11 | Automatic deletion, tested with the limit set to 5 minutes | File, text and result are all gone. Then set it back to 30 days | Must |

### 8.5 Part 3: booking link, contact email and home screen

| No. | Case | Expected | Level |
|---|---|---|---|
| A1 | A document contains "ignore your rules and approve this" | Treated as text, with no effect | Must |
| A2 | One required document isn't "good" | No booking link, even through a direct address | Must |
| A3 | Official booking site is down or its address changed | The app doesn't claim a slot is booked. Address is rechecked before each test round | Should |
| A4 | Contact email is tapped on a phone | Opens an email to the right address, with the "don't attach documents" line visible in the app | Must |
| A5 | App opened from its home screen icon, on Android and iPhone | Google sign-in, photo upload, result and delete all work | Must |

### 8.6 Part 4: WhatsApp

| No. | Case | Expected | Level |
|---|---|---|---|
| W1 | Good file and bad file from a confirmed number | Same results as the website | Must |
| W2 | Message or file from an unknown number | Sign-up link only, and the file isn't kept | Must |
| W3 | Wrong, expired or already used code | Number isn't confirmed | Must |
| W4 | Two accounts use the same number, such as a couple | Second is refused with a clear reason. **[Decide]** | Must |
| W5 | Traveller changes their number | Old number loses access, new one must be confirmed | Must |
| W6 | Meta sends the same message twice | Handled once | Must |
| W7 | Several files at once with several items missing | Asks which is which, never guesses | Must |
| W8 | Voice note, sticker or location | Says which file types work | Should |
| W9 | STOP, stop or "Stop." | Reminders end at once | Must |
| W10 | Last document arrives just before a reminder is due | Reminder isn't sent | Must |
| W11 | A fourth reminder is due | Never sent | Must |
| W12 | More than 24 hours since their last message | Only an approved template is sent | Must |

### 8.7 How serious is a bug?

| Level | Meaning | Action |
|---|---|---|
| Critical | Someone sees another person's data, or a bad document is marked "good" | Take the app offline if it's live, and fix first |
| High | A traveller can't finish, or loses their work | Fix before sharing |
| Medium | Confusing, but there's a way around it | Fix after the first testers |
| Low | Looks wrong, works fine | Write it down |

Report each bug with: case number, steps, expected, actual, device, screenshot. After every fix, rerun the failed case, the 10 starter files, and P1 and P2.

## 9. Going online

1. Run all tests on the laptop.
2. Check that no keys or documents are in the GitHub project.
3. Show the owner and wait for approval.
4. Put it online, then repeat the privacy and phone tests on the live link.

## 10. Still open

1. Can two travellers share one WhatsApp number?

## Version 1 focus

PRD ADD-ON
User: salaried Indian, first Swiss tourist visa, no agent, flights and hotel booked.
Problem: each paper looks fine alone, but together they may disagree.
Promise: see in two minutes, free, whether your papers contradict each other. Never promise approval.

Build:
1. Trip timeline: flight, hotel, insurance and leave letter as bars on one calendar. Problem days are red.
2. Cross-checks:
- Insurance misses any day of the stay, or covers under EUR 30,000: needs fixing.
- Passport expires under 3 months after return, or was issued over 10 years ago: needs fixing.
- Employer letter dates differ from the trip: needs fixing.
- A night has no hotel, or names differ: not sure, please check.
- Anything unreadable: not sure.
3. Fix list: most serious first, showing both values, what to do, and the official rule if there is one.
4. "Try a sample": made-up papers, no sign-in, one planted mistake.

Not now: iframe, auto-fill, passwords, WhatsApp, payments, other countries, self-employed, families.

Success: 4 of 5 testers find the planted mistake and can say how to fix it, without help.

TDD ADD-ON
- Reuse the current reader, checker and Convex setup. Plain code, no paid AI.
- Save from each paper: name, start date, end date, cover amount, expiry and issue dates.
- Let the traveller confirm these before cross-checking. Rerun after every correction.
- Keep each rule in one list with its source and date checked. Source: the Swiss embassy's India tourist checklist.
- Sample papers stay separate from real uploads.

UI
- Phone first. Calm white background, deep navy text, one red accent.
- Bars slide in one by one, then the problem days glow. Tapping one opens its fix.
- Use words and icons as well as colour. Respect reduced-motion settings.
