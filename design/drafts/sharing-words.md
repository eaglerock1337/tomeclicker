# Words for sharing (0.100.0)

Options for the operator to pick from or rewrite. All three are settled (2026-12-30). The fresh start notice isn't in the
game yet.
Recommendations are marked.

## 1. Fresh start notice ([0028](../decisions/0028-fresh-start.md))

**Trigger:** the first load that finds a 2.x save and no 3.0 one, or an import of a 2.x save (0028).

The thank-you line shows **only when the old save earns a credit** (it has won an adventure run). It names the KP
but not what they are (operator, 2026-12-30).

### Option A, plain (chosen by the operator, 2026-12-30)

> **a fresh start**
>
> the game plays very differently now, so everyone starts over with this version. you can export your old save first, as a
> keepsake. it can't be continued.
>
> _thank-you line_ (operator, 2026-12-30): thank you for playing early. when the time comes, you will get a bonus <amount> KP. what is
> KP? you'll have to play to find out!

Buttons: `export old save`, `start over`

### Option B, warm (draft)

> **thank you for playing early**
>
> so much has changed since you started that everyone is beginning again with 0.100.0. if you want to remember how far
> you got, export your old save before you go. it can't be loaded back in to play.
>
> _thank-you line:_ the time you put in still counts. you'll see how, further on.

Buttons: `keep a copy`, `begin again`

### Option C, in the adventurer's voice (draft)

Character voice, so it keeps normal capitals (0016 rule 6). The buttons stay lowercase.

> I wake up, and once again I don't remember a thing. This world has changed too much for my old life to fit in it.
>
> _thank-you line:_ Somehow I feel that not all of that practice was wasted.
>
> _under it, in UI text:_ everyone starts over with 0.100.0. export your old save first if you'd like a keepsake. it
> can't be continued.

Buttons: `export old save`, `wake up`

## 2. End of content notice

**Trigger:** zone 2's marathon is won. It stands where zone 3 would be.

**The operator's words** (2026-12-30), in the game's voice, in place of the options below and of his earlier line in the
character's voice. The part in brackets is the link to form 2. The KP page says "tier 2":

> you're ready for zone 3, but the developer isn't. maybe you should [bug him and let him know].
>
> the form auto-populates with the most important details, but any and all feedback is appreciated.

### Option A, plain (draft, recommended)

> **more is coming soon**
>
> you've reached the end of what's built so far. you can keep playing in the zones you've
> opened.

### Option B, in the adventurer's voice (draft)

> **more is coming soon**
>
> The line goes on from here, but the next train isn't in yet. I'll keep in shape while I wait.

### Option C, short (draft)

> **end of the line, for now**
>
> more is coming soon.

## 3. Feedback forms

Two Google Forms, about two minutes each. Leave "collect email addresses" and "limit to 1 response" off (the second
makes people sign in).

The game fills in the first two questions in both forms. Suggested formats: `0.100.0` and `level 12, NJ transit`.

**Made on 2026-12-30** by the operator, from this draft. The addresses and field ids are in `src/lib/utils/feedback.ts`. Don't delete
and re-add an "(auto-populated)" question, or its id changes. The edit links are private to him: this repo is public.

Built with them (operator, 2026-12-30):

- **About page**, form 1: "tell me what you think".
- **Adventure page**, form 2, where zone 3 would be, from zone 2's boss until its marathon exists: "you're ready for zone 3, but the
  developer isn't. maybe you should [bug him and let him know]."
- **KP page**, form 2, the same words with "tier 2", once "a wider world" is owned, which opens tier 2
  ([0012 §33](../decisions/0012-retreat-and-knowledge.md)). The page says nothing of tier 2 before that.
- **Under every link**: "the form auto-populates with the most important details, but any and all feedback is appreciated."

**Filled in by the game** (operator, 2026-12-30), in the questions marked "(auto-populated)": version, progress, play time, and browser and
screen. Form 2 also gets what the player ran out of ("zone 3", "KP tier 2"), so later limits need only a new value.

**The live forms win over the tables below** (operator, 2026-12-30). He retitled them "Tomeclicker Feedback" and "Tomeclicker Lazy
Developer Nudge Form", reworded some questions, asked what players liked, and made the device question checkboxes with some joke devices.
Play time and "what did you run out of" became short answers that the game fills in.

### Form 1: general feedback (draft), linked from the about page

Title: tomeclicker feedback

Description: Thanks for trying the game. Everything is optional, and it takes about two minutes.

| #   | Question                                                                          | Type            | Choices                                                                  | Required |
| --- | --------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------ | -------- |
| 1   | Game version (filled in for you)                                                  | Short answer    |                                                                          | No       |
| 2   | Your progress: level and zone (filled in for you)                                 | Short answer    |                                                                          | No       |
| 3   | What do you play on?                                                              | Multiple choice | Phone; Tablet; Desktop or laptop; More than one                          | No       |
| 4   | How much play time did it take to get here? The statistics page shows your total. | Multiple choice | Under 1 hour; 1 to 5 hours; 5 to 10 hours; 10 to 30 hours; Over 30 hours | No       |
| 5   | Did you get stuck or bored anywhere? Tell me where.                               | Paragraph       |                                                                          | No       |
| 6   | Was anything broken or confusing?                                                 | Paragraph       |                                                                          | No       |
| 7   | What would you most like to see next, or anything else you want to say?           | Paragraph       |                                                                          | No       |

### Form 2: you reached the end (draft), linked from the end of content notice and the KP page

Title: you reached the end of tomeclicker, for now

Description: You've run out of new things to do, at least in one place. Everything here is optional, and it takes about
two minutes.

| #   | Question                                                                          | Type            | Choices                                                                                                            | Required |
| --- | --------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | Game version (filled in for you)                                                  | Short answer    |                                                                                                                    | No       |
| 2   | Your progress: level and zone (filled in for you)                                 | Short answer    |                                                                                                                    | No       |
| 3   | What did you run out of?                                                          | Checkboxes      | New places to adventure; Upgrades to buy; Not sure                                                                 | No       |
| 4   | How much play time did it take to get here? The statistics page shows your total. | Multiple choice | Under 10 hours; 10 to 20 hours; 20 to 40 hours; 40 to 60 hours; Over 60 hours                                      | No       |
| 5   | What do you play on?                                                              | Multiple choice | Phone; Tablet; Desktop or laptop; More than one                                                                    | No       |
| 6   | Where did you get stuck or bored on the way?                                      | Paragraph       |                                                                                                                    | No       |
| 7   | What do you want next?                                                            | Checkboxes      | More zones; More story; More gear; More upgrades; Harder challenges for zones I've finished; Other (with text box) | No       |

## Open points

- **The export.** The reset is forced and an imported old save takes the same path (0028), so these words say the old
  save can't be continued. It can still be exported after `start over` (0028).
- **Players with no credit** (no adventure run won) see no thank-you line. 0028's table gives them nothing.
- **Level and zone after a retreat.** The level starts over, so "level and zone" can understate how far a player got.
  Adding the retreat count to the progress field would fix it, but shows the word to players who haven't retreated
  (the form is linked from the about page).
- **Two ways into form 2.** The KP page links it once all of tier 1 is owned, and that player may not have finished
  zone 2. Question 3 separates the two.
