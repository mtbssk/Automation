const $ = (id) => document.getElementById(id);
chrome.storage.local.get({ enabled: true, delayMs: 1500, clickCount: 0, lastClickAt: 0 }, (s) => {
  $("enabled").checked = s.enabled;
  $("delay").value = s.delayMs / 1000;
  $("stats").textContent = `지금까지 자동 진행: ${s.clickCount}회` +
    (s.lastClickAt ? ` (마지막 ${new Date(s.lastClickAt).toLocaleString("ko-KR")})` : "");
});
$("enabled").addEventListener("change", (e) => chrome.storage.local.set({ enabled: e.target.checked }));
$("delay").addEventListener("change", (e) => {
  const sec = Math.min(30, Math.max(0, parseFloat(e.target.value) || 0));
  e.target.value = sec;
  chrome.storage.local.set({ delayMs: Math.round(sec * 1000) });
});
