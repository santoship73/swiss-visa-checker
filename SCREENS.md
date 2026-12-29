# Visa Document Checker: Screens

Goes with PRD.md and TDD.md. Draft 1, 25 December 2026. Follows the journey in PRD.md section 4. WhatsApp is left for Part 4, so it isn't on any screen here.

## 1. Look and feel

- **Like Airbnb:** friendly and rounded, lots of white space, one main button per screen.
- **Calm** in its words: short, kind sentences. It never blames the traveller.
- **Clear** in its layout: always shows what's done, what's left and what to do next.
- **Careful** in its proof: every result has a reason, and the official rule is one tap away.

| Use | Colour |
|---|---|
| Page background | Very pale blue, `#F3F7FC` |
| Cards | White, `#FFFFFF` |
| Main buttons and links | Soft blue, dark enough to read, `#2459A6` |
| Text | Dark blue-grey, `#1B2733` |
| Good | Green, `#1C6B3C`, with ✓ |
| Not sure | Amber, `#7A5200`, with ? |
| Needs fixing | Red, `#A3271C`, with ! |

- Results always use a symbol and words as well as a colour.
- No Swiss flag, cross, or red and white theme, so nobody mistakes this for an official site.
- Text is at least 16 px, and buttons are at least 46 px tall.
- On a tablet or laptop, the same screens sit in one centred column.

## 2. The screens in order

| No. | Screen | Its one job | Built in |
|---|---|---|---|
| 1 | Welcome | Sign in | Part 2 |
| 2 | Your trip | Find the right checklist | Part 1, restyled |
| 3 | Not supported yet | Say so before any upload | Part 1, restyled |
| 4 | Your checklist | Show what's done and what's next | Part 1, restyled |
| 5 | Before you upload | Explain what happens to documents | Part 1, restyled |
| 6 | Add a document | Upload one document | Part 1, restyled |
| 7 | Check the details | Confirm what we read | Part 1, restyled |
| 8 | Result | Say what to do next | Part 1, restyled |
| 9 | Check this yourself | Tick what software can't confirm | Part 1, restyled |
| 10 | Ready to book | Open the official booking site | Part 3 |
| 11 | Your account | Sign out, or delete everything | Part 2 |
| 12 | Add to home screen | Show how to install the app | Part 3 |

## 3. On every screen

**On the main path:** "Step X of 5" (Your trip, Your checklist, Upload, Results, What to fix), and one main button at most.

**Top:** the app's name. When signed in, "Your account" is on the right. Screens 5 to 12 have a "Back" link.

**Bottom:** "This isn't an official visa service. Only the embassy decides who gets a visa."

**Contact lines** (from Part 3, on screens 3, 4, 8 and 11):

> Questions? Email us at the support email shown in the app. We reply within 48 hours. Please don't attach passports, bank statements or other documents.
>
> Appointment sooner than that? Check the official Swiss visa checklist or ask your visa centre.

"official Swiss visa checklist" links to the official page.

**Until testing ends:** a thin bar says "Test version. Use made-up documents only."

**If the connection drops anywhere:** "You're offline. What you've done is saved. We'll carry on when you're back."

**If the session ends:** "Please sign in again. Your earlier work is still here." Button: **Continue with Google**

---

## Screen 1: Welcome

**Its one job:** let people try it before signing in.

**Top to bottom**
1. "Swiss tourist visa, for Indians living in India", then the heading: "Find out what needs fixing before you book your visa appointment"
2. "Tell us about your trip, upload your documents, and we'll check them against the official checklist."
3. Main button, then "See my checklist without signing in"
4. A small example from the sample, worked out by the same checker
5. Been here before? "Continue with Google"
6. How it works: Your trip, Your checklist, Upload, Results, What to fix, with a line about each
7. Common questions. They never promise a visa

**Button:** Try a sample

| When | What shows |
|---|---|
| Loading | The Google button says "Opening Google…" |
| Empty | Doesn't apply |
| Something fails | "Google sign-in didn't finish. Nothing was saved. Please try again." The button returns |

**Before signing in,** the trip and checklist work, and the trip stays in that browser tab. Opening a document shows its rules, "Sign in to upload" and **Continue with Google**, which comes back to the same document. The trip is then saved to the account, unless the account already has one: "Your account already had a trip, so we kept that one."

## Screen 2: Your trip

