#!/bin/sh
# scripts/progress.sh A1 "working" "note"
perl -pi -e 'BEGIN{($k,$s,$n)=splice(@ARGV,0,3)} if(/^\| \Q$k\E \| ([^|]+) \|/){$_="| $k | $1 | $s | $n |\n"}' "$1" "$2" "$3" PROGRESS.md
