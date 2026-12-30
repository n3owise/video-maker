#!/usr/bin/env bash
# Succeeds if a "Daily video" run already made a video today (UTC). Videos you asked for do not count.
set -euo pipefail
repo="${GITHUB_REPOSITORY:-n3owise/video-maker}"
for id in $(gh api "repos/$repo/actions/workflows/make-video.yml/runs?created=%3E%3D$(date -u +%F)&per_page=100" --jq '.workflow_runs[] | select(.display_title == "Daily video") | .id'); do
  n=$(gh api "repos/$repo/actions/runs/$id/artifacts" --jq '[.artifacts[] | select(.name == "post")] | length')
  if [ "$n" -gt 0 ]; then exit 0; fi
done
exit 1
