(() => {
  const $ = (id) => document.getElementById(id);
  const audio = $("radio-audio");
  let primary = "";
  let backup = "";
  let active = "";
  let retryTimer = null;

  function status(message, kind) {
    $("status-text").textContent = message;
    $("status-dot").className = "dot " + (kind || "");
  }

  async function loadStatus() {
    try {
      const response = await fetch("/api/radio/status", { cache: "no-store" });
      if (!response.ok) throw new Error("Status service unavailable");
      const data = await response.json();
      primary = data.streamUrl || "";
      backup = data.backupStreamUrl || "";
      $("station-name").textContent = data.stationName || "UnseenSeven Radio";
      $("tagline").textContent = data.tagline || "Music • Frequency • Discovery";
      $("track-title").textContent = data.nowPlayingTitle || "UnseenSeven Radio";
      $("track-artist").textContent = data.nowPlayingArtist || "Live stream";
      if (!primary) {
        status("Stream not configured yet", "bad");
      } else if (!audio.paused && !audio.error) {
        status("Player connected", "good");
      } else {
        status("Stream available — press Listen Live", "");
      }
    } catch (error) {
      status("Unable to load radio settings", "bad");
      console.error(error);
    }
  }

  async function startStream(url) {
    if (!url) {
      status("No stream URL configured", "bad");
      return;
    }
    active = url;
    audio.src = url;
    audio.load();
    try {
      await audio.play();
      status("Playing live audio", "good");
      $("play-button").textContent = "Ⅱ PAUSE";
    } catch (error) {
      status("Playback blocked or stream unavailable — press play", "bad");
      $("play-button").textContent = "▶ LISTEN LIVE";
      console.warn("Playback did not start:", error);
    }
  }

  async function reconnect() {
    clearTimeout(retryTimer);
    status("Reconnecting…", "");
    const next = active === primary && backup ? backup : primary;
    await startStream(next || primary || backup);
  }

  $("play-button").addEventListener("click", async () => {
    if (!audio.paused) {
      audio.pause();
      $("play-button").textContent = "▶ LISTEN LIVE";
      status("Paused", "");
      return;
    }
    await startStream(active || primary || backup);
  });
  $("retry-button").addEventListener("click", reconnect);
  audio.addEventListener("playing", () => status("Playing live audio", "good"));
  audio.addEventListener("waiting", () => status("Buffering…", ""));
  audio.addEventListener("pause", () => {
    if (audio.currentTime > 0) $("play-button").textContent = "▶ LISTEN LIVE";
  });
  audio.addEventListener("error", () => {
    status("Stream interrupted — attempting backup", "bad");
    if (backup && active !== backup) {
      retryTimer = setTimeout(() => startStream(backup), 1200);
    } else {
      $("play-button").textContent = "▶ LISTEN LIVE";
    }
  });

  $("agent-button").addEventListener("click", async () => {
    const key = $("owner-key").value.trim();
    const role = $("agent-role").value;
    const task = $("agent-task").value.trim();
    const output = $("agent-output");
    if (!key || !task) {
      output.textContent = "Enter the owner key and describe the task.";
      return;
    }
    $("agent-button").disabled = true;
    output.textContent = "Preparing your plan…";
    try {
      const response = await fetch("/api/radio/agent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-vault-admin-key": key
        },
        body: JSON.stringify({ role, task })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Agent request failed");
      output.textContent = data.plan || "No plan returned.";
    } catch (error) {
      output.textContent = "Error: " + error.message;
    } finally {
      $("agent-button").disabled = false;
    }
  });

  loadStatus();
  window.setInterval(loadStatus, 60000);
})();
