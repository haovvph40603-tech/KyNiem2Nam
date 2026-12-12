/* ============================================================================
   Hào & Quyên 3D Romantic Cake - v13 Mobile-Optimized Engine
   Key optimizations:
   1. Single-parent 3D ring transform (zero per-frame style updates on 30 cards)
   2. Offscreen 220x270 thumbnail downscaling for 3D textures (cuts mobile VRAM >95%)
   3. Instant Web Audio Music-Box unlock on very first screen touch/click
   4. Automatic AudioContext resume after getUserMedia mic release on iOS/Android
   5. Zero shadowBlur on 2D canvases + capped DPR (<= 1.5)
   ============================================================================ */

(function () {
  "use strict";

  const CFG = window.ANNIVERSARY_CONFIG || {};
  const PHOTO_COUNT = CFG.photoCount || 30;
  const IS_MOBILE = window.innerWidth < 768;

  // DOM References
  const bgCanvas = document.getElementById("bg-canvas");
  const fxCanvas = document.getElementById("fx-canvas");
  const bgCtx = bgCanvas.getContext("2d", { alpha: true });
  const fxCtx = fxCanvas.getContext("2d", { alpha: true });

  const stageEl = document.getElementById("stage");
  const photoRingEl = document.getElementById("photo-ring");
  const cakeWrapperEl = document.getElementById("cake-wrapper");
  const candlesGroupEl = document.getElementById("candles-group");

  const hud1 = document.getElementById("hud-stage-1");
  const hud2 = document.getElementById("hud-stage-2");
  const hud3 = document.getElementById("hud-stage-3");

  const btnMusic = document.getElementById("btn-music");
  const musicLabel = document.getElementById("music-label");
  const btnMic = document.getElementById("btn-mic");
  const btnBlowTouch = document.getElementById("btn-blow-touch");
  const micMeterWrap = document.getElementById("mic-meter-wrap");
  const micMeterFill = document.getElementById("mic-meter-fill");
  const btnCutTap = document.getElementById("btn-cut-tap");

  const btnOpenLetter = document.getElementById("btn-open-letter");
  const btnPlayVoice = document.getElementById("btn-play-voice");
  const voiceAudio = document.getElementById("voice-audio");
  const voiceBar = document.getElementById("voice-bar");
  const btnVoiceToggle = document.getElementById("btn-voice-toggle");
  const btnVoiceClose = document.getElementById("btn-voice-close");
  const voiceFill = document.getElementById("voice-fill");
  const voiceTime = document.getElementById("voice-time");

  const modalLetter = document.getElementById("modal-letter");
  const modalPhoto = document.getElementById("modal-photo");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxIndex = document.getElementById("lightbox-index");
  const lightboxCaption = document.getElementById("lightbox-caption");

  // State
  let currentStage = 1; // 1 = Candles, 2 = Cut Cake, 3 = 3D Ring
  let ringBuilt = false;
  let ringAngleY = 0;
  let ringVelocityY = 0.22; // gentle auto-spin deg/frame
  let isDragging = false;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragMoved = false;
  let currentPhotoIdx = 0;

  // Mic detection state
  let micStream = null;
  let micAnalyser = null;
  let micRaf = null;
  let blowFrames = 0;

  // ==========================================================================
  // 1. POPULATE CONFIG TEXT
  // ==========================================================================
  function initConfigUI() {
    if (CFG.coupleNames) {
      document.getElementById("couple-names").textContent = CFG.coupleNames;
    }
    if (CFG.subTitle) {
      document.getElementById("couple-sub").textContent = CFG.subTitle;
    }
    if (CFG.letterTitle) {
      document.getElementById("letter-heading").textContent = CFG.letterTitle;
    }
    if (CFG.letterSignature) {
      document.getElementById("letter-sign").textContent = CFG.letterSignature;
    }
    const letterBody = document.getElementById("letter-body");
    letterBody.innerHTML = "";
    (CFG.letterParagraphs || []).forEach((text) => {
      const p = document.createElement("p");
      p.textContent = text;
      letterBody.appendChild(p);
    });
    voiceAudio.src = CFG.voiceSrc || "audio/voice.mp3";
  }

  // ==========================================================================
  // 2. INSTANT WEB AUDIO MUSIC-BOX ENGINE (UNLOCKS ON FIRST TOUCH)
  // ==========================================================================
  class MusicBoxEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.isPlaying = false;
      this.userMuted = false;
      this.ducked = false;
      this.timer = null;
      this.step = 0;

      // Romantic Music-Box Melody (Canon / Anniversary Waltz inspired, in Hz)
      this.notes = [
        659.25, 0, 587.33, 523.25, 493.88, 0, 440.00, 493.88,
        523.25, 0, 587.33, 659.25, 587.33, 0, 493.88, 0,
        523.25, 659.25, 783.99, 0, 698.46, 659.25, 587.33, 0,
        659.25, 587.33, 523.25, 493.88, 523.25, 0, 0, 0
      ];
      this.bass = [
        261.63, 0, 0, 0, 196.00, 0, 0, 0,
        220.00, 0, 0, 0, 164.81, 0, 0, 0,
        174.61, 0, 0, 0, 130.81, 0, 0, 0,
        174.61, 0, 196.00, 0, 261.63, 0, 0, 0
      ];
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.16;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    unlockAndStart() {
      if (this.userMuted) return;
      if (!this.ensureContext()) return;
      if (!this.isPlaying) {
        this.isPlaying = true;
        this.startLoop();
      }
      this.updateUI();
    }

    toggle() {
      if (!this.isPlaying) {
        this.userMuted = false;
        this.unlockAndStart();
        return;
      }
      this.userMuted = !this.userMuted;
      if (this.userMuted) {
        this.stopLoop();
        this.isPlaying = false;
      } else {
        this.unlockAndStart();
      }
      this.updateUI();
    }

    setDucked(shouldDuck) {
      this.ducked = shouldDuck;
      if (this.masterGain && this.ctx) {
        const target = shouldDuck ? 0.02 : 0.16;
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
      }
    }

    playPluck(freq, duration, vol) {
      if (!this.ctx || this.ctx.state !== "running" || !freq) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      overtone.type = "triangle";
      overtone.frequency.setValueAtTime(freq * 2, now);

      const overtoneGain = this.ctx.createGain();
      overtoneGain.gain.setValueAtTime(0.18, now);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + duration + 0.03);
      overtone.stop(now + duration + 0.03);
    }

    startLoop() {
      this.stopLoop();
      const tick = () => {
        if (!this.isPlaying) return;
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        const idx = this.step % this.notes.length;
        const n = this.notes[idx];
        const b = this.bass[idx];
        if (n) this.playPluck(n, 1.35, 0.55);
        if (b) this.playPluck(b, 1.8, 0.28);
        this.step++;
      };
      tick();
      this.timer = setInterval(tick, 340);
    }

    stopLoop() {
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }

    updateUI() {
      if (this.isPlaying && !this.userMuted) {
        btnMusic.classList.add("playing");
        musicLabel.textContent = "Nhạc nền: Bật";
      } else {
        btnMusic.classList.remove("playing");
        musicLabel.textContent = "Nhạc nền: Tắt";
      }
    }
  }

  const musicBox = new MusicBoxEngine();

  // Global first-gesture unlock so music starts immediately on ANY tap
  function handleFirstGesture() {
    musicBox.unlockAndStart();
    if (musicBox.ctx && musicBox.ctx.state === "running") {
      document.removeEventListener("pointerdown", handleFirstGesture, true);
      document.removeEventListener("touchstart", handleFirstGesture, true);
      document.removeEventListener("click", handleFirstGesture, true);
    }
  }
  document.addEventListener("pointerdown", handleFirstGesture, true);
  document.addEventListener("touchstart", handleFirstGesture, true);
  document.addEventListener("click", handleFirstGesture, true);

  btnMusic.addEventListener("click", (e) => {
    e.stopPropagation();
    musicBox.toggle();
  });

  // ==========================================================================
  // 3. LIGHTWEIGHT BACKGROUND STARFIELD (NO SHADOWBLUR, CAPPED DPR)
  // ==========================================================================
  let stars = [];
  let bgW = 0;
  let bgH = 0;

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    bgW = window.innerWidth;
    bgH = window.innerHeight;

    bgCanvas.width = Math.floor(bgW * dpr);
    bgCanvas.height = Math.floor(bgH * dpr);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    fxCanvas.width = Math.floor(bgW * dpr);
    fxCanvas.height = Math.floor(bgH * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const starCount = IS_MOBILE ? 38 : 65;
    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * bgW,
      y: Math.random() * bgH,
      r: 0.7 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.015 + Math.random() * 0.025
    }));
  }

  function renderBackground() {
    bgCtx.clearRect(0, 0, bgW, bgH);
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.phase += s.speed;
      const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
      bgCtx.fillStyle = i % 4 === 0
        ? `rgba(255, 224, 150, ${alpha.toFixed(2)})`
        : `rgba(255, 246, 235, ${alpha.toFixed(2)})`;
      bgCtx.beginPath();
      bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      bgCtx.fill();
    }
  }

  // ==========================================================================
  // 4. STAGE 1: BLOW OUT THE CANDLES (MICROPHONE + TOUCH)
  // ==========================================================================
  function stopMicrophone() {
    if (micRaf) {
      cancelAnimationFrame(micRaf);
      micRaf = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    micMeterWrap.classList.add("hidden");
    // Re-resume music box after mobile audio session switches back from recording
    setTimeout(() => {
      musicBox.unlockAndStart();
    }, 150);
  }

  async function startMicrophoneBlow() {
    musicBox.unlockAndStart();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      blowOutCandles();
      return;
    }
    try {
      btnMic.disabled = true;
      btnMic.textContent = "🎤 Đang lắng nghe...";
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const micCtx = new AudioCtx();
      const source = micCtx.createMediaStreamSource(micStream);
      micAnalyser = micCtx.createAnalyser();
      micAnalyser.fftSize = 256;
      source.connect(micAnalyser);

      micMeterWrap.classList.remove("hidden");
      const data = new Uint8Array(micAnalyser.frequencyBinCount);
      blowFrames = 0;

      const checkBlow = () => {
        if (currentStage !== 1 || !micAnalyser) return;
        micAnalyser.getByteFrequencyData(data);
        // Low-frequency wind energy (bins 1..14)
        let sum = 0;
        for (let i = 1; i <= 14; i++) sum += data[i];
        const avg = sum / 14;
        const pct = Math.min(100, Math.round((avg / 135) * 100));
        micMeterFill.style.width = pct + "%";

        if (avg > 95) {
          blowFrames++;
          if (blowFrames >= 6) {
            micCtx.close().catch(() => {});
            blowOutCandles();
            return;
          }
        } else {
          blowFrames = Math.max(0, blowFrames - 1);
        }
        micRaf = requestAnimationFrame(checkBlow);
      };
      checkBlow();
    } catch (err) {
      btnMic.disabled = false;
      btnMic.textContent = "🎤 Bật mic thổi nến";
      // Fallback smoothly if permission denied
      blowOutCandles();
    }
  }

  function blowOutCandles() {
    if (currentStage !== 1) return;
    currentStage = 2;
    stopMicrophone();
    candlesGroupEl.classList.add("blown-out");
    spawnSparkleBurst(bgW * 0.5, bgH * 0.36, 26);

    setTimeout(() => {
      hud1.classList.remove("active");
      hud2.classList.add("active");
    }, 550);
  }

  btnMic.addEventListener("click", startMicrophoneBlow);
  btnBlowTouch.addEventListener("click", blowOutCandles);
  candlesGroupEl.addEventListener("click", blowOutCandles);

  // ==========================================================================
  // 5. STAGE 2: SWIPE TO CUT THE CAKE + SPARKLE TRAIL
  // ==========================================================================
  let swipePoints = [];
  let sparkles = [];
  let isSwipingCut = false;
  let cutProgress = 0;

  function spawnSparkleBurst(x, y, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.5;
      sparkles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        life: 1,
        decay: 0.02 + Math.random() * 0.02,
        size: 2 + Math.random() * 2.5
      });
    }
  }

  function renderFX() {
    fxCtx.clearRect(0, 0, bgW, bgH);

    // Swipe trail
    if (swipePoints.length > 1) {
      fxCtx.lineCap = "round";
      for (let i = 1; i < swipePoints.length; i++) {
        const p0 = swipePoints[i - 1];
        const p1 = swipePoints[i];
        fxCtx.strokeStyle = `rgba(255, 226, 145, ${p1.alpha.toFixed(2)})`;
        fxCtx.lineWidth = p1.alpha * 6;
        fxCtx.beginPath();
        fxCtx.moveTo(p0.x, p0.y);
        fxCtx.lineTo(p1.x, p1.y);
        fxCtx.stroke();
      }
      for (let i = swipePoints.length - 1; i >= 0; i--) {
        swipePoints[i].alpha -= 0.06;
        if (swipePoints[i].alpha <= 0) swipePoints.splice(i, 1);
      }
    }

    // Sparkles
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.04;
      sp.life -= sp.decay;
      if (sp.life <= 0) {
        sparkles.splice(i, 1);
        continue;
      }
      fxCtx.fillStyle = `rgba(255, 225, 140, ${sp.life.toFixed(2)})`;
      fxCtx.beginPath();
      fxCtx.arc(sp.x, sp.y, sp.size * sp.life, 0, Math.PI * 2);
      fxCtx.fill();
    }
  }

  function completeCakeCut() {
    if (currentStage !== 2) return;
    currentStage = 3;
    cakeWrapperEl.classList.add("cut-open");
    spawnSparkleBurst(bgW * 0.5, bgH * 0.48, 42);

    buildPhotoRingOnce();
    requestAnimationFrame(() => {
      photoRingEl.classList.add("revealed");
    });

    hud2.classList.remove("active");
    hud3.classList.add("active");
  }

  btnCutTap.addEventListener("click", completeCakeCut);

  // ==========================================================================
  // 6. STAGE 3: 30-PHOTO 3D RING (GPU-OPTIMIZED SINGLE TRANSFORM + THUMBNAILS)
  // ==========================================================================
  function createDownscaledThumbnail(srcUrl, callback) {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      try {
        const targetW = 180;
        const targetH = 220;
        const c = document.createElement("canvas");
        c.width = targetW;
        c.height = targetH;
        const ctx = c.getContext("2d");

        // Center-crop cover into lightweight thumbnail
        const ratio = Math.max(targetW / img.width, targetH / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        ctx.drawImage(img, (targetW - w) / 2, (targetH - h) / 2, w, h);
        c.toBlob((blob) => {
          if (blob) {
            callback(URL.createObjectURL(blob));
          } else {
            callback(srcUrl);
          }
        }, "image/jpeg", 0.82);
      } catch (e) {
        callback(srcUrl);
      }
    };
    img.onerror = () => callback(srcUrl);
    img.src = srcUrl;
  }

  function getPhotoUrl(index) {
    const folder = CFG.photoFolder || "images";
    const prefix = CFG.photoPrefix || "anh";
    const ext = CFG.photoExt || "jpg";
    return `${folder}/${prefix}${index + 1}.${ext}`;
  }

  function buildPhotoRingOnce() {
    if (ringBuilt) return;
    ringBuilt = true;

    const frag = document.createDocumentFragment();
    const radius = IS_MOBILE ? 148 : 210;
    const turns = 2; // 2 gentle spiral tiers around the cake for full visibility

    for (let i = 0; i < PHOTO_COUNT; i++) {
      const card = document.createElement("div");
      card.className = "memory-card";
      card.dataset.idx = String(i);

      // Static 3D transform set ONCE — never touched again in RAF!
      const frac = i / PHOTO_COUNT;
      const angleDeg = frac * 360 * turns;
      const yOffset = -75 + frac * 145;
      const rOffset = radius + Math.sin(frac * Math.PI) * 18;
      card.style.transform = `rotateY(${angleDeg.toFixed(1)}deg) translate3d(0, ${yOffset.toFixed(1)}px, ${rOffset.toFixed(1)}px)`;

      const img = document.createElement("img");
      img.alt = `Kỷ niệm ${i + 1}`;
      img.decoding = "async";
      card.appendChild(img);

      const fullUrl = getPhotoUrl(i);
      createDownscaledThumbnail(fullUrl, (thumbUrl) => {
        img.src = thumbUrl;
      });

      card.addEventListener("click", (e) => {
        if (dragMoved) return;
        e.stopPropagation();
        openPhotoLightbox(i);
      });

      frag.appendChild(card);
    }

    photoRingEl.appendChild(frag);
  }

  // Unified Pointer Handling for Stage 2 (Cut) and Stage 3 (Spin Ring)
  stageEl.addEventListener("pointerdown", (e) => {
    if (currentStage === 2) {
      isSwipingCut = true;
      cutProgress = 0;
      swipePoints.push({ x: e.clientX, y: e.clientY, alpha: 1 });
    } else if (currentStage === 3) {
      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragLastX = e.clientX;
    }
  });

  stageEl.addEventListener("pointermove", (e) => {
    if (currentStage === 2 && isSwipingCut) {
      swipePoints.push({ x: e.clientX, y: e.clientY, alpha: 1 });
      if (Math.random() < 0.45) spawnSparkleBurst(e.clientX, e.clientY, 2);
      const rect = cakeWrapperEl.getBoundingClientRect();
      if (
        e.clientX >= rect.left - 20 &&
        e.clientX <= rect.right + 20 &&
        e.clientY >= rect.top - 10 &&
        e.clientY <= rect.bottom + 10
      ) {
        cutProgress += Math.abs(e.movementX || 8);
        if (cutProgress > 95) {
          isSwipingCut = false;
          completeCakeCut();
        }
      }
    } else if (currentStage === 3 && isDragging) {
      const dx = e.clientX - dragLastX;
      if (Math.abs(e.clientX - dragStartX) > 6) {
        dragMoved = true;
      }
      ringAngleY += dx * 0.45;
      ringVelocityY = dx * 0.18;
      dragLastX = e.clientX;
    }
  });

  window.addEventListener("pointerup", () => {
    isSwipingCut = false;
    isDragging = false;
  });

  // ==========================================================================
  // 7. MODALS & VOICE MESSAGE PLAYER
  // ==========================================================================
  function openPhotoLightbox(idx) {
    currentPhotoIdx = (idx + PHOTO_COUNT) % PHOTO_COUNT;
    lightboxImg.src = getPhotoUrl(currentPhotoIdx);
    const numStr = String(currentPhotoIdx + 1).padStart(2, "0");
    lightboxIndex.textContent = `Kỷ niệm #${numStr} / ${PHOTO_COUNT}`;
    const captions = CFG.captions || [];
    lightboxCaption.textContent =
      captions[currentPhotoIdx] || `Khoảnh khắc đáng nhớ #${currentPhotoIdx + 1} của Hào & Quyên ♥`;
    modalPhoto.classList.remove("hidden");
  }

  document.getElementById("btn-prev-photo").addEventListener("click", () => {
    openPhotoLightbox(currentPhotoIdx - 1);
  });
  document.getElementById("btn-next-photo").addEventListener("click", () => {
    openPhotoLightbox(currentPhotoIdx + 1);
  });

  btnOpenLetter.addEventListener("click", () => {
    modalLetter.classList.remove("hidden");
  });

  document.querySelectorAll("[data-close]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = el.getAttribute("data-close");
      document.getElementById(id).classList.add("hidden");
    });
  });

  // Voice Message Controls (auto-ducks music box smoothly)
  function formatTime(sec) {
    if (!isFinite(sec)) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  btnPlayVoice.addEventListener("click", () => {
    voiceBar.classList.remove("hidden");
    musicBox.setDucked(true);
    voiceAudio.play().then(() => {
      btnVoiceToggle.textContent = "⏸";
    }).catch(() => {
      voiceTime.textContent = "Chưa có file voice.mp3";
      musicBox.setDucked(false);
    });
  });

  btnVoiceToggle.addEventListener("click", () => {
    if (voiceAudio.paused) {
      musicBox.setDucked(true);
      voiceAudio.play().catch(() => {});
      btnVoiceToggle.textContent = "⏸";
    } else {
      voiceAudio.pause();
      musicBox.setDucked(false);
      btnVoiceToggle.textContent = "▶";
    }
  });

  btnVoiceClose.addEventListener("click", () => {
    voiceAudio.pause();
    voiceAudio.currentTime = 0;
    musicBox.setDucked(false);
    voiceBar.classList.add("hidden");
  });

  voiceAudio.addEventListener("timeupdate", () => {
    if (voiceAudio.duration) {
      const pct = (voiceAudio.currentTime / voiceAudio.duration) * 100;
      voiceFill.style.width = pct + "%";
      voiceTime.textContent = `${formatTime(voiceAudio.currentTime)} / ${formatTime(voiceAudio.duration)}`;
    }
  });

  voiceAudio.addEventListener("ended", () => {
    btnVoiceToggle.textContent = "▶";
    musicBox.setDucked(false);
  });

  // ==========================================================================
  // 8. MAIN 60FPS ANIMATION LOOP (PAUSES WHEN TAB HIDDEN)
  // ==========================================================================
  function animate() {
    if (!document.hidden) {
      const modalOpen =
        !modalLetter.classList.contains("hidden") ||
        !modalPhoto.classList.contains("hidden");

      if (!modalOpen) {
        renderBackground();
      }
      if (swipePoints.length > 0 || sparkles.length > 0) {
        renderFX();
      }

      if (currentStage === 3) {
        if (!isDragging) {
          ringAngleY += ringVelocityY;
          // Smoothly damp manual fling back to gentle cruise speed
          ringVelocityY += (0.22 - ringVelocityY) * 0.04;
        }
        // Single matrix update on parent container = butter-smooth 60fps on mobile
        photoRingEl.style.transform = `rotateX(-8deg) rotateY(${ringAngleY.toFixed(2)}deg)`;
      }
    }
    requestAnimationFrame(animate);
  }

  // Initialize
  initConfigUI();
  resizeCanvases();
  window.addEventListener("resize", resizeCanvases, { passive: true });
  requestAnimationFrame(animate);
})();
