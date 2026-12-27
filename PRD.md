# Visa Document Checker: Product Requirements (PRD)

Owner: Santoshi. Draft 3, 25 December 2026: help chat and tickets removed, and the choices settled on 24 December added. Lines marked **[Decide]** are yours to settle. Lines marked **[Assumed]** are guesses to confirm or change.

## 1. The problem

People applying for a visa can find out too late that a document is missing, expired or doesn't match the rest. The checklist sits on one website, the documents are scattered, and nobody checks them together before the appointment. **[Assumed]** Confirm this with your first testers.

## 2. The product in one line

Tell us where you're travelling, upload your documents, and find out what needs fixing before you book your visa appointment.

## 3. First user

An Indian citizen living in India, applying for a tourist visa to Switzerland. **[Assumed]** Change this if you know someone applying for a different visa now, so they can test it.

## 4. The user's journey

1. Signs in with Google, gives a WhatsApp number and agrees to be messaged.
2. Enters nationality, country of residence, destination and purpose of trip.
3. Sees the official checklist, with its source link and the date it was checked.
4. Uploads each document as a PDF, photo, Word or text file.
5. Sees the details we read and corrects anything wrong.
6. Gets "good", "needs fixing" or "not sure" for each document, with a reason.
7. If they have a question, uses the contact email shown in the app.
8. If they leave with documents missing, gets a WhatsApp reminder and can send the documents there.
9. When everything is ready, opens the official booking link and picks their own slot.

## 5. Version one features

| Feature | Done when |
|---|---|
| Trip details and checklist | The first route shows its official checklist, source link and date checked. Any other route says "not supported yet" |
| Upload | PDF, photo (JPG, PNG and iPhone HEIC), Word and text files all upload from a phone |
| Reading documents | Name, dates and balance are shown, and the traveller can correct them |
| Document check | On 10 made-up files, all 5 with a deliberate mistake come back "needs fixing" or "not sure", never "good" |
| Login and privacy | People sign in with Google. Account B can't open account A's files, even with a direct link |
| Delete | Uploads are deleted automatically after 30 days, and the deletion date shows next to each one. A traveller can delete a document or everything sooner, after an "Are you sure?", and the file, the text read from it and its result are all gone |
| Installable | It can be added to the home screen on Android and iPhone, and sign-in and upload work from the icon |
| Contact email | The contact lines in section 6 show in the app, and the links work |
| Booking link | It appears once every required document is "good", and opens the official site |
| WhatsApp | A document sent from a confirmed number is checked and shows the same result on the website |
| Reminders | They name what's missing, stop after 3, and stop at once on STOP |

## 6. Questions, support and devices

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

## 7. Build order

| Part | Build |
|---|---|
| 1 | Trip details, checklist, upload, reading and checking |
| 2 | Google sign-in, private files, delete, public link that works on a phone |
| 3 | Booking link, contact email, add to home screen |
| 4 | WhatsApp on Meta's test number, then testing with 2 or 3 people |

After each part, run its **Must** cases from TDD.md section 8 before starting the next part.

**Checkpoints:** if the check still misses obvious mistakes after part 2, fix that before going on. If the website isn't working after part 3, WhatsApp waits until it is.

## 8. Not in version one

- Booking a slot for the traveller. We only give the official link.
- Saying whether a document is genuine.
- Submitting the application.
- Payments, and more than one route.
- Help chat, "Need help?" button, tickets and any paid AI.

## 9. Version two

- A public website that explains the product and brings people in.
- Payments: personal UPI checked by hand for the first few, then a business payment service that confirms each payment.
- More countries and visa types.
- A real WhatsApp number for 100 customers.

## 10. How we'll know it works

- 2 or 3 people finish the whole journey without help. **[Assumed]**
- Number of real problems caught before an appointment.
- Number of wrong results, especially a bad document marked "good".
- What people say afterwards, in their own words.

## 11. Risks

| Risk | What we do |
|---|---|
| A bad document is marked "good" | Say "not sure" when unclear, and test with deliberate mistakes |
| The official checklist changes | Show the source and date checked, and recheck before each test round |
| Passport or bank details leak | Private files, access checks on the server, easy delete, automatic deletion after 30 days, made-up documents in early testing |
| People think we're an official service | Say clearly that we're not, before the first upload |
| Free limits run out | Upload limits, and deletion of old files. Use Convex's Free plan, which stops at its limits |

