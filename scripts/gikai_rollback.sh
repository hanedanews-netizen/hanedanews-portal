#!/usr/bin/env bash
# Only reverse this job's gikai-only commit, retaining later unrelated changes.
set -euo pipefail
release=$1
[[ "$release" =~ ^[0-9a-f]{40}$ ]]
git fetch --depth=100 origin main
git merge-base --is-ancestor "$release" FETCH_HEAD
git diff --quiet "$release^" "$release" -- . ':(exclude)gikai/**'
git diff --quiet "$release" FETCH_HEAD -- gikai
git merge --ff-only FETCH_HEAD
git revert --no-edit "$release"
git push origin HEAD:main