**Its one job:** find the right checklist.

**Top to bottom**
1. Heading: "Tell us about your trip"
2. "Each application is for one traveller."
3. Your nationality
4. Country you live in
5. Where are you going?
6. Purpose of trip
7. Is the traveller 18 or over? Yes or No
8. Work status
9. Departure date and return date
10. The official processing time, with its link. It never says they'll make it in time
11. Main button

Questions 7 to 9 appear only when the route is supported.

**When changing a trip later:** the heading is "Change your trip". Above the button: "Saving checks all your documents again." If the new list drops any documents, it also says how many will be deleted.

**Buttons:** Show my checklist. When changing: Save and check again, and Cancel

| When | What shows |
|---|---|
| Loading | The button says "Saving…" |
| Empty | Each question says "Choose" |
| Something fails | The problem in plain words above the button, such as "The return date is before the departure date." Answers stay filled in |

## Screen 3: Not supported yet

**Its one job:** say so before any upload.

**Top to bottom**
1. Heading: "We don't cover this trip yet"
2. "For now, we only check documents for Indian citizens living in India who are visiting Switzerland as tourists."
3. "Please use the official website for your route."
4. Main button

**For a child:** the heading is "We don't cover children's applications yet", with a link to the official checklist, which has a section for children.

**Button:** Change my answers

| When | What shows |
|---|---|
| Loading | Doesn't apply. It shows at once |
| Empty | Doesn't apply |
| Something fails | Doesn't apply. It needs no connection |

## Screen 4: Your checklist

**Its one job:** show what's done and what's next. This is the home screen after signing in.

**Top to bottom**
1. Heading: "Your checklist"
2. "Switzerland, tourism, 10 May 2027 to 20 May 2027", with "Change trip"
3. Progress bar: "3 of 8 documents are good"
4. **Next step** card with one suggestion, such as "Next: fix your bank statement". It picks "needs fixing" first, then "not sure", then "to upload"
5. The documents, one row each: name, and its status (To upload, Checking…, Check the details, ✓ Good, ? Not sure, ! Needs fixing). Tapping a row opens it
6. A row for "Check this yourself": "4 of 11 ticked"
7. "Based on the official Swiss visa checklist. We checked it on 25 Dec 2026.", with the link
8. Contact lines

When every document is good, the Next step card becomes "Your documents are ready", which opens screen 10.

If the official checklist has changed: "The official checklist has changed, so we checked your documents again", and what changed.

**Buttons:** the Next step card's button says what it does: Upload passport, Fix bank statement, or See how to book

| When | What shows |
|---|---|
| Loading | "Opening your checklist…", with pale shapes where the rows will be |
| Empty | "0 of 8 documents are good". The Next step card says "Let's start with your passport. We compare the names on your other documents with it." |
| Something fails | "We couldn't open your checklist. Your documents are safe. Please try again." Button: Try again |

## Screen 5: Before you upload

**Its one job:** explain what happens to documents. It shows once, before the first upload, and no upload works until it's accepted.

**Top to bottom**
1. Heading: "Before you upload"
2. **"We're not an official visa service."** "A good result doesn't mean your visa will be approved. Only the embassy decides that."
3. "What we keep: your files, and the details we read from them."
4. "Why: to check them against the official checklist."
5. "How long: 30 days, then they're deleted automatically. You can delete them sooner." (Added in Part 2, when it becomes true)
6. "We can't tell whether a document is genuine."
7. During testing: "Use made-up documents only, never your real passport or bank statement."
8. Main button

**Buttons:** I understand, and Not now, which goes back to the checklist

| When | What shows |
|---|---|
| Loading | Doesn't apply |
| Empty | Doesn't apply |
| Something fails | "We couldn't save that. Please try again." |

## Screen 6: Add a document

**Its one job:** upload one document.

**Top to bottom**
1. Heading: the document's name, such as "Bank statements"
2. "What the checklist asks for", with the official rules in full
3. One tip if it helps, such as "Upload every page, with the page numbers showing."
4. "PDF, photo, Word (.docx) or text. Up to 5 MB each and 10 MB in total."
5. Main button. On a phone, it offers the camera, photos and files
6. "Doesn't apply to me", for everything except the passport

**After "Doesn't apply to me":** "? Not sure. The official checklist asks for this, so check with your visa centre." The link becomes "It does apply to me".

