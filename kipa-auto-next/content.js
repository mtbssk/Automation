// KIPA 온라인교육: 콘텐츠 학습 완료 팝업의 [확인] 버튼을 자동으로 누릅니다.
// 강의 영상 재생·진도에는 손대지 않고, 사이트가 "학습 완료" 창을 띄웠을 때만 동작합니다.
(() => {
  "use strict";

  const DEFAULTS = { enabled: true, delayMs: 1500 };
  // 완료 팝업을 알아보는 문구 (모두 포함되어야 함, 공백은 무시하고 비교)
  const REQUIRED_TEXTS = ["학습이완료되었습니다", "다음콘텐츠"];
  const CONFIRM_LABELS = ["확인", "예", "다음"];
  const CLICKABLE = 'button, a, [role="button"], input[type="button"], input[type="submit"]';
  const COOLDOWN_MS = 5000;

  let settings = { ...DEFAULTS };
  let pendingTimer = null;
  let lastClickAt = 0;

  const norm = (s) => (s || "").replace(/\s+/g, "");
  const log = (...a) => console.log("[KIPA 자동진행]", ...a);

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const st = getComputedStyle(el);
    return st.visibility !== "hidden" && st.display !== "none" && parseFloat(st.opacity) !== 0;
  }

  function labelOf(el) {
    return norm(el.value || el.innerText || el.textContent);
  }

  // 완료 문구가 담긴 가장 안쪽 요소를 찾고, 위로 올라가며 [확인] 버튼을 찾는다.
  function findConfirmButton() {
    const body = document.body;
    if (!body) return null;
    if (!REQUIRED_TEXTS.every((t) => norm(body.innerText).includes(t))) return null;

    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    let node;
    while ((node = walker.nextNode())) {
      if (!norm(node.nodeValue).includes("학습이완료")) continue;
      let el = node.parentElement;
      for (let depth = 0; el && depth < 10; depth++, el = el.parentElement) {
        if (seen.has(el)) break;
        seen.add(el);
        const text = norm(el.innerText);
        if (!REQUIRED_TEXTS.every((t) => text.includes(t))) continue;
        const candidates = [...el.querySelectorAll(CLICKABLE)].filter(isVisible);
        // 버튼 태그가 아닌 div로 만든 버튼도 대비
        if (candidates.length === 0) {
          candidates.push(...[...el.querySelectorAll("div, span")].filter(
            (c) => isVisible(c) && c.children.length <= 1 && CONFIRM_LABELS.includes(labelOf(c))
          ));
        }
        for (const label of CONFIRM_LABELS) {
          const btn = candidates.find((c) => labelOf(c) === label);
          if (btn) return btn;
        }
        if (el === body) break;
      }
    }
    return null;
  }

  function realClick(el) {
    const r = el.getBoundingClientRect();
    const opts = { bubbles: true, cancelable: true, view: window,
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    el.dispatchEvent(new PointerEvent("pointerdown", opts));
    el.dispatchEvent(new MouseEvent("mousedown", opts));
    el.dispatchEvent(new PointerEvent("pointerup", opts));
    el.dispatchEvent(new MouseEvent("mouseup", opts));
    el.click();
  }

  function check() {
    if (!settings.enabled || pendingTimer) return;
    if (Date.now() - lastClickAt < COOLDOWN_MS) return;
    const btn = findConfirmButton();
    if (!btn) return;

    log(`학습 완료 팝업 감지 → ${settings.delayMs}ms 후 [확인] 클릭`);
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      if (!settings.enabled) return;
      const again = findConfirmButton(); // 그 사이 사용자가 직접 닫았는지 다시 확인
      if (!again) return;
      lastClickAt = Date.now();
      realClick(again);
      log("[확인] 클릭 완료 → 다음 학습으로 진행");
      chrome.storage.local.get({ clickCount: 0 }, ({ clickCount }) =>
        chrome.storage.local.set({ clickCount: clickCount + 1, lastClickAt })
      );
    }, Math.max(0, Number(settings.delayMs) || 0));
  }

  // 설정 불러오기 + 변경 반영
  chrome.storage.local.get(DEFAULTS, (s) => { settings = { ...DEFAULTS, ...s }; check(); });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const k of Object.keys(DEFAULTS)) if (k in changes) settings[k] = changes[k].newValue;
  });

  // DOM 변화 감지 (팝업이 새로 뜨거나 display가 바뀔 때)
  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled = false; check(); }, 300);
  });
  const start = () => observer.observe(document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"],
  });
  start();

  // 혹시 놓칠 경우를 대비한 주기 확인 (2초)
  setInterval(check, 2000);
  log("동작 중 (" + location.host + ")");
})();
