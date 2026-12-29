// Google Apps Script (script.google.com, free): looks for Telegram messages every minute and wakes GitHub.
// GitHub's own timer is too unreliable for this. Project settings > Script properties: BOT_TOKEN, GITHUB_TOKEN.
// GITHUB_TOKEN: a fine-grained token for this one repository with only "Actions: read and write".
// Run setup() once.
function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("check").timeBased().everyMinutes(1).create();
  check();
}
function check() {
  const p = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  if (cache.get("woken")) return; // GitHub is already on its way
  const r = UrlFetchApp.fetch("https://api.telegram.org/bot" + p.getProperty("BOT_TOKEN") + "/getUpdates?limit=1&timeout=0", { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error("Telegram answered " + r.getResponseCode());
  if (!JSON.parse(r.getContentText()).result.length) return;
  const g = UrlFetchApp.fetch("https://api.github.com/repos/n3owise/video-maker/actions/workflows/telegram.yml/dispatches", {
    method: "post", contentType: "application/json", payload: JSON.stringify({ ref: "main" }), muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + p.getProperty("GITHUB_TOKEN"), Accept: "application/vnd.github+json" },
  });
  if (g.getResponseCode() >= 300) throw new Error("GitHub answered " + g.getResponseCode());
  cache.put("woken", "1", 50);
}