**If the checklist doesn't say what's needed** (proof of funds for students and "something else"): "? Not sure. The checklist doesn't say what you should bring. Ask your visa centre." No upload button.

**Button:** Choose a file

| When | What shows |
|---|---|
| Loading | "Uploading… keep this page open." Then "Reading your document. This usually takes under 20 seconds. You can leave this page." |
| Empty | The screen as described above |
| Something fails | The exact reason and what to do. Examples: "This file is larger than 5 MB, which is the limit for one file." "The connection dropped, and nothing was saved. Please try again." The button returns |

## Screen 7: Check the details

**Its one job:** confirm what we read.

**Top to bottom**
1. Heading: "Is this what your document says?"
2. The file's name
3. If a date can be read two ways, this comes first: "The start date can be read two ways. Which is right?" with both dates written out, such as "3 Apr 2027" and "4 Mar 2027"
4. The details, each in a box that can be changed: name, dates, and balance or cover
5. "Correct anything we misread. A corrected detail can make a result “not sure”, because we can't confirm it."
6. Main button

**Buttons:** These details are right, and Use a different file

| When | What shows |
|---|---|
| Loading | The button says "Checking…" |
| Empty | A detail we couldn't find is a blank box with "We couldn't find this." |
| Something fails | "We couldn't save that. Please try again." Their corrections stay in the boxes |

## Screen 8: Result

**Its one job:** say what to do next.

**Top to bottom**
1. The result, large, with its symbol:
   - ✓ Good: "This one's ready. Everything we could read meets the checklist."
   - ! Needs fixing: "Let's fix this one."
   - ? Not sure: "We couldn't confirm this one."
2. When good: "What we checked", with the dates and amounts we compared, and "Check these yourself". Every good result has both
   Otherwise: the reason in one line, then what to do. Example: "Page 2 of 3 is missing. Upload the complete document, with every page." If there are several, each has its own box, with the most serious first
3. "What the checklist asks for", with the official rules and link
4. "Details we read", closed until tapped. A corrected detail shows both values
5. "Deletes automatically on 24 Jan 2027" (from Part 2)
6. Main button
7. Smaller links: Correct a detail, Delete this document (from Part 2)
8. Contact lines

**Buttons:** when good: Next document. Otherwise: Upload a new version. After deleting is tapped: "Delete this document? The file, the text we read from it and its result will all be removed. This can't be undone." with Yes, delete it and Keep it

| When | What shows |
|---|---|
| Loading | "Checking against the official checklist…" |
| Empty | Doesn't apply. Without a document, screen 6 shows |
| Something fails | "Reading this took too long, so we stopped. Try again, or upload a smaller or clearer copy." It never stays on "Checking…" |

## Screen 9: Check this yourself

**Its one job:** tick what software can't confirm.

**Top to bottom**
1. Heading: "Check this yourself"
2. "The official checklist also asks for these, but software can't confirm them."
3. Ticks in groups: Passport, Photo, Visa application form, Introduction letter, Travel insurance, Travel, Financial documents, Putting it together
4. The link to the official checklist
5. Main button

Ticks save straight away. They don't change any document's result.

**Button:** Back to my checklist

| When | What shows |
|---|---|
| Loading | The tick shows at once and saves in the background |
| Empty | Every box unticked, with "0 of 11 ticked" |
| Something fails | The tick goes back, with "We couldn't save that. Please try again." |

## Screen 10: Ready to book

**Its one job:** open the official booking site. It opens only when every required document is "good", even if someone types its address.

**Top to bottom**
1. Heading: "Your documents are ready"
2. "Everything we could read meets the official checklist. Only the embassy decides who gets a visa."
3. If any ticks are left: "You still have 3 things to check yourself.", with a link to screen 9
4. The official processing time, with its link
5. "You'll pick your own slot on the official site. We can't book it for you."
6. Main button

**Button:** Open the official booking site

| When | What shows |
|---|---|
| Loading | "Checking your documents are still ready…" |
| Empty | If a document isn't good any more: "One document needs another look before you book." Button: Back to my checklist. No booking link shows |
| Something fails | "We couldn't check your documents just now. Please try again." No booking link shows |

## Screen 11: Your account

**Its one job:** sign out, or delete everything.

