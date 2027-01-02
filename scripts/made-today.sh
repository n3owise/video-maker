#!/usr/bin/env bash
# Succeeds if a "Daily video" that could be posted was already made in the last 16 hours.
# Videos you asked for, and ones that wait for your OK, do not count. Not "today": a late start can land after midnight.
set -euo pipefail
repo="${GITHUB_REPOSITORY:-n3owise/video-maker}"
for id in $(gh api "repos/$repo/actions/workflows/make-video.yml/runs?per_page=100" --jq '.workflow_runs[] | select(.display_title == "Daily video" and (.created_at | fromdate) > now - 57600) | .id'); do
  n=$(gh api "repos/$repo/actions/runs/$id/artifacts" --jq '[.artifacts[] | select(.name == "auto")] | length')
  if [ "$n" -gt 0 ]; then exit 0; fi
done
exit 1