## 12. Sign-up list

| Account | Why | Cost | Needed by | Keep ready |
|---|---|---|---|---|
| [GitHub](https://github.com/signup) | Stores the code | Free | Part 1 | Email |
| [Convex](https://www.convex.dev) | Runs the app, stores data and files | Free plan | Part 1 | GitHub login |
| [Meta for Developers](https://developers.facebook.com) | WhatsApp test number | Free to start | Part 4, start early | Facebook login, phone |
| WhatsApp Business account | Real number for 100 customers | Pay per message | Version two | Spare phone number, card, business details |

You create the accounts and enter passwords, codes, cards and keys yourself. Claude Code can guide you through each step and do the setup inside the project.

## 13. Testing: what the product manager checks

You check whether the product does the right thing for a traveller. The tester checks whether it breaks (TDD.md, section 8). If you're doing both jobs, run the tester's list first, then this one as if you were a new user. **[Assumed]** Only made-up documents are used in every round.

### Who does what

| Person | Job |
|---|---|
| Product manager | Decides the expected result for each case, runs the journeys below, makes the final go or no-go call |
| Tester | Runs every case in TDD.md section 8, records expected and actual results, reports bugs, retests fixes |
| Claude Code | Writes and runs the automatic tests, and shows the raw results, including failures |

**Testers:** Santoshi first, then one friend who hasn't seen the plan. Test on one Android phone (Chrome), one iPhone (Safari) and one laptop.

### Journeys to complete on a phone

| No. | Journey | Passes when |
|---|---|---|
| J1 | Everything correct, sign up to booking link | Finished without help, and the official site opens |
| J2 | One document is wrong | The reason is clear enough to fix it without asking anyone |
| J3 | Leaves halfway, returns the next day | Everything already done is still there |
| J4 | Leaves on the website, finishes on WhatsApp | Both places show the same status |
| J5 | Disagrees with a result | The reason and the contact email are easy to find, and the email arrives |
| J6 | Deletes their account | They're told what will be removed, and it is |

### Product edge cases

These are choices about how the product should behave. The expected results are proposals. **[Assumed]** Change any you disagree with before building.

| No. | What if | Expected |
|---|---|---|
| E1 | The traveller's route isn't supported | Says so before asking for any upload |
| E2 | The trip is very soon | Shows the official processing time and its link, and never says they'll make it |
| E3 | The passport is valid today but not for as long as the official rule asks | "Needs fixing", quoting the rule |
| E4 | The name is written differently, such as an initial, a different order or a missing surname | "Not sure", showing both names |
| E5 | The name changed after marriage | "Not sure", and the reason says what to check on the official checklist |
| E6 | A family wants to apply together | One application per traveller in version one, said clearly |
| E7 | The traveller is a child | Says children's applications aren't supported yet, unless you add their checklist |
| E8 | Someone else is paying for the trip | Follows the official checklist if it covers sponsors, otherwise "not sure" |
| E9 | A required document doesn't apply to them, such as an employer letter for a self-employed person | They can say so. The item becomes "not sure", never "good" |
| E10 | They change destination or purpose after uploading | Warns them, then checks everything again against the new list |
| E11 | The official checklist changes during an application | Rechecks the documents and tells them what changed |
| E12 | A "good" document is deleted, or expires before the trip | The booking link disappears until it's fixed |
| E13 | They ask "will I get my visa?" | Explains that only the embassy decides |
| E14 | They refuse WhatsApp messages | The website works fully, and no reminder is sent |
| E15 | Their appointment is sooner than our 48-hour reply | The app points them to the official checklist and their visa centre |

### Go or no-go before sharing the link

Share it only when all of these are true:

- No document with a deliberate mistake was marked "good".
- Nobody can open another person's files.
- J1, J2 and J6 pass on a phone, on the live link.
- The app never promised a visa.
- No critical or high bug is open. Smaller ones are written down.

J3 to J5 must pass before you share the feature they cover.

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
