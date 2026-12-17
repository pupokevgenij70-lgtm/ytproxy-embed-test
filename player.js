(function () {
  "use strict";
  var DEMO = "M7lc1UVf-VE", TIMEOUT = 20000;
  var q = function (id) { return document.getElementById(id); };
  var status = q("status"), detail = q("detail"), input = q("video-id");
  var player = null, ready = false, requested = false, terminal = false, timer = null;
  var validId = function (id) { return /^[A-Za-z0-9_-]{11}$/.test(id); };
  var secureOrigin = location.protocol === "https:" && location.origin !== "null";
  var baseDetail = "Реклама и стандартные элементы YouTube сохраняются. Воспроизведение и звук проверяются на ТВ.";
  var messages = {
    2: "2 — недопустимый ID видео",
    5: "5 — ошибка HTML5-плеера",
    100: "100 — видео удалено или закрыто",
    101: "101 — владелец запретил встраивание",
    150: "150 — владелец запретил встраивание",
    153: "153 — отсутствует идентификация клиента (Referer)"
  };
  function setStatus(message, kind, description) {
    status.textContent = message;
    status.setAttribute("data-kind", kind || "");
    detail.textContent = description || baseDetail;
  }
  function clearTimer() { if (timer !== null) clearTimeout(timer); timer = null; }
  function controls(enabled) {
    q("play").disabled = !enabled;
    q("pause").disabled = !enabled;
    q("video-focus").disabled = !enabled;
  }
  function stopWith(message, description) {
    terminal = true; clearTimer(); controls(false);
    if (ready && player) { try { player.pauseVideo(); } catch (ignore) {} }
    q("demo").disabled = true; q("choose").disabled = true;
    setStatus(message, "bad", description + " Автоматических повторов нет. Для нового теста перезапустите приложение.");
  }
  function beginTimer(description) {
    clearTimer();
    timer = setTimeout(function () {
      stopWith("Истекло время ожидания", description);
    }, TIMEOUT);
  }
  function onReady(event) {
    if (terminal) return;
    clearTimer(); ready = true; player = event.target; controls(true);
    q("demo").disabled = false; q("choose").disabled = false;
    setStatus("Плеер готов. Нажмите «Играть» или стандартную кнопку YouTube.", "ok");
  }
  function onError(event) {
    var code = Number(event.data);
    stopWith(messages[code] || ("Ошибка встроенного плеера: " + (isFinite(code) ? code : "неизвестна")),
      code === 153 ? "Проверьте настоящий HTTPS-адрес страницы и получение Referer. Не подменяйте идентификатор клиента." : "Плеер сообщил об отказе или ошибке. Причина не приписывается прокси без проверки.");
  }
  function onState(event) {
    if (terminal) return;
    var n = Number(event.data);
    if (n === 1) { clearTimer(); setStatus("PLAYING — плеер сообщает о воспроизведении", "ok", "Проверьте глазами изображение, на слух звук и управление пультом."); }
    else if (n === 2) { clearTimer(); setStatus("Пауза", ""); }
    else if (n === 3) { setStatus("Буферизация", ""); if (timer === null) beginTimer("Плеер не завершил буферизацию за 20 секунд."); }
    else if (n === 5) { clearTimer(); setStatus("Видео подготовлено. Нажмите «Играть».", "ok"); }
    else if (n === 0) { clearTimer(); setStatus("Видео завершено", "ok"); }
  }
  function start(id) {
    if (!validId(id)) { setStatus("Введите 11-символьный ID видео", "bad"); return; }
    if (!secureOrigin) { setStatus("Нужен настоящий HTTPS-адрес размещения", "bad", "Локальный file:// не гарантирует передачу идентификатора клиента. Разместите эту страницу на HTTPS."); return; }
    if (terminal) return;
    if (ready) {
      beginTimer("Плеер не подтвердил готовность выбранного видео за 20 секунд.");
      setStatus("Подготовка выбранного видео", "");
      player.cueVideoById(id);
      return;
    }
    if (requested) return;
    requested = true;
    q("demo").disabled = true; q("choose").disabled = true;
    setStatus("Загрузка официального плеера…", "");
    window.onYouTubeIframeAPIReady = function () {
      if (terminal) return;
      try {
        player = new YT.Player("player", {
          width: "100%", height: "100%", videoId: id,
          playerVars: { autoplay: 0, controls: 1, playsinline: 1, hl: "ru", origin: location.origin },
          events: { onReady: onReady, onError: onError, onStateChange: onState,
            onAutoplayBlocked: function () { if (!terminal) { clearTimer(); setStatus("Автозапуск ограничен. Нажмите кнопку в плеере.", ""); } } }
        });
      } catch (err) { stopWith("Не удалось создать встроенный плеер", "Ошибка инициализации API."); }
    };
    var script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = function () { stopWith("Не загружен API YouTube", "Проверьте доступность сети. Причина не обязательно связана с прокси."); };
    beginTimer("Встроенный плеер не подтвердил готовность за 20 секунд.");
    document.head.appendChild(script);
  }
  q("network").textContent = secureOrigin ? "HTTPS · страница размещена" : "Требуется HTTPS";
  q("demo").onclick = function () { input.value = DEMO; start(DEMO); };
  q("choose").onclick = function () { start(input.value.trim()); };
  q("play").onclick = function () { if (ready && !terminal) { beginTimer("Воспроизведение не подтверждено за 20 секунд."); player.playVideo(); } };
  q("pause").onclick = function () { if (ready && !terminal) { clearTimer(); player.pauseVideo(); } };
  q("video-focus").onclick = function () { if (ready && !terminal) { var frame = player.getIframe(); if (frame) frame.focus(); } };
  var pauseHidden = function () { if (document.hidden && ready && !terminal) player.pauseVideo(); };
  document.addEventListener("visibilitychange", pauseHidden);
  window.addEventListener("pagehide", function () { if (ready && !terminal) player.pauseVideo(); });
  // Remote navigation on our own controls only; the cross-origin YouTube frame
  // is left to its own standard player, including the skip-ad control.
  var actionIds = ["demo", "video-id", "choose", "play", "pause", "video-focus"];
  document.addEventListener("keydown", function (event) {
    var vertical = event.key === "ArrowUp" || event.keyCode === 38 ? -1 :
      event.key === "ArrowDown" || event.keyCode === 40 ? 1 : 0;
    if (event.target === input && !vertical) return;
    var dir = vertical || (event.key === "ArrowLeft" || event.keyCode === 37 ? -1 :
      event.key === "ArrowRight" || event.keyCode === 39 ? 1 : 0);
    if (!dir) return;
    var available = actionIds.map(q).filter(function (el) { return !el.disabled; });
    var i = available.indexOf(document.activeElement);
    if (i < 0) return;
    event.preventDefault();
    available[(i + dir + available.length) % available.length].focus();
  });
  q("demo").focus();
}());
