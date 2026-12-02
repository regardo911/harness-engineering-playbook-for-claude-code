# Chapter 2: Map the harness you run today

`map.sh` prints `missing` for each part your project lacks, and writes nothing. From this repo, put it in your project's parent folder:

```bash
cp lab/map.sh ~/code/
cd ~/code/your-project
bash ../map.sh > ../harness-map.md
cat ../harness-map.md
```

## Done when

Every row has a file name, a setting, a count or `missing`, and your added `Seen working` column has a yes or a no on each.

On plain Gearshed (`cp lab/map.sh ~/harness-lab/`, then `cd ~/harness-lab/gearshed && bash ../map.sh`), 13 of the 15 rows say `missing`.
