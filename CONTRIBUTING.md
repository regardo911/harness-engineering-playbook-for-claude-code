# Contributing

## Three folders hold only the book's files

`setup.sh` and `install.sh` copy `gearshed/`, `harness/` and `template/` whole into readers' projects, so add nothing there. A printed file changes only when it fails as printed, with a comment line on top and an entry in `BOOK-FIXES.md`.

## Tests

```bash
node --test tests/*.test.mjs
```

They work in temp folders with the stand-ins in `tests/fake-bin/`, so no model is called.
