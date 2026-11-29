#!/bin/bash
# 2D attack sheets, 6 characters per codex run (owner "ให้codexทำให้"); run from this folder
set -u
groups=("fox otter hedgehog raccoon deer boar" "owl gecko crow snowleopard crab eagle" "mantis panda shark bear rhino whitetiger" "fennec phoenix monkey elephant kitsune turtle")
n=2
for g in "${groups[@]}"; do
  args=(); for k in $g; do args+=(-i "ref_$k.png"); done
  list=$(echo $g | sed 's/ /, /g')
  codex exec --approve-for-me -C . "${args[@]}" -o "last_run$n.txt" "Read BRIEF.md in the current folder and do exactly that job, but ONLY for these characters: $list. Keep all other files as they are. Work only inside the current folder, do not use git." < /dev/null > "log_run$n.txt" 2>&1
  echo "run $n ($list) exit $?"; ls *_attack.png | wc -l
  n=$((n+1))
done
