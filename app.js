(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = CAKE_CONFIG;
  const IS_MOBILE = innerWidth < 768;

  $("introTitle").textContent = cfg.introTitle;
  $("cakeTitle").textContent = cfg.cakeTitle;
  $("letterHeading").textContent = cfg.letterHeading;
  $("letterBody").textContent = cfg.letterBody;

  // Hiển thị cố định 730 ngày
  const liveTimerEl = $("liveTimer");
  if (liveTimerEl) liveTimerEl.textContent = "♥ 730 ngày ♥";

  // ================= 1. BẦU TRỜI SAO + BOKEH + PHÁO GIẤY + VỆT DĨA CẮT BÁNH =================
  const canvas = $("skyCanvas"), ctx = canvas.getContext("2d");
  let W = (canvas.width = innerWidth), H = (canvas.height = innerHeight);
  addEventListener("resize", () => {
    W = canvas.width = innerWidth;
    H = canvas.height = innerHeight;
  }, { passive: true });

  const stars = Array.from({ length: IS_MOBILE ? 55 : 100 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 0.6 + Math.random() * 1.8,
    phase: Math.random() * 6.28,
    speed: 0.015 + Math.random() * 0.025
  }));

  const bokeh = Array.from({ length: IS_MOBILE ? 10 : 16 }, (_, i) => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: 20 + Math.random() * 34,
    vy: -0.18 - Math.random() * 0.25,
    color: i % 2 === 0 ? "rgba(255, 143, 171, 0.08)" : "rgba(255, 214, 124, 0.08)"
  }));

  let confetti = [];
  let sliceTrail = [];
  let isRomanticLit = false;

  function isAnyModalOpen() {
    return $("photoModal").classList.contains("open") || $("letterModal").classList.contains("open");
  }

  function launchConfetti(count = 120) {
    const actualCount = IS_MOBILE ? Math.min(count, 85) : count;
    const colors = ["#ffd67c", "#ff8fab", "#ffffff", "#ffc2d1", "#ffe5b4"];
    for (let i = 0; i < actualCount; i++) {
      confetti.push({
        x: W * 0.5 + (Math.random() - 0.5) * 180,
        y: H * 0.44,
        vx: (Math.random() - 0.5) * 11,
        vy: -5 - Math.random() * 9,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 4,
        rot: Math.random() * 6.28,
        vrot: (Math.random() - 0.5) * 0.2,
        c: colors[i % colors.length],
        life: 1
      });
    }
  }

  function renderSky() {
    if (!document.hidden && !isAnyModalOpen()) {
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.phase += s.speed;
        const a = 0.25 + 0.65 * Math.abs(Math.sin(s.phase));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, 6.28);
        ctx.fillStyle = `rgba(255, 245, 228, ${a.toFixed(2)})`;
        ctx.fill();
      }

      if (isRomanticLit) {
        for (let i = 0; i < bokeh.length; i++) {
          const b = bokeh[i];
          b.y += b.vy;
          if (b.y < -60) { b.y = H + 60; b.x = Math.random() * W; }
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, 6.28);
          ctx.fillStyle = b.color;
          ctx.fill();
        }
      }

      if (confetti.length > 0) {
        confetti = confetti.filter((p) => {
          p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.vx *= 0.99; p.rot += p.vrot; p.life -= 0.009;
          if (p.life <= 0 || p.y > H + 20) return false;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = Math.min(1, p.life * 1.4);
          ctx.fillStyle = p.c;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
          return true;
        });
      }

      if (sliceTrail.length > 0) {
        sliceTrail = sliceTrail.filter((t) => {
          t.life -= 0.05;
          if (t.life <= 0) return false;
          ctx.beginPath();
          ctx.arc(t.x, t.y, 9 * t.life, 0, 6.28);
          ctx.fillStyle = `rgba(255, 214, 124, ${(t.life * 0.28).toFixed(2)})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(t.x, t.y, 4 * t.life, 0, 6.28);
          ctx.fillStyle = `rgba(255, 242, 195, ${t.life.toFixed(2)})`;
          ctx.fill();
          return true;
        });
      }
    }

    requestAnimationFrame(renderSky);
  }
  renderSky();

  // ================= 2. HỘP NHẠC NỀN (1 LUỒNG DUY NHẤT, KHÔNG ĐÈ NHẠU, TẮT KHI BẬT MIC) =================
  let audioCtx = null;
  let musicPlaying = false;
  let userMutedMusic = false;
  let isMicActive = false;
  let playbackSessionId = 0;
  let activeSessionGain = null;
  let activeOscillators = [];

  const melody = [
    [392, 0.3], [392, 0.3], [440, 0.6], [392, 0.6], [523.25, 0.6], [493.88, 1.1],
    [392, 0.3], [392, 0.3], [440, 0.6], [392, 0.6], [587.33, 0.6], [523.25, 1.1],
    [392, 0.3], [392, 0.3], [783.99, 0.6], [659.25, 0.6], [523.25, 0.6], [493.88, 0.6], [440, 1.0],
    [698.46, 0.3], [698.46, 0.3], [659.25, 0.6], [523.25, 0.6], [587.33, 0.6], [523.25, 1.3]
  ];

  function killCurrentAudioGraph() {
    playbackSessionId++;
    if (activeSessionGain) {
      try {
        activeSessionGain.gain.value = 0;
        activeSessionGain.disconnect();
      } catch {}
      activeSessionGain = null;
    }
    for (let i = 0; i < activeOscillators.length; i++) {
      try {
        activeOscillators[i].onended = null;
        activeOscillators[i].stop();
        activeOscillators[i].disconnect();
      } catch {}
    }
    activeOscillators = [];
  }

  function unlockAudioSync() {
    try {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtxClass) return false;
      if (!audioCtx) {
        audioCtx = new AudioCtxClass();
      }
      if (audioCtx.state !== "running") {
        const silentBuf = audioCtx.createBuffer(1, 1, 22050);
        const src = audioCtx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(audioCtx.destination);
        src.start(0);
        audioCtx.resume().catch(() => {});
      }
      return audioCtx.state === "running";
    } catch {
      return false;
    }
  }

  function playSingleMelodyCycle(sessionId) {
    if (
      sessionId !== playbackSessionId ||
      !audioCtx ||
      audioCtx.state !== "running" ||
      !musicPlaying ||
      userMutedMusic ||
      isMicActive
    ) {
      return;
    }

    // Dọn node cũ trước khi tạo vòng mới
    if (activeSessionGain) {
      try {
        activeSessionGain.gain.value = 0;
        activeSessionGain.disconnect();
      } catch {}
    }
    activeOscillators = [];

    const sessionGain = audioCtx.createGain();
    sessionGain.gain.setValueAtTime(1, audioCtx.currentTime);
    sessionGain.connect(audioCtx.destination);
    activeSessionGain = sessionGain;

    let t = audioCtx.currentTime + 0.06;
    let lastOsc = null;

    melody.forEach(([freq, dur]) => {
      const osc = audioCtx.createOscillator();
      const overtone = audioCtx.createOscillator();
      const noteGain = audioCtx.createGain();

      osc.type = "sine";
      overtone.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      overtone.frequency.setValueAtTime(freq * 2, t);

      noteGain.gain.setValueAtTime(0.001, t);
      noteGain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      noteGain.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.35);

      osc.connect(noteGain);
      overtone.connect(noteGain);
      noteGain.connect(sessionGain);

      osc.start(t);
      overtone.start(t);
      osc.stop(t + dur + 0.4);
      overtone.stop(t + dur + 0.4);

      activeOscillators.push(osc, overtone);
      lastOsc = osc;
      t += dur * 0.78;
    });

    // Chỉ phát vòng kế tiếp khi nốt cuối cùng của vòng hiện tại kết thúc hẳn
    if (lastOsc) {
      lastOsc.onended = () => {
        if (
          sessionId === playbackSessionId &&
          musicPlaying &&
          !userMutedMusic &&
          !isMicActive
        ) {
          setTimeout(() => {
            playSingleMelodyCycle(sessionId);
          }, 350);
        }
      };
    }
  }

  function startMusicLoop() {
    if (userMutedMusic || isMicActive) return;
    unlockAudioSync();
    if (!audioCtx || audioCtx.state !== "running") return;

    killCurrentAudioGraph();
    musicPlaying = true;
    $("musicBtn").classList.add("active-mode");
    playSingleMelodyCycle(playbackSessionId);
  }

  function stopMusicLoop() {
    musicPlaying = false;
    $("musicBtn").classList.remove("active-mode");
    killCurrentAudioGraph();
  }

  // Thử phát ngay khi mở web (nếu trình duyệt cho phép)
  startMusicLoop();

  function removeGestureListeners() {
    document.removeEventListener("touchstart", onFirstUserInteraction, true);
    document.removeEventListener("pointerdown", onFirstUserInteraction, true);
    document.removeEventListener("click", onFirstUserInteraction, true);
  }

  function onFirstUserInteraction(e) {
    removeGestureListeners();
    // Nếu người dùng bấm thẳng nút bật mic thì không phát nhạc nền để tránh dội mic
    if (e && e.target && e.target.closest && e.target.closest("#enableMicBtn")) {
      return;
    }
    if (userMutedMusic || isMicActive) return;

    unlockAudioSync();
    if (audioCtx && audioCtx.state === "running") {
      if (!musicPlaying) startMusicLoop();
    } else if (audioCtx) {
      audioCtx.resume().then(() => {
        if (!userMutedMusic && !isMicActive && !musicPlaying && audioCtx.state === "running") {
          startMusicLoop();
        }
      }).catch(() => {});
    }
  }
  document.addEventListener("touchstart", onFirstUserInteraction, { capture: true, passive: true });
  document.addEventListener("pointerdown", onFirstUserInteraction, { capture: true, passive: true });
  document.addEventListener("click", onFirstUserInteraction, true);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && musicPlaying && !userMutedMusic && !isMicActive) {
      unlockAudioSync();
    }
  });

  $("musicBtn").onclick = (e) => {
    e.stopPropagation();
    removeGestureListeners();
    if (musicPlaying) {
      userMutedMusic = true;
      stopMusicLoop();
    } else {
      userMutedMusic = false;
      isMicActive = false;
      unlockAudioSync();
      if (audioCtx && audioCtx.state === "running") {
        startMusicLoop();
      } else if (audioCtx) {
        audioCtx.resume().then(() => startMusicLoop()).catch(() => {});
      }
    }
  };

  // Cấu hình phát giọng nói thật trong modal lời chúc
  const voiceBox = $("voiceBox");
  const voiceAudio = $("voiceAudio");
  const voicePlayBtn = $("voicePlayBtn");
  const voiceTime = $("voiceTime");
  let resumeBgMusicAfterVoice = false;

  const fmtTime = (sec) => {
    if (!Number.isFinite(sec)) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  if (cfg.voiceMessage && cfg.voiceMessage.enabled) {
    $("voiceLabel").textContent = cfg.voiceMessage.label || "🎙️ Lời nhắn thoại từ Hào";
    voiceAudio.src = cfg.voiceMessage.src;

    voiceAudio.addEventListener("loadedmetadata", () => {
      voiceTime.textContent = fmtTime(voiceAudio.duration);
    });
    voiceAudio.addEventListener("timeupdate", () => {
      voiceTime.textContent = `${fmtTime(voiceAudio.currentTime)} / ${fmtTime(voiceAudio.duration)}`;
    });
    voiceAudio.addEventListener("ended", () => {
      voiceBox.classList.remove("playing");
      voicePlayBtn.textContent = "▶";
      if (resumeBgMusicAfterVoice && !userMutedMusic) {
        resumeBgMusicAfterVoice = false;
        startMusicLoop();
      }
    });
    voiceAudio.addEventListener("error", () => {
      voiceTime.textContent = "Chưa có file audio";
      if (resumeBgMusicAfterVoice && !userMutedMusic) {
        resumeBgMusicAfterVoice = false;
        startMusicLoop();
      }
    });

    voicePlayBtn.onclick = () => {
      if (voiceAudio.paused) {
        if (musicPlaying) {
          resumeBgMusicAfterVoice = true;
          stopMusicLoop();
        }
        voiceAudio.play().then(() => {
          voiceBox.classList.add("playing");
          voicePlayBtn.textContent = "⏸";
        }).catch(() => {
          voiceTime.textContent = "Thêm voice.mp3";
          if (resumeBgMusicAfterVoice && !userMutedMusic) {
            resumeBgMusicAfterVoice = false;
            startMusicLoop();
          }
        });
      } else {
        voiceAudio.pause();
        voiceBox.classList.remove("playing");
        voicePlayBtn.textContent = "▶";
        if (resumeBgMusicAfterVoice && !userMutedMusic) {
          resumeBgMusicAfterVoice = false;
          startMusicLoop();
        }
      }
    };
  } else {
    voiceBox.classList.add("hidden");
  }

  function stopVoiceIfPlaying() {
    if (!voiceAudio.paused) {
      voiceAudio.pause();
      voiceAudio.currentTime = 0;
      voiceBox.classList.remove("playing");
      voicePlayBtn.textContent = "▶";
    }
    if (resumeBgMusicAfterVoice && !userMutedMusic) {
      resumeBgMusicAfterVoice = false;
      startMusicLoop();
    }
  }

  // ================= 3. THỔI NẾN MÀN 1 -> HIỆN BÁNH =================
  let candleBlown = false;
  let micStream = null;
  let micActx = null;

  function cleanupMic() {
    isMicActive = false;
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    if (micActx && micActx.state !== "closed") {
      micActx.close().catch(() => {});
      micActx = null;
    }
  }

  function triggerCandleOut() {
    if (candleBlown) return;
    candleBlown = true;

    $("soloFlame").classList.add("out");
    $("candleHalo").style.opacity = "0";
    $("soloSmoke").classList.remove("rise");
    void $("soloSmoke").offsetWidth;
    $("soloSmoke").classList.add("rise");

    $("micPanel").classList.add("hidden");
    $("introSub").textContent = "Đang mở món quà kỷ niệm 2 năm của tụi mình... ✨";

    cleanupMic();

    // Đợi 260ms để iOS chuyển luồng từ Micro sang Loa ngoài rồi mới phát nhạc nền
    if (!userMutedMusic) {
      setTimeout(() => {
        if (!userMutedMusic) {
          unlockAudioSync();
          if (audioCtx && audioCtx.state === "running") {
            startMusicLoop();
          } else if (audioCtx) {
            audioCtx.resume().then(() => startMusicLoop()).catch(() => {});
          }
        }
      }, 260);
    }

    setTimeout(() => {
      isRomanticLit = true;
      document.body.classList.add("romantic-lit");
      $("introStage").classList.add("fade-out");
      launchConfetti(130);

      setTimeout(() => {
        $("introStage").classList.add("hidden");
        $("cakeStage").classList.remove("hidden");
      }, 650);
    }, 1050);
  }

  $("soloCandle").onclick = () => {
    removeGestureListeners();
    unlockAudioSync();
    triggerCandleOut();
  };

  $("enableMicBtn").onclick = async () => {
    removeGestureListeners();
    // Mở khóa sẵn audioCtx ở trạng thái im lặng, đồng thời dừng hẳn nhạc nền để không dội vào mic
    unlockAudioSync();
    isMicActive = true;
    stopMusicLoop();

    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micActx = new (window.AudioContext || window.webkitAudioContext)();
      const src = micActx.createMediaStreamSource(micStream);
      const analyser = micActx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      $("enableMicBtn").classList.add("hidden");
      $("blowGauge").classList.remove("hidden");

      let power = 0;
      let noiseSum = 0;
      let noiseSamples = 0;
      const micStartAt = performance.now();

      const listenBlow = () => {
        if (candleBlown) return;
        analyser.getByteFrequencyData(data);

        let low = 0;
        for (let i = 1; i < 16; i++) low += data[i];
        const avg = low / 15;

        // 450ms đầu: bỏ qua tiếng chạm màn hình & đo độ ồn nền xung quanh
        if (performance.now() - micStartAt < 450) {
          noiseSum += avg;
          noiseSamples++;
          requestAnimationFrame(listenBlow);
          return;
        }

        const noiseFloor = noiseSamples > 0 ? noiseSum / noiseSamples : 95;
        const blowThreshold = Math.max(132, noiseFloor + 26);

        if (avg > blowThreshold) {
          power = Math.min(100, power + 4.8);
        } else {
          power = Math.max(0, power - 3.0);
        }

        $("gaugeFill").style.width = `${power}%`;
        if (power >= 95) {
          triggerCandleOut();
        } else {
          requestAnimationFrame(listenBlow);
        }
      };
      listenBlow();
    } catch {
      cleanupMic();
      $("introSub").textContent = "Chưa bật mic — chạm thẳng vào ngọn nến để thổi nhé 🕯️";
      if (!userMutedMusic) startMusicLoop();
    }
  };

  // ================= 4. BÁNH KEM 3D XOAY 360° + CHIẾU PHIM (CHỐNG NHÁY + MƯỢT 60FPS) =================
  const ringsConfig = [
    { el: $("ring1"), photos: cfg.photos.slice(0, 6), radius: 105 },
    { el: $("ring2"), photos: cfg.photos.slice(6, 16), radius: 144 },
    { el: $("ring3"), photos: cfg.photos.slice(16, 30), radius: 184 }
  ];

  const photoItems = [];
  ringsConfig.forEach((ring) => {
    const count = ring.photos.length;
    ring.photos.forEach((p, idx) => {
      const baseAngle = (idx / count) * 360;
      const card = document.createElement("div");
      card.className = "cake-photo-3d";
      card.innerHTML = `<img src="${p.src}" loading="lazy" decoding="async" alt="" />`;
      card.onclick = (e) => {
        if (wasDragged) return;
        e.stopPropagation();
        openPhoto(p.id - 1);
      };
      ring.el.appendChild(card);
      photoItems.push({ el: card, baseAngle, radius: ring.radius, photo: p, visible: true });
    });
  });

  let rotY = 0;
  let targetRotY = null;
  let isDraggingCake = false;
  let wasDragged = false;
  let prevX = 0;
  let velocity = 0;

  let tourActive = false;
  let tourTimer = null;
  let tourIndex = 0;
  let cakeCut = false;

  function update3DCake() {
    if (!document.hidden && !$("cakeStage").classList.contains("hidden") && !isAnyModalOpen()) {
      if (targetRotY !== null) {
        const diff = targetRotY - rotY;
        rotY += diff * 0.08;
        if (Math.abs(diff) < 0.2) targetRotY = null;
      } else if (!isDraggingCake && !tourActive) {
        rotY += 0.25 + velocity;
        velocity *= 0.94;
      }

      for (let i = 0; i < photoItems.length; i++) {
        const item = photoItems[i];
        const deg = item.baseAngle + rotY;
        const rad = (deg * Math.PI) / 180;
        const zNorm = Math.cos(rad);

        if (zNorm <= -0.08) {
          if (item.visible) {
            item.el.style.opacity = "0";
            item.el.style.pointerEvents = "none";
            item.visible = false;
          }
          continue;
        }

        if (!item.visible) {
          item.el.style.pointerEvents = "auto";
          item.visible = true;
        }

        const edgeAlpha = zNorm < 0.24 ? Math.max(0, (zNorm + 0.08) / 0.32) : 1;
        item.el.style.opacity = edgeAlpha.toFixed(2);
        item.el.style.transform = `rotateY(${deg.toFixed(2)}deg) translate3d(0, 0, ${item.radius}px)`;
      }
    }

    requestAnimationFrame(update3DCake);
  }
  update3DCake();

  function focusPhotoInTour(idx) {
    photoItems.forEach((it) => it.el.classList.remove("spotlight"));
    const targetItem = photoItems[idx % photoItems.length];
    targetItem.el.classList.add("spotlight");
    const currentMod = ((targetItem.baseAngle + rotY) % 360 + 360) % 360;
    const delta = currentMod > 180 ? 360 - currentMod : -currentMod;
    targetRotY = rotY + delta;
    $("subtitleTicker").textContent = `🎞️ ${targetItem.photo.caption}`;
  }

  $("autoTourBtn").onclick = () => {
    tourActive = !tourActive;
    $("autoTourBtn").classList.toggle("active-mode", tourActive);
    $("autoTourBtn").textContent = tourActive ? "⏸ Dừng chiếu" : "🎬 Chiếu phim";
    if (tourActive) {
      focusPhotoInTour(tourIndex);
      tourTimer = setInterval(() => {
        tourIndex = (tourIndex + 1) % photoItems.length;
        focusPhotoInTour(tourIndex);
      }, 2800);
    } else {
      clearInterval(tourTimer);
      targetRotY = null;
      photoItems.forEach((it) => it.el.classList.remove("spotlight"));
      $("subtitleTicker").textContent = cakeCut
        ? "Vuốt xoay 360° • Chạm ảnh để xem • Bấm đọc lại lời chúc 💌"
        : "Vuốt xoay 360° • Chạm ảnh để xem • Kéo dĩa cắt bánh mở lời chúc 💌";
    }
  };

  // Xoay bánh khi vuốt trên nền bánh
  const scene = $("scene3d");
  const startCakeRotate = (x) => { isDraggingCake = true; wasDragged = false; prevX = x; velocity = 0; };
  const moveCakeRotate = (x) => {
    if (!isDraggingCake) return;
    const dx = x - prevX;
    if (Math.abs(dx) > 4) wasDragged = true;
    if (!tourActive) {
      rotY += dx * 0.45;
      velocity = dx * 0.16;
    }
    prevX = x;
  };
  const endCakeRotate = () => { isDraggingCake = false; };

  scene.onmousedown = (e) => startCakeRotate(e.clientX);
  addEventListener("mousemove", (e) => moveCakeRotate(e.clientX), { passive: true });
  addEventListener("mouseup", endCakeRotate);

  scene.ontouchstart = (e) => startCakeRotate(e.touches[0].clientX);
  scene.ontouchmove = (e) => moveCakeRotate(e.touches[0].clientX);
  scene.ontouchend = endCakeRotate;

  // ================= 5. KÉO THẢ DĨA CẮT BÁNH TRỰC TIẾP -> MỞ LỜI CHÚC =================
  const cutter = $("cakeCutter");
  const cakeAssembly = $("cakeAssembly");
  let draggingCutter = false;
  let cutterStartX = 0;
  let cutterStartY = 0;
  let sliceMoveAccum = 0;

  function completeCakeSlice() {
    cakeCut = true;
    draggingCutter = false;
    cutter.classList.remove("dragging");
    cutter.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
    $("cutterHint").textContent = "Kéo cắt lại";

    cakeAssembly.classList.remove("cake-sliced");
    void cakeAssembly.offsetWidth;
    cakeAssembly.classList.add("cake-sliced");

    launchConfetti(145);
    $("openLetterBtn").classList.remove("hidden");
    $("subtitleTicker").textContent = "Đã cắt bánh! Đang mở lời chúc gửi Ánh Quyên... 💌";

    setTimeout(() => {
      $("letterModal").classList.add("open");
    }, 480);
  }

  function onCutterDown(clientX, clientY) {
    draggingCutter = true;
    cutterStartX = clientX;
    cutterStartY = clientY;
    sliceMoveAccum = 0;
    cutter.classList.add("dragging");
    $("subtitleTicker").textContent = "Kéo chiếc dĩa lướt ngang qua thân bánh nhé ✨";
  }

  function onCutterMove(clientX, clientY) {
    if (!draggingCutter) return;
    const dx = clientX - cutterStartX;
    const dy = clientY - cutterStartY;
    cutter.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(-18deg) scale(1.08)`;
    sliceTrail.push({ x: clientX, y: clientY, life: 1 });

    const cakeRect = cakeAssembly.getBoundingClientRect();
    const insideCake =
      clientX >= cakeRect.left + 20 &&
      clientX <= cakeRect.right - 20 &&
      clientY >= cakeRect.top + 35 &&
      clientY <= cakeRect.bottom - 35;

    if (insideCake) {
      sliceMoveAccum += 1;
      if (sliceMoveAccum >= 10) {
        completeCakeSlice();
      }
    }
  }

  function onCutterUp() {
    if (!draggingCutter) return;
    draggingCutter = false;
    cutter.classList.remove("dragging");
    cutter.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
    if (!cakeCut) {
      $("subtitleTicker").textContent = "Vuốt xoay 360° • Chạm ảnh để xem • Kéo dĩa cắt bánh mở lời chúc 💌";
    }
  }

  cutter.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    onCutterDown(e.clientX, e.clientY);
  });
  addEventListener("mousemove", (e) => onCutterMove(e.clientX, e.clientY), { passive: true });
  addEventListener("mouseup", onCutterUp);

  cutter.addEventListener("touchstart", (e) => {
    e.stopPropagation();
    const t = e.touches[0];
    onCutterDown(t.clientX, t.clientY);
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (!draggingCutter) return;
    const t = e.touches[0];
    onCutterMove(t.clientX, t.clientY);
  }, { passive: true });
  addEventListener("touchend", onCutterUp);

  // ================= 6. MODAL ẢNH & LỜI CHÚC / THƯ TAY =================
  let curPhoto = 0;
  const total = cfg.photos.length;
  function openPhoto(idx) {
    curPhoto = (idx + total) % total;
    const p = cfg.photos[curPhoto];
    $("modalBadge").textContent = `KỶ NIỆM ${String(p.id).padStart(2, "0")} / ${total}`;
    $("modalImg").src = p.src;
    $("modalCap").textContent = p.caption;
    $("photoModal").classList.add("open");
  }
  $("prevPhotoBtn").onclick = () => openPhoto(curPhoto - 1);
  $("nextPhotoBtn").onclick = () => openPhoto(curPhoto + 1);
  $("openLetterBtn").onclick = () => $("letterModal").classList.add("open");

  document.querySelectorAll("[data-close]").forEach((el) => {
    el.onclick = () => {
      const targetId = el.dataset.close;
      if (targetId === "letterModal") stopVoiceIfPlaying();
      $(targetId).classList.remove("open");
    };
  });
})();
