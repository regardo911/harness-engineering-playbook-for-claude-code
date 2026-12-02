# Chapter 10: Get paid for it

`portfolio/` holds the author's 3 pages as printed: the portfolio page, `offer.md` and `memo.md`. Copy the shape, put your numbers in.

## Before you push your portfolio

In your portfolio repository:

```bash
grep -rn "/Users/\|/home/" --include='*.json' --include='*.md' .
grep -rniE "token|password|secret" --include='*.json' .
ls -a | grep -E '^(wt|runs|\.env)$'
```

Put `Read(//HIDDEN/**)` back in `perms.json`. `lab/book-runs/harness-06-1/` is the run the page's "One pull request" line names, after that scrub.

Done when a stranger finds both scores in under a minute.
