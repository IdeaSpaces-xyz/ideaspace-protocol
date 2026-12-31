---
name: make-a-board
description: >
  Make or change a board: pages that people open in a browser, one or many,
  such as a site, a dashboard or a report to show someone. Use when the person
  asks for a board, an artifact or a page, and whenever something changes that
  an existing page says. The text is written first and is the truth; the pages
  are made from it. It all stays on this computer.
---

# Make a board

Pages about one subject, with their text, are a **board**. Call it that. People open the pages. Agents read the text beside them. Both say the same, and where they differ, **the text is right and the page is out of date.**

A website or app that already has its own way of working isn't a board: follow that instead.

## The folder

One board is one folder, with as many pages as it needs:

```
boards/<short-name>/
  README.md      the text of the first page
  index.html     the first page
  costs.md       the text of a second page
  costs.html     the second page, same name
  style.css      shared by all the pages
```

- **Where:** in `boards/` in the folder you're working in, unless the person names a place. Never in `_local/` or a temporary folder: those stay behind when the work is shared, `_local/` only where Git ignores it. Nor in any other folder whose name starts with `.` or `_`: pages there may not be shown, but the files can still be shared.
- **Look first,** in `boards/` and in `artifacts/`, the older name. If the subject is there, work in that folder and leave it where it is. Don't start a second one.

## Make one

**1. Write the text.** Read what the person pointed to, then write every `.md` before any `.html`.

- `README.md` answers "where does this stand?" alone, and links every page and its text: `[Costs](costs.html), [as text](costs.md)`. It also says, and no page does: "If a page and its text disagree, the text is right."
- Each `.md` holds everything its page will say: every number, date, name and caveat, also what a picture or chart shows.
- Say what isn't known, and where two sources disagree, in the reader's words: "no date is set yet", not "the notes don't give a date". Don't fill a gap with a guess.
- Leave out what is private or isn't for these readers, from the text too: whoever opens the pages can get the text. Tell the person what you left out. Don't write on a page that something was left out.
- A fact that two pages say is in both their texts. Use the same words, so a search finds both. Where the words have to differ, list in `README.md` which texts say it.
- Say what you worked out yourself, such as a total, and from what.

Every `.md` starts with a `name` and a one or two sentence `summary`. `README.md` also has:

```yaml
---
name: "Kitchen renovation"
summary: "Where the renovation stands: the floor is done, the electrician isn't booked."
kept_by: "Marta"
as_of: 2026-12-31
map:
  roots:
    - root_node_id: n_0123456789abcdef01234567   # root 0, this repository
    - root_node_id: n_89abcdef0123456789abcdef   # root 1, only if a source is in another one
  members:
    - root: 0
      position: notes/kitchen.md
      name: "Kitchen, the notes"
      summary: "What this was made from."
    - root: 1
      position: quotes/electrician.md
      name: "The electrician's quote"
      summary: "The price, and until when it holds."
---
```

- `kept_by` is the one who keeps it true: the person who asked, unless they name someone. `as_of` is the date of the newest thing in it, not the day you made the page. Say both in the text as well. Give a single fact its own date only where it is older and a reader could be misled.
- `map` is where an agent goes next: what this was made from, and each page's text. `root_node_id` is in the header of the repository's `_agent/agreement.md`, and `position` is the path from the repository's top. If there is no such id, leave `map` out and link the sources in the text. Never make an id up.

**2. Make each page from its text.** Design it for the person who will read it. It may leave things out or show them as a picture. It may not say anything its text doesn't. Write the page yourself: a script would only copy the text. If the person wants one, it reads the `.md`, never a third file: a correction in the text would be lost at the next build.

- It speaks to its reader: nothing about notes, checks or how it was made, unless that is the page's subject.
- Write the words and numbers into the HTML. A script may open, sort or draw, but the page must say the same without it.
- Everything a page loads is in this folder, by relative path: no fonts, scripts or pictures from the web, no `fetch`, no cookies or browser storage.
- Every page links to all the others by full file name (`costs.html`, `index.html`) and marks the one you're on. A page links to nothing else on this computer: the sources are linked from the text.
- A link to a part of a page (`costs.html#paid`) needs that `id` there. Keep the `id` when its heading changes.
- Show the "as of" date and who keeps it on the first page.
- It works on a phone and a computer, light and dark, and with a keyboard.
- Keep every file under 200,000 bytes, since one larger file stops the whole sync to IdeaSpaces. Make pictures smaller, or split the page.

**3. Check,** as below.

## Change one

1. **Find it everywhere.** Search the whole folder, `.md` and `.html`, for the old fact in each form it takes: `14 January`, `2027-01-14`, "in two weeks". See whether `README.md` lists where it's repeated.
2. **Change the text first,** then what follows from it: totals, what's left, what comes next, summaries. Set `as_of`.
3. **Bring the pages in line,** each from its own text. Change what the text changed and leave the design alone.
4. **Check,** as below.

- **The person changed the text themselves?** Read what changed, then go on from step 2.
- **A page says something its text doesn't?** The text is right. If the page looks newer, ask before you drop what it says.
- **The person wants it to look different?** Change the page only.
- **A script makes the text from another file?** A `source/` folder, the page's first lines or `_agent/agreement.md` may say so. Change that file and build again, or your change is lost. Tell the person, and offer to make the text the source from now on.
- **Pages with no text?** Write the text from them first.
- **What it was made from now says something else?** Leave that file alone, tell the person, and offer to change it.

## Check before you answer

- Every `.html` has its `.md`. `README.md` links them all and says that the text is right.
- Every link, also to a part of a page, and every loaded file is there.
- Go through each page's numbers, dates and names: each is in its text, and says the same.
- After a change, search for the old fact again. What's left should be history on purpose.
- Open every page if you can: narrow and wide, light and dark, and without its script if it has one. Press what can be pressed. If you can't, say that you haven't seen it.

## Tell the person

A link to `index.html`, what to check before anyone else sees it, and anything private that's in it. Say that it's only on this computer. If the folder it's in is already synced or shared (a Git remote is a sign), say that too: the pages go along with the next sync, to everyone who can read that folder.

**Don't send, share, publish or commit it** unless the person asks. When they ask you to save it, save each text together with its page: that is how a reader later sees which page is older than its text.
