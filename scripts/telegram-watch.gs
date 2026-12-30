// Google Apps Script (script.google.com, free): looks for Telegram messages every minute and wakes GitHub,
// and starts the video of the day at about 6 pm in India.
// GitHub's own timer is too unreliable for this. Project settings > Script properties: BOT_TOKEN, GITHUB_TOKEN.
// GITHUB_TOKEN: a fine-grained token for this one repository with only "Actions: read and write".
// Run setup() once.
function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("check").timeBased().everyMinutes(1).create();
  check();
}
function check() {
  try { daily(); } finally { messages(); }
}
// Tries at 5:35, 6:35 and 7:35 pm in India. GitHub stops the later ones if today's video is already made.
function daily() {
  const p = PropertiesService.getScriptProperties(), now = new Date();
  const minutes = Number(Utilities.formatDate(now, "Asia/Kolkata", "H")) * 60 + Number(Utilities.formatDate(now, "Asia/Kolkata", "m"));
  const slot = Math.floor((minutes - (17 * 60 + 35)) / 60);
  if (slot < 0 || slot > 2) return;
  const key = Utilities.formatDate(now, "Asia/Kolkata", "yyyy-MM-dd") + " try " + (slot + 1);
  if (p.getProperty("LAST_DAILY") === key) return;
  github("make-video.yml", { ref: "main", inputs: { daily: "true" } });
  p.setProperty("LAST_DAILY", key);
}
function github(workflow, body) {
  const g = UrlFetchApp.fetch("https://api.github.com/repos/n3owise/video-maker/actions/workflows/" + workflow + "/dispatches", {
    method: "post", contentType: "application/json", payload: JSON.stringify(body), muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN"), Accept: "application/vnd.github+json" },
  });
  if (g.getResponseCode() >= 300) throw new Error("GitHub answered " + g.getResponseCode());
}
function messages() {
  const p = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  if (cache.get("woken")) return; // GitHub is already on its way
  const r = UrlFetchApp.fetch("https://api.telegram.org/bot" + p.getProperty("BOT_TOKEN") + "/getUpdates?limit=1&timeout=0", { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error("Telegram answered " + r.getResponseCode());
  if (!JSON.parse(r.getContentText()).result.length) return;
  github("telegram.yml", { ref: "main" });
  cache.put("woken", "1", 50);
}
