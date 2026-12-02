Subject: How often Claude Code is right on our tickets

I ran 10 of our closed tickets on Claude Code, as we use it today,
with tests it couldn't see. [N] of 10 came back ready to merge. All
10 passed our own CI.

The misses had one thing in common: [for example, 7 of 9 broke a rule
that's on our wiki and not in the code].

I'd like two weeks to build the part that catches those: our rules
where the agent reads them, checks in CI, and a second agent that
reviews. On a sample project the same setup went from 8 of 30 runs
ready to 25 of 30, same model.

At the end you get both scores on one page and a command that runs
them again after every model update. If the second number isn't
better, we delete the folder and I'll say so.