**Top to bottom**
1. Heading: "Your account"
2. Name and email from Google
3. "Your documents are deleted automatically 30 days after you upload them."
4. "Add to home screen" (from Part 3)
5. Sign out
6. Contact lines
7. "Delete my documents" and "Delete my account", kept apart at the bottom

**Buttons:** Sign out. Delete my documents asks: "Delete all your documents? The files, the text we read from them and their results will all be removed. This can't be undone." Delete my account asks: "Delete your account? Your trip, documents, details and results will all be removed. This can't be undone." Each offers Yes, delete and Keep

| When | What shows |
|---|---|
| Loading | "Deleting…" or "Signing out…" |
| Empty | With no documents: "You have no documents stored." and no "Delete my documents" |
| Something fails | "We couldn't delete everything. Please try again." It never says "deleted" unless it's true |

After deleting the account: the Welcome screen, with "Your account and documents have been deleted."

## Screen 12: Add to home screen

**Its one job:** show how to install the app.

**Top to bottom**
1. Heading: "Add this app to your home screen"
2. "It opens like any other app, and there's nothing to download from a store."
3. The steps for their phone first:
   - Android (Chrome): tap the three dots, tap "Add to Home screen", then confirm
   - iPhone (Safari): tap Share, tap "Add to Home Screen", then tap Add
4. A link to the other phone's steps
5. Main button

The exact steps are checked on real phones in Part 3.

**Button:** Done

| When | What shows |
|---|---|
| Loading | Doesn't apply |
| Empty | If it's already installed: "You're already using the app from your home screen." |
| Something fails | Doesn't apply. The steps are only text |

## Screen 13: Try a sample

**Its one job:** show how papers can disagree, using made-up ones. No sign-in, and nothing is uploaded or saved. Opened from "Try a sample" on Welcome.

**Top to bottom**
1. Heading: "Do these papers agree?"
2. One calendar with four bars: flight, hotel, insurance, leave letter. Problem days are red with "!"
3. The result, in words: "Needs fixing: 13 and 14 May"
4. After tapping a red day or the button: both dates, what to do, the official rule with its source, and a date to try the fix
5. All 5 papers with their results. Each good one opens to show why

**Button:** See how to fix it

**Look:** white, navy and one red. The bars are full length from the first moment and settle within a second, with one glow on the red days. Nothing moves for people who turn motion off.

| When | What shows |
|---|---|
| Fixed | The red goes by itself: "These papers agree with each other. This doesn't mean a visa will be approved." "What to do" becomes "Fixed ✓. Your papers now agree." |
| Date missing | "Not sure. We can't read when the insurance ends." |

## Screen 14: Your trip timeline

**Its one job:** show whether your papers agree with your trip and each other. Opened from "Your trip timeline" on the checklist.

**Top to bottom**
1. The trip dates
2. The same calendar as the sample, with your confirmed flight, hotel, insurance and leave letter. Papers not added yet say "To upload". A paper shows as soon as it's read, and its problem days turn red straight away
3. The result in words, such as "2 things to fix"
4. The fix list, most serious first: both values, what to do, and the official rule if there is one

Red with "!" means "Needs fixing", or "Looks wrong" until you confirm the details. Nothing is "Good" before you confirm it. If a date can be read two ways, nothing is drawn until you choose.

**Insurance, flight, hotel and leave letter need no confirming tap when their dates are clear.** The timeline and the result say what we read, such as "We read: insurance ends 12 May", with a Change button. The passport and the other papers keep the confirming step. If the dates are blurry, missing, conflicting or can be read two ways, it says "Not sure", asks for the dates, and draws no covered days. A date you type yourself clears or adds red days, but stays "Not sure" until a policy proves it. A dashed box with "?" means "Not sure".

| When | What shows |
|---|---|
| Nothing uploaded | "Nothing to compare yet." |
| A paper is waiting for you | "Waiting for you to check the details" |
| All five papers good | "These papers agree with each other. This doesn't mean your visa will be approved." |
| Trip over 90 days | "This trip is too long to draw as a calendar. Check your trip dates." The fix list still shows |

**Look, now on every screen:** white, navy and one red. This replaces the soft blue in section 1.

---

## 4. Still open

1. **Some travellers can't reach screen 10.** For retired people, students and "something else", the checklist is unclear about some documents, so those stay "not sure" and the booking link never appears. Santoshi to decide before Part 3.
2. **WhatsApp** adds a number, permission and a code in Part 4. Those screens will be written then.
