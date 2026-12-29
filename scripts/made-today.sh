#!/usr/bin/env bash
# Succeeds if a run started by $1 (schedule, workflow_dispatch) already made a video today (UTC).
set -euo pipefail
repo="${GITHUB_REPOSITORY:-n3owise/video-maker}"
for id in $(gh api "repos/$repo/actions/workflows/make-video.yml/runs?event=$1&created=%3E%3D$(date -u +%F)&per_page=20" --jq '.workflow_runs[].id'); do
  n=$(gh api "repos/$repo/actions/runs/$id/artifacts" --jq '[.artifacts[] | select(.name == "post")] | length')
  if [ "$n" -gt 0 ]; then exit 0; fi
done
exit 1
