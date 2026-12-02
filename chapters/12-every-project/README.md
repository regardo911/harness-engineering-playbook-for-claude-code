# Chapter 12: The harness on every project

## The template

`template/` is the chapter's left column, blanks in brackets, plus `install.sh`. Run it from here, or from a template repository of your own:

```bash
git -C ~/code/my-project tag plain
bash template/install.sh ~/code/my-project
```

It prints `added` or `kept` for each of 22 files, then `still to fill in:` per bracket and `still to do:` for what's missing. Yours shows full paths where the book shortens them.

`bin/pick-up.sh` is in `template/bin/` and needs `gh` and Claude Code logged in: `TRUSTED=your-login bin/pick-up.sh`.

## Nudge

`second/` is Nudge as the chapter starts it: 25 lines of code, one handbook page, 2 tests and the ticket in `ticket-fee.md`. Make it a project, tag it, then install the template:

```bash
mkdir -p ~/code && cp -R second ~/code/nudge
cd ~/code/nudge && git init -q -b main && git add -A && git commit -qm nudge && git tag plain
cd - && bash template/install.sh ~/code/nudge
```

Fill in the brackets, commit, push `main`.

Done when a labelled issue on the second project ends in a reviewed pull request, or in a comment saying why it stopped.
