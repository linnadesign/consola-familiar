import './styles.css';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot, runTransaction, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  ALLOWED_EMAILS,
  FAMILY_DOC_PATH,
  OperationType,
  handleFirestoreError,
  isAuthorizedUser,
  signInWithGoogle,
  logoutUser
} from './firebase.js';
import {
  MOMENTS,
  AVATARS,
  MISSION_ICONS,
  REWARD_ICONS,
  QUICK_BONUSES,
  detectCurrentMomentId,
  getLocalDateKey,
  formatSpanishDate,
  escapeHtml,
  buildDefaultFamilyState
} from './data.js';

// ---------- Theme Init ----------
const THEME_KEY = 'consola_familiar_theme';
function applyInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
  } catch (_) {}
}
applyInitialTheme();

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  try {
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  } catch (_) {}
  render();
}

// ---------- PWA Install & Service Worker ----------
let deferredInstallPrompt = null;
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  render();
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  showToast('¡App instalada en tu dispositivo!', '📲');
  render();
});

// ---------- App State ----------
const familyDocRef = doc(db, 'families', 'ben_emma');
let state = null;
let unsubFamily = null;
let initializingDoc = false;

const ui = {
  authLoading: true,
  user: null,
  authError: null,
  authErrorCode: null,
  syncStatus: 'ok',          // 'ok' | 'saving' | 'err'
  syncError: null,
  activeProfile: null,       // null | 'ben' | 'emma' | 'parents'
  kidViewMode: 'routine',    // 'routine' | 'rewards'
  selectedMomentId: detectCurrentMomentId(),
  parentUnlocked: false,
  pinInput: '',
  pinError: false,
  parentTab: 'overview',     // 'overview' | 'missions' | 'rewards' | 'progress' | 'settings'
  parentMomentFilter: 'before_leaving',
  selectedMissionIcon: '🧸',
  selectedRewardIcon: '📖',
  timer: null
};

// ---------- Audio & Voice (es-ES) ----------
let audioCtx = null;
function playSound(type) {
  if (!state?.soundEnabled) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const tone = (freq, start, dur, vol = 0.08, wave = 'triangle') => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };
    if (type === 'complete') {
      tone(523.25, now, 0.13, 0.08);
      tone(659.25, now + 0.08, 0.15, 0.08);
      tone(783.99, now + 0.16, 0.24, 0.09);
    } else if (type === 'momentComplete') {
      tone(523.25, now, 0.12, 0.09);
      tone(659.25, now + 0.1, 0.12, 0.09);
      tone(783.99, now + 0.2, 0.14, 0.09);
      tone(1046.5, now + 0.31, 0.36, 0.1);
    } else if (type === 'undo') {
      tone(410, now, 0.1, 0.05, 'sine');
      tone(330, now + 0.07, 0.11, 0.04, 'sine');
    } else if (type === 'reward') {
      tone(587.33, now, 0.12, 0.08, 'sine');
      tone(739.99, now + 0.1, 0.12, 0.08, 'sine');
      tone(880, now + 0.2, 0.3, 0.09, 'sine');
    } else if (type === 'timerEnd') {
      tone(880, now, 0.14, 0.09, 'sine');
      tone(880, now + 0.2, 0.14, 0.09, 'sine');
      tone(1174.66, now + 0.4, 0.3, 0.1, 'triangle');
    }
  } catch (_) {}
}

function speakText(text) {
  if (!state?.voiceEnabled) return;
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES';
    u.rate = 0.95;
    u.pitch = 1.05;
    window.speechSynthesis.speak(u);
  } catch (_) {}
}

// ---------- Confetti Canvas ----------
const confettiCanvas = document.getElementById('confetti-canvas');
const confettiCtx = confettiCanvas.getContext('2d');
let confettiParticles = [];
let confettiRaf = null;

function resizeConfetti() {
  const dpr = window.devicePixelRatio || 1;
  confettiCanvas.width = window.innerWidth * dpr;
  confettiCanvas.height = window.innerHeight * dpr;
  confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeConfetti();
window.addEventListener('resize', resizeConfetti);

function launchConfetti(count = 40) {
  const cs = getComputedStyle(document.documentElement);
  const colors = [
    cs.getPropertyValue('--ben').trim() || '#0284c7',
    cs.getPropertyValue('--emma').trim() || '#ea580c',
    cs.getPropertyValue('--parents').trim() || '#059669',
    cs.getPropertyValue('--warning').trim() || '#f59e0b',
    cs.getPropertyValue('--primary').trim() || '#2563eb'
  ];
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.32;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 3 + Math.random() * 6.5;
    confettiParticles.push({
      x: cx + (Math.random() - 0.5) * 80,
      y: cy + (Math.random() - 0.5) * 30,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 3.6,
      size: 6 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: colors[i % colors.length],
      life: 1
    });
  }
  if (!confettiRaf) animateConfetti();
}

function animateConfetti() {
  confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  confettiParticles = confettiParticles.filter((p) => p.life > 0.02);
  for (const p of confettiParticles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.16;
    p.vx *= 0.985;
    p.rot += p.vrot;
    p.life -= 0.015;
    confettiCtx.save();
    confettiCtx.globalAlpha = Math.max(0, p.life);
    confettiCtx.translate(p.x, p.y);
    confettiCtx.rotate(p.rot);
    confettiCtx.fillStyle = p.color;
    confettiCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
    confettiCtx.restore();
  }
  if (confettiParticles.length > 0) {
    confettiRaf = requestAnimationFrame(animateConfetti);
  } else {
    confettiRaf = null;
    confettiCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

// ---------- Toast ----------
let toastTimer = null;
function showToast(msg, icon = '✨') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  root.innerHTML = `
    <div class="toast-box">
      <span class="t-lg shrink-0">${icon}</span>
      <span class="flex-1 min-w-0">${escapeHtml(msg)}</span>
    </div>
  `;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { root.innerHTML = ''; }, 3300);
}

// ---------- Schema Sanitizer (Matches firestore.rules) ----------
function sanitizeFamilyDoc(raw) {
  const fallback = buildDefaultFamilyState(ui.user?.email || '');
  const d = raw || fallback;
  const pin = /^\d{4}$/.test(String(d.parentPin || '')) ? String(d.parentPin) : '1234';
  return {
    todayDate: String(d.todayDate || getLocalDateKey(0)).slice(0, 20),
    soundEnabled: Boolean(d.soundEnabled ?? true),
    voiceEnabled: Boolean(d.voiceEnabled ?? true),
    parentApprovalMode: Boolean(d.parentApprovalMode ?? false),
    parentPin: pin,
    pinRequired: Boolean(d.pinRequired ?? true),
    kids: {
      ben: d.kids?.ben || fallback.kids.ben,
      emma: d.kids?.emma || fallback.kids.emma
    },
    familyGoal: d.familyGoal || fallback.familyGoal,
    missions: Array.isArray(d.missions) ? d.missions.slice(0, 100) : fallback.missions,
    dailyProgress: {
      ben: d.dailyProgress?.ben || {},
      emma: d.dailyProgress?.emma || {}
    },
    rewards: Array.isArray(d.rewards) ? d.rewards.slice(0, 50) : fallback.rewards,
    vouchers: Array.isArray(d.vouchers) ? d.vouchers.slice(0, 100) : [],
    history: Array.isArray(d.history) ? d.history.slice(-30) : [],
    activityLog: Array.isArray(d.activityLog) ? d.activityLog.slice(0, 50) : [],
    updatedAt: Date.now(),
    updatedBy: String(ui.user?.email || d.updatedBy || '').slice(0, 120)
  };
}

function addActivityTo(draft, text, icon = '⭐') {
  const time = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  draft.activityLog = [
    { id: 'a_' + Date.now() + Math.random().toString(16).slice(2, 5), text, time, icon },
    ...(draft.activityLog || [])
  ].slice(0, 30);
}

// ---------- Atomic Cloud Mutation ----------
async function mutateFamily(updaterFn) {
  if (!ui.user || !isAuthorizedUser(ui.user)) return;
  ui.syncStatus = 'saving';
  ui.syncError = null;
  render();

  let sideEffect = null;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(familyDocRef);
      const base = snap.exists() ? snap.data() : buildDefaultFamilyState(ui.user.email);
      const draft = JSON.parse(JSON.stringify(base));
      sideEffect = updaterFn(draft);
      const clean = sanitizeFamilyDoc(draft);
      tx.set(familyDocRef, clean);
      state = clean;
    });
    ui.syncStatus = 'ok';
    if (typeof sideEffect === 'function') sideEffect();
    render();
  } catch (err) {
    ui.syncStatus = 'err';
    const info = handleFirestoreError(err, OperationType.WRITE, FAMILY_DOC_PATH);
    ui.syncError = info.code === 'permission-denied'
      ? 'Permiso denegado en Firestore. Comprueba que publicaste las reglas de seguridad.'
      : 'No se pudo guardar en la nube. Revisa tu conexión e inténtalo otra vez.';
    showToast(ui.syncError, '⚠️');
    render();
  }
}

// ---------- Auth & Realtime Listener ----------
onAuthStateChanged(auth, (user) => {
  if (unsubFamily) {
    unsubFamily();
    unsubFamily = null;
  }

  ui.authLoading = false;
  ui.user = user;
  ui.authError = null;
  ui.authErrorCode = null;
  ui.syncError = null;

  if (!user) {
    state = null;
    ui.activeProfile = null;
    ui.parentUnlocked = false;
    render();
    return;
  }

  if (!isAuthorizedUser(user)) {
    state = null;
    render();
    return;
  }

  // Subscribe to realtime family state
  unsubFamily = onSnapshot(
    familyDocRef,
    async (snap) => {
      if (!snap.exists()) {
        if (initializingDoc) return;
        initializingDoc = true;
        try {
          const initial = sanitizeFamilyDoc(buildDefaultFamilyState(user.email));
          await setDoc(familyDocRef, initial);
          state = initial;
          ui.syncStatus = 'ok';
          ui.syncError = null;
        } catch (err) {
          const info = handleFirestoreError(err, OperationType.CREATE, FAMILY_DOC_PATH);
          ui.syncStatus = 'err';
          ui.syncError = info.code === 'permission-denied'
            ? 'Falta publicar las reglas de seguridad en Firestore (pestaña Reglas).'
            : info.error;
        } finally {
          initializingDoc = false;
          render();
        }
        return;
      }

      state = snap.data();
      ui.syncStatus = 'ok';
      ui.syncError = null;
      render();
    },
    (err) => {
      const info = handleFirestoreError(err, OperationType.GET, FAMILY_DOC_PATH);
      ui.syncStatus = 'err';
      ui.syncError = info.code === 'permission-denied'
        ? 'Falta publicar las reglas de seguridad en Firebase → Firestore → Reglas.'
        : info.error;
      render();
    }
  );
  render();
});

// ---------- Domain Helpers ----------
function getMissionsForKidAndMoment(s, kidId, momentId) {
  return (s.missions || []).filter(
    (m) => m.active && m.momentId === momentId && (m.assignedTo === 'both' || m.assignedTo === kidId)
  );
}

function getAllMissionsForKid(s, kidId) {
  return (s.missions || []).filter((m) => m.active && (m.assignedTo === 'both' || m.assignedTo === kidId));
}

function getMomentStats(s, kidId, momentId) {
  const list = getMissionsForKidAndMoment(s, kidId, momentId);
  const prog = s.dailyProgress?.[kidId] || {};
  let done = 0;
  let pending = 0;
  for (const m of list) {
    if (prog[m.id] === 'done') done++;
    else if (prog[m.id] === 'pending') pending++;
  }
  return { total: list.length, done, pending, complete: list.length > 0 && done === list.length };
}

function getKidDayStats(s, kidId) {
  const list = getAllMissionsForKid(s, kidId);
  const prog = s.dailyProgress?.[kidId] || {};
  let done = 0;
  let pending = 0;
  for (const m of list) {
    if (prog[m.id] === 'done') done++;
    else if (prog[m.id] === 'pending') pending++;
  }
  const completedMoments = MOMENTS.filter((mom) => getMomentStats(s, kidId, mom.id).complete).length;
  return { total: list.length, done, pending, completedMoments };
}

// ---------- Actions ----------
function toggleMission(kidId, missionId, bonusStars = 0, asParent = false) {
  mutateFamily((draft) => {
    const kid = draft.kids[kidId];
    const mission = draft.missions.find((m) => m.id === missionId);
    if (!kid || !mission) return null;
    if (!draft.dailyProgress[kidId]) draft.dailyProgress[kidId] = {};

    const prevStatus = draft.dailyProgress[kidId][missionId];
    const wasMomentComplete = getMomentStats(draft, kidId, mission.momentId).complete;

    if (prevStatus === 'done') {
      delete draft.dailyProgress[kidId][missionId];
      kid.stars = Math.max(0, kid.stars - mission.stars);
      kid.totalCompleted = Math.max(0, (kid.totalCompleted || 0) - 1);
      draft.familyGoal.current = Math.max(0, draft.familyGoal.current - mission.stars);
      return () => {
        playSound('undo');
        showToast(`Se desmarcó "${mission.title}"`, '↩️');
      };
    } else if (draft.parentApprovalMode && !asParent && ui.activeProfile !== 'parents' && prevStatus !== 'pending') {
      draft.dailyProgress[kidId][missionId] = 'pending';
      return () => {
        playSound('complete');
        showToast(`¡Muy bien ${kid.name}! Papá o mamá le darán el visto bueno`, '🕒');
      };
    } else if (prevStatus === 'pending' && !asParent && ui.activeProfile !== 'parents') {
      delete draft.dailyProgress[kidId][missionId];
      return () => playSound('undo');
    } else {
      draft.dailyProgress[kidId][missionId] = 'done';
      const earned = mission.stars + bonusStars;
      kid.stars += earned;
      kid.totalCompleted = (kid.totalCompleted || 0) + 1;
      draft.familyGoal.current += earned;

      const nowMomentComplete = getMomentStats(draft, kidId, mission.momentId).complete;
      const momentObj = MOMENTS.find((x) => x.id === mission.momentId);
      addActivityTo(draft, `${kid.name}: ${mission.title} (+${earned} ⭐)`, mission.icon);

      if (!wasMomentComplete && nowMomentComplete && momentObj) {
        return () => {
          playSound('momentComplete');
          launchConfetti(80);
          showToast(`¡${kid.name} completó "${momentObj.label}"! Pegatina ${momentObj.sticker}`, momentObj.sticker);
          if (ui.activeProfile === kidId) {
            speakText(`¡Muy bien ${kid.name}! Has completado ${momentObj.label}`);
          }
        };
      }
      return () => {
        playSound('complete');
        launchConfetti(32);
        const extra = bonusStars > 0 ? ` (+${bonusStars} ⭐ reloj)` : '';
        showToast(`¡Bravo ${kid.name}! +${earned} ⭐${extra}`, mission.icon);
      };
    }
  });
}

function approveAllPending() {
  mutateFamily((draft) => {
    let count = 0;
    ['ben', 'emma'].forEach((kidId) => {
      const prog = draft.dailyProgress[kidId] || {};
      Object.keys(prog).forEach((mId) => {
        if (prog[mId] === 'pending') {
          const mission = draft.missions.find((m) => m.id === mId);
          if (mission) {
            prog[mId] = 'done';
            draft.kids[kidId].stars += mission.stars;
            draft.kids[kidId].totalCompleted = (draft.kids[kidId].totalCompleted || 0) + 1;
            draft.familyGoal.current += mission.stars;
            addActivityTo(draft, `Papás aprobaron "${mission.title}" de ${draft.kids[kidId].name}`, '✅');
            count++;
          }
        }
      });
    });
    if (count > 0) {
      return () => {
        playSound('momentComplete');
        launchConfetti(60);
        showToast(`¡${count} acciones aprobadas!`, '✅');
      };
    }
    return null;
  });
}

function redeemReward(kidId, rewardId) {
  mutateFamily((draft) => {
    const kid = draft.kids[kidId];
    const reward = draft.rewards.find((r) => r.id === rewardId);
    if (!kid || !reward) return null;
    if (kid.stars < reward.cost) {
      return () => showToast(`Faltan ${reward.cost - kid.stars} ⭐ para "${reward.title}"`, '⭐');
    }
    kid.stars -= reward.cost;
    draft.vouchers.unshift({
      id: 'v_' + Date.now(),
      kidId,
      title: reward.title,
      icon: reward.icon,
      date: getLocalDateKey(0),
      used: false
    });
    addActivityTo(draft, `${kid.name} canjeó "${reward.title}" (-${reward.cost} ⭐)`, reward.icon);
    return () => {
      playSound('reward');
      launchConfetti(75);
      showToast(`¡Premio para ${kid.name}: ${reward.title}!`, reward.icon);
      if (ui.activeProfile === kidId) {
        speakText(`¡Genial ${kid.name}! Has ganado ${reward.title}`);
      }
    };
  });
}

function toggleVoucherUsed(voucherId) {
  mutateFamily((draft) => {
    const v = draft.vouchers.find((x) => x.id === voucherId);
    if (!v) return null;
    v.used = !v.used;
    const isUsed = v.used;
    return () => showToast(isUsed ? 'Vale marcado como disfrutado' : 'Vale reactivado', isUsed ? '🎉' : '🎟️');
  });
}

function claimFamilyGoal() {
  mutateFamily((draft) => {
    if (draft.familyGoal.current < draft.familyGoal.target) return null;
    draft.familyGoal.current = Math.max(0, draft.familyGoal.current - draft.familyGoal.target);
    draft.familyGoal.completedCount = (draft.familyGoal.completedCount || 0) + 1;
    draft.vouchers.unshift({
      id: 'v_fam_' + Date.now(),
      kidId: 'both',
      title: `Premio en equipo: ${draft.familyGoal.title}`,
      icon: draft.familyGoal.icon,
      date: getLocalDateKey(0),
      used: false
    });
    addActivityTo(draft, `¡Ben y Emma lograron "${draft.familyGoal.title}"!`, '🏆');
    return () => {
      playSound('momentComplete');
      launchConfetti(110);
      showToast('¡Reto familiar logrado! Vale guardado en Premios', '🏆');
    };
  });
}

function giveQuickBonus(target, stars, reason, icon = '🌟') {
  mutateFamily((draft) => {
    const targets = target === 'both' ? ['ben', 'emma'] : [target];
    targets.forEach((kidId) => {
      draft.kids[kidId].stars = Math.max(0, draft.kids[kidId].stars + stars);
      if (stars > 0) draft.familyGoal.current += stars;
    });
    const who = target === 'both' ? `${draft.kids.ben.name} y ${draft.kids.emma.name}` : draft.kids[target].name;
    const sign = stars > 0 ? `+${stars}` : `${stars}`;
    addActivityTo(draft, `${who}: ${reason} (${sign} ⭐)`, icon);
    return () => {
      if (stars > 0) {
        playSound('complete');
        launchConfetti(40);
      }
      showToast(`${who}: ${sign} ⭐ · ${reason}`, icon);
    };
  });
}

function startNewDay() {
  mutateFamily((draft) => {
    const benStats = getKidDayStats(draft, 'ben');
    const emmaStats = getKidDayStats(draft, 'emma');
    const dateKey = draft.todayDate || getLocalDateKey(0);
    const idx = draft.history.findIndex((h) => h.date === dateKey);
    if (idx >= 0) {
      draft.history[idx] = { date: dateKey, ben: benStats.done, emma: emmaStats.done };
    } else {
      draft.history.push({ date: dateKey, ben: benStats.done, emma: emmaStats.done });
      if (draft.history.length > 20) draft.history = draft.history.slice(-20);
    }

    ['ben', 'emma'].forEach((kidId) => {
      const st = kidId === 'ben' ? benStats : emmaStats;
      if (st.done >= 4) {
        draft.kids[kidId].streak = (draft.kids[kidId].streak || 0) + 1;
        if (draft.kids[kidId].streak > (draft.kids[kidId].bestStreak || 0)) {
          draft.kids[kidId].bestStreak = draft.kids[kidId].streak;
        }
      } else {
        draft.kids[kidId].streak = 0;
      }
    });

    draft.dailyProgress = { ben: {}, emma: {} };
    draft.todayDate = getLocalDateKey(0);
    ui.selectedMomentId = 'before_leaving';
    addActivityTo(draft, '¡Nuevo día empezado! Rutinas listas', '🌅');
    return () => {
      playSound('momentComplete');
      showToast('¡Nuevo día iniciado y sincronizado!', '🌅');
    };
  });
}

// ---------- Timer Modal ----------
function openTimerModal(kidId, missionId) {
  const mission = state?.missions.find((m) => m.id === missionId);
  if (!mission) return;
  closeTimerModal();
  const totalSec = Math.max(60, (mission.timerMin || 3) * 60);
  ui.timer = { kidId, missionId, totalSec, remainingSec: totalSec, running: false, intervalId: null };
  renderModal();
}

function closeTimerModal() {
  if (ui.timer?.intervalId) clearInterval(ui.timer.intervalId);
  ui.timer = null;
  document.getElementById('modal-root').innerHTML = '';
}

function toggleTimerRun() {
  if (!ui.timer) return;
  if (ui.timer.running) {
    clearInterval(ui.timer.intervalId);
    ui.timer.intervalId = null;
    ui.timer.running = false;
  } else {
    if (ui.timer.remainingSec <= 0) ui.timer.remainingSec = ui.timer.totalSec;
    ui.timer.running = true;
    ui.timer.intervalId = setInterval(() => {
      if (!ui.timer) return;
      ui.timer.remainingSec = Math.max(0, ui.timer.remainingSec - 1);
      if (ui.timer.remainingSec === 0) {
        clearInterval(ui.timer.intervalId);
        ui.timer.intervalId = null;
        ui.timer.running = false;
        playSound('timerEnd');
      }
      renderModal();
    }, 1000);
  }
  renderModal();
}

function resetTimer() {
  if (!ui.timer) return;
  if (ui.timer.intervalId) clearInterval(ui.timer.intervalId);
  ui.timer.intervalId = null;
  ui.timer.running = false;
  ui.timer.remainingSec = ui.timer.totalSec;
  renderModal();
}

function completeFromTimer() {
  if (!ui.timer || !state) return;
  const { kidId, missionId, remainingSec, totalSec } = ui.timer;
  const bonus = remainingSec > 0 && remainingSec < totalSec ? 1 : 0;
  const alreadyDone = state.dailyProgress?.[kidId]?.[missionId] === 'done';
  closeTimerModal();
  if (!alreadyDone) toggleMission(kidId, missionId, bonus, false);
}

function renderModal() {
  const root = document.getElementById('modal-root');
  if (!ui.timer || !state) {
    root.innerHTML = '';
    return;
  }
  const kid = state.kids[ui.timer.kidId];
  const mission = state.missions.find((m) => m.id === ui.timer.missionId);
  if (!kid || !mission) {
    closeTimerModal();
    return;
  }
  const mins = String(Math.floor(ui.timer.remainingSec / 60)).padStart(2, '0');
  const secs = String(ui.timer.remainingSec % 60).padStart(2, '0');
  const pct = ui.timer.totalSec > 0 ? ui.timer.remainingSec / ui.timer.totalSec : 0;
  const r = 74;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - pct);
  const accent = kid.id === 'ben' ? 'var(--ben)' : 'var(--emma)';
  const hasStarted = ui.timer.remainingSec < ui.timer.totalSec;
  const ended = ui.timer.remainingSec === 0;

  root.innerHTML = `
    <div class="modal-backdrop" data-action="close-modal-backdrop">
      <div class="modal-card stack-md animate-pop" onclick="event.stopPropagation()">
        <div class="row-between" style="flex-wrap:nowrap;align-items:flex-start;">
          <div class="row min-w-0">
            <div style="width:46px;height:46px;color:${accent}" class="shrink-0">
              ${AVATARS[kid.avatar]?.svg || AVATARS.dino.svg}
            </div>
            <div class="min-w-0">
              <div class="t-xs fw-700 muted">¡Reto del reloj para ${escapeHtml(kid.name)}!</div>
              <div class="t-base fw-800">${mission.icon} ${escapeHtml(mission.title)}</div>
            </div>
          </div>
          <button data-action="close-timer" class="btn btn-icon btn-outline" aria-label="Cerrar">✕</button>
        </div>

        <div class="stack-sm" style="align-items:center;padding:4px 0;">
          <div style="position:relative;width:176px;height:176px;display:flex;align-items:center;justify-content:center;">
            <svg width="176" height="176" viewBox="0 0 168 168" style="transform:rotate(-90deg);">
              <circle cx="84" cy="84" r="${r}" fill="none" stroke="var(--border)" stroke-width="11"/>
              <circle cx="84" cy="84" r="${r}" fill="none" stroke="${ended ? 'var(--warning)' : accent}" stroke-width="11" stroke-linecap="round"
                stroke-dasharray="${circ}" stroke-dashoffset="${dashOffset}" style="transition:stroke-dashoffset 0.5s linear;"/>
            </svg>
            <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;">
              <span class="t-3xl fw-800 tabular">${mins}:${secs}</span>
              <span class="t-xs fw-700 muted">${ended ? '¡Tiempo!' : (ui.timer.running ? '¡A por ello!' : 'Pulsa Empezar')}</span>
            </div>
          </div>
          <span class="pill star-pill">
            ${hasStarted && !ended ? '⚡ ¡+1 ⭐ extra si acabas antes de 00:00!' : '⏱️ Acaba antes del pitido para +1 ⭐ extra'}
          </span>
        </div>

        <div class="grid-2">
          <button data-action="timer-toggle" class="btn btn-secondary">
            ${ui.timer.running ? '⏸️ Pausa' : '▶️ Empezar'}
          </button>
          <button data-action="timer-reset" class="btn btn-outline">↺ Otra vez</button>
        </div>

        <button data-action="timer-complete" class="btn btn-success btn-full btn-lg">
          ✓ ¡Ya está hecho! (+${mission.stars + (hasStarted && !ended ? 1 : 0)} ⭐)
        </button>
      </div>
    </div>
  `;
}

// ---------- Render Screens ----------
function renderAuthScreen() {
  const isEmbedded = window.self !== window.top;
  const host = window.location.hostname;
  const isUnauthorizedDomain = ui.authErrorCode === 'auth/unauthorized-domain';
  const showOpenInBrowser = isEmbedded || ['auth/popup-blocked', 'auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/unauthorized-domain'].includes(ui.authErrorCode);

  if (ui.authLoading) {
    return `
      <div class="auth-wrap">
        <div class="auth-card stack-md">
          <div style="font-size:44px;">🏡</div>
          <div class="t-lg fw-800">Cargando Consola Familiar...</div>
          <div class="t-sm muted">Conectando con los datos de Ben y Emma</div>
        </div>
      </div>
    `;
  }

  if (ui.user && !isAuthorizedUser(ui.user)) {
    return `
      <div class="auth-wrap">
        <div class="auth-card stack-md">
          <div style="font-size:44px;">🔒</div>
          <h1 class="t-xl fw-800" style="margin:0;">Consola Familiar Privada</h1>
          <p class="t-sm muted" style="margin:0;">
            Has iniciado sesión como <strong>${escapeHtml(ui.user.email)}</strong>, pero esta consola está reservada para la familia de Ben y Emma.
          </p>
          <button data-action="logout" class="btn btn-primary btn-full btn-lg">
            Cambiar de cuenta de Google
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div class="auth-wrap">
      <div class="auth-card stack-md">
        <div class="row" style="justify-content:center;gap:14px;">
          <div style="width:68px;height:68px;color:var(--ben)" class="ben-soft avatar-md">${AVATARS.dino.svg}</div>
          <div style="width:68px;height:68px;color:var(--emma)" class="emma-soft avatar-md">${AVATARS.cat.svg}</div>
        </div>
        <div class="stack-sm">
          <h1 class="t-2xl fw-800" style="margin:0;">Consola Familiar</h1>
          <p class="t-sm muted" style="margin:0;">
            Ben (3 años), Emma (4 años) y Papás.<br/>
            Inicia sesión una vez con Google en este dispositivo para sincronizar estrellas y rutinas en tiempo real.
          </p>
        </div>

        ${ui.authError ? `
          <div class="card-sm error-soft t-xs" role="alert" style="text-align:left;">
            <div class="fw-700" style="color:var(--error);margin-bottom:4px;">⚠️ No se pudo iniciar sesión</div>
            <div>${escapeHtml(ui.authError)}</div>
            ${isUnauthorizedDomain ? `
              <div style="margin-top:8px;">
                Añade el dominio <code>${escapeHtml(host)}</code> en <strong>Firebase → Authentication → Configuración → Dominios autorizados</strong> y recarga la página.
              </div>
            ` : ''}
          </div>
        ` : ''}

        <button data-action="login-google" class="btn btn-primary btn-full btn-lg">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M21.35 11.1H12v2.98h5.35c-.24 1.54-1.76 4.5-5.35 4.5-3.22 0-5.85-2.67-5.85-5.98s2.63-5.98 5.85-5.98c1.83 0 3.06.78 3.76 1.45l2.56-2.48C16.68 4.08 14.55 3.1 12 3.1 6.98 3.1 2.9 7.18 2.9 12.2S6.98 21.3 12 21.3c6.93 0 8.64-4.86 8.64-7.38 0-.5-.05-.88-.12-1.26Z"/>
          </svg>
          <span>Entrar con Google</span>
        </button>

        ${showOpenInBrowser ? `
          <a href="${escapeHtml(window.location.href)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-full">
            Abrir en navegador para iniciar sesión
          </a>
        ` : ''}

        <div class="t-xs muted">
          Solo la primera vez: después Ben y Emma entran directo a sus perfiles.
        </div>
      </div>
    </div>
  `;
}

function renderSyncPill() {
  if (ui.syncStatus === 'saving') {
    return `<span class="pill btn-outline t-xs"><span class="sync-dot saving"></span>Guardando</span>`;
  }
  if (ui.syncStatus === 'err') {
    return `<span class="pill error-soft t-xs" style="color:var(--error);"><span class="sync-dot err"></span>Error sync</span>`;
  }
  return `<span class="pill btn-outline t-xs"><span class="sync-dot ok"></span>Sincronizado</span>`;
}

function renderFamilyGoalBanner() {
  const fg = state.familyGoal;
  const pct = Math.min(100, Math.round((fg.current / Math.max(1, fg.target)) * 100));
  const reached = fg.current >= fg.target;
  return `
    <section class="team-banner stack-sm">
      <div class="row-between">
        <div class="row min-w-0">
          <div style="width:48px;height:48px;border-radius:16px;background:var(--card);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;font-size:24px;" class="shrink-0">
            ${fg.icon}
          </div>
          <div class="min-w-0">
            <div class="t-xs fw-700 muted" style="text-transform:uppercase;letter-spacing:0.04em;">
              Equipo ${escapeHtml(state.kids.ben.name)} + ${escapeHtml(state.kids.emma.name)}
            </div>
            <div class="t-base fw-800 truncate">${escapeHtml(fg.title)}</div>
          </div>
        </div>
        <div class="row">
          <span class="pill pill-lg btn-outline tabular">${fg.current} / ${fg.target} ⭐</span>
          ${reached ? `<button data-action="claim-family-goal" class="btn btn-success animate-pop">🎉 ¡Conseguido!</button>` : ''}
        </div>
      </div>
      <div class="progress-track" style="height:14px;background:var(--card);border:1px solid var(--border);">
        <div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg, var(--ben), var(--emma));"></div>
      </div>
    </section>
  `;
}

function renderProfilePicker() {
  const ben = state.kids.ben;
  const emma = state.kids.emma;
  const benStats = getKidDayStats(state, 'ben');
  const emmaStats = getKidDayStats(state, 'emma');
  const currentMoment = MOMENTS.find((m) => m.id === detectCurrentMomentId()) || MOMENTS[0];
  const pendingTotal = benStats.pending + emmaStats.pending;
  const isDark = document.documentElement.classList.contains('dark');

  return `
    <div class="stack-lg">
      <header class="row-between">
        <div>
          <div class="row-wrap" style="gap:8px;">
            <span class="t-xs fw-700 muted">${formatSpanishDate()}</span>
            ${renderSyncPill()}
          </div>
          <h1 class="t-2xl fw-800" style="margin:4px 0 2px;">🏡 Consola Familiar</h1>
          <p class="t-sm muted" style="margin:0;">
            Ahora toca: <strong style="color:var(--fg);">${currentMoment.icon} ${currentMoment.label}</strong>
          </p>
        </div>
        <div class="row">
          ${deferredInstallPrompt ? `
            <button data-action="install-pwa" class="btn btn-primary" title="Instalar como app en Android">
              <span>📲</span>
              <span class="t-xs">Instalar app</span>
            </button>
          ` : ''}
          <button data-action="toggle-voice" class="btn btn-outline" title="Voz en español">
            <span>${state.voiceEnabled ? '🗣️' : '🤫'}</span>
            <span class="t-xs">${state.voiceEnabled ? 'Voz' : 'Sin voz'}</span>
          </button>
          <button data-action="toggle-sound" class="btn btn-icon btn-outline" title="Sonidos">
            ${state.soundEnabled ? '🔊' : '🔇'}
          </button>
          <button data-action="toggle-theme" class="btn btn-icon btn-outline" title="Cambiar tema">
            ${isDark ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      ${ui.syncError ? `
        <div class="card-sm error-soft t-xs" role="alert">
          <strong>⚠️ Aviso de sincronización:</strong> ${escapeHtml(ui.syncError)}
        </div>
      ` : ''}

      <section class="stack-sm">
        <h2 class="t-lg fw-800 text-center" style="margin:0;">¿Quién va a usar la consola?</h2>
        <div class="grid-3">
          <!-- BEN -->
          <button data-action="enter-profile" data-profile="ben" class="profile-card ben tap-card">
            <div class="avatar-lg ben-soft" style="color:var(--ben);">
              ${AVATARS[ben.avatar]?.svg || AVATARS.dino.svg}
            </div>
            <div>
              <div class="t-2xl fw-800">${escapeHtml(ben.name)}</div>
              <div class="t-xs fw-700 muted">${ben.age} años</div>
            </div>
            <div class="row">
              <span class="pill pill-lg star-pill tabular">⭐ ${ben.stars}</span>
              <span class="pill ben-badge tabular">${benStats.done}/${benStats.total} hoy</span>
            </div>
            <div class="row" style="gap:6px;">
              ${MOMENTS.map((m) => {
                const done = getMomentStats(state, 'ben', m.id).complete;
                return `<span title="${m.label}" class="sticker-dot ${done ? 'success-badge' : 'locked'}">${done ? m.sticker : m.icon}</span>`;
              }).join('')}
            </div>
          </button>

          <!-- EMMA -->
          <button data-action="enter-profile" data-profile="emma" class="profile-card emma tap-card">
            <div class="avatar-lg emma-soft" style="color:var(--emma);">
              ${AVATARS[emma.avatar]?.svg || AVATARS.cat.svg}
            </div>
            <div>
              <div class="t-2xl fw-800">${escapeHtml(emma.name)}</div>
              <div class="t-xs fw-700 muted">${emma.age} años</div>
            </div>
            <div class="row">
              <span class="pill pill-lg star-pill tabular">⭐ ${emma.stars}</span>
              <span class="pill emma-badge tabular">${emmaStats.done}/${emmaStats.total} hoy</span>
            </div>
            <div class="row" style="gap:6px;">
              ${MOMENTS.map((m) => {
                const done = getMomentStats(state, 'emma', m.id).complete;
                return `<span title="${m.label}" class="sticker-dot ${done ? 'success-badge' : 'locked'}">${done ? m.sticker : m.icon}</span>`;
              }).join('')}
            </div>
          </button>

          <!-- PAPÁS -->
          <button data-action="enter-profile" data-profile="parents" class="profile-card parents tap-card">
            ${pendingTotal > 0 ? `
              <span class="pill" style="position:absolute;top:14px;right:14px;background:var(--warning);color:#111;">
                ${pendingTotal} por aprobar
              </span>
            ` : ''}
            <div class="avatar-lg parents-soft" style="color:var(--parents);padding:14px;">
              ${AVATARS.parents.svg}
            </div>
            <div>
              <div class="t-2xl fw-800">Papás</div>
              <div class="t-xs fw-700 muted">Control familiar ${state.pinRequired ? '🔒' : ''}</div>
            </div>
            <p class="t-xs muted" style="margin:0;max-width:210px;">
              Ver los 6 momentos en directo, dar estrellas extra y editar rutinas y premios
            </p>
          </button>
        </div>
      </section>

      ${renderFamilyGoalBanner()}
    </div>
  `;
}

function renderProfileSwitcherBar() {
  const active = ui.activeProfile;
  const isDark = document.documentElement.classList.contains('dark');
  return `
    <div class="switcher-bar">
      <div class="scroll-strip">
        <button data-action="go-home" class="switcher-btn" style="padding:0 12px;">🏡 Inicio</button>
        ${[
          { id: 'ben', label: state.kids.ben.name, cls: 'ben-soft ben-border', color: 'var(--ben)', av: state.kids.ben.avatar },
          { id: 'emma', label: state.kids.emma.name, cls: 'emma-soft emma-border', color: 'var(--emma)', av: state.kids.emma.avatar },
          { id: 'parents', label: 'Papás', cls: 'parents-soft parents-border', color: 'var(--parents)', av: 'parents' }
        ].map((p) => `
          <button data-action="enter-profile" data-profile="${p.id}"
            class="switcher-btn ${active === p.id ? `active ${p.cls}` : ''}">
            <span class="avatar-sm" style="color:${p.color};">${AVATARS[p.av]?.svg || AVATARS.dino.svg}</span>
            <span>${escapeHtml(p.label)}</span>
          </button>
        `).join('')}
      </div>
      <div class="row" style="gap:6px;">
        ${renderSyncPill()}
        <button data-action="toggle-voice" class="btn btn-icon btn-outline" title="Voz">${state.voiceEnabled ? '🗣️' : '🤫'}</button>
        <button data-action="toggle-sound" class="btn btn-icon btn-outline" title="Sonido">${state.soundEnabled ? '🔊' : '🔇'}</button>
        <button data-action="toggle-theme" class="btn btn-icon btn-outline" title="Tema">${isDark ? '☀️' : '🌙'}</button>
      </div>
    </div>
  `;
}

function renderKidView(kidId) {
  const kid = state.kids[kidId];
  const accent = kidId === 'ben' ? 'var(--ben)' : 'var(--emma)';
  const softCls = kidId === 'ben' ? 'ben-soft' : 'emma-soft';
  const badgeCls = kidId === 'ben' ? 'ben-badge' : 'emma-badge';
  const borderCls = kidId === 'ben' ? 'ben-border' : 'emma-border';
  const dayStats = getKidDayStats(state, kidId);
  const currentMoment = MOMENTS.find((m) => m.id === ui.selectedMomentId) || MOMENTS[0];
  const momentStats = getMomentStats(state, kidId, currentMoment.id);
  const momentMissions = getMissionsForKidAndMoment(state, kidId, currentMoment.id);
  const prog = state.dailyProgress?.[kidId] || {};
  const nowMomentId = detectCurrentMomentId();

  return `
    <div class="stack-md">
      ${renderProfileSwitcherBar()}

      <!-- Hero -->
      <section class="card ${softCls}">
        <div class="row-between">
          <div class="row min-w-0">
            <div class="avatar-md" style="background:var(--card);border:1px solid var(--border);color:${accent};">
              ${AVATARS[kid.avatar]?.svg || AVATARS.dino.svg}
            </div>
            <div class="min-w-0">
              <h1 class="t-2xl fw-800" style="margin:0;">¡Hola, ${escapeHtml(kid.name)}!</h1>
              <div class="row-wrap" style="margin-top:6px;gap:6px;">
                <span class="pill pill-lg star-pill tabular">⭐ ${kid.stars} estrellas</span>
                <span class="pill btn-outline tabular">🔥 ${kid.streak} ${kid.streak === 1 ? 'día' : 'días'}</span>
                <span class="pill ${badgeCls} tabular">${dayStats.completedMoments}/6 momentos</span>
              </div>
            </div>
          </div>

          <div class="row" style="gap:8px;">
            <button data-action="kid-view-mode" data-mode="routine"
              class="btn ${ui.kidViewMode === 'routine' ? 'btn-primary' : 'btn-outline'}">
              📋 Mi Día
            </button>
            <button data-action="kid-view-mode" data-mode="rewards"
              class="btn ${ui.kidViewMode === 'rewards' ? 'btn-primary' : 'btn-outline'}">
              🎁 Premios
            </button>
          </div>
        </div>
      </section>

      ${ui.kidViewMode === 'routine' ? `
        <!-- 6 Moments Grid -->
        <section class="stack-sm">
          <div class="row-between">
            <span class="t-xs fw-800 muted" style="text-transform:uppercase;letter-spacing:0.04em;">Los 6 momentos del día</span>
            <button data-action="jump-now-moment" class="t-xs fw-700" style="color:var(--primary);">Ir al momento de ahora</button>
          </div>
          <div class="grid-moments">
            ${MOMENTS.map((m, idx) => {
              const st = getMomentStats(state, kidId, m.id);
              const isSelected = ui.selectedMomentId === m.id;
              const isNow = nowMomentId === m.id;
              return `
                <button data-action="select-moment" data-moment="${m.id}"
                  class="moment-btn tap-card ${isSelected ? `${softCls} ${borderCls}` : (st.complete ? 'success-soft' : '')}">
                  <div class="row-between" style="flex-wrap:nowrap;gap:4px;">
                    <span style="font-size:24px;line-height:1;">${st.complete ? '✅' : m.icon}</span>
                    <span class="pill tabular ${st.complete ? 'success-badge' : 'btn-secondary'}">${st.done}/${st.total}</span>
                  </div>
                  <div>
                    <div class="t-xs fw-800">${idx + 1}. ${m.label}</div>
                    ${isNow ? `<div class="t-xs fw-800" style="color:${accent};margin-top:2px;">● Ahora</div>` : ''}
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        </section>

        <!-- Active Moment Actions -->
        <section class="card stack-md">
          <div class="row-between divider-bottom">
            <div class="row min-w-0">
              <div style="width:54px;height:54px;border-radius:18px;display:flex;align-items:center;justify-content:center;font-size:30px;" class="${softCls} shrink-0">
                ${currentMoment.icon}
              </div>
              <div class="min-w-0">
                <h2 class="t-xl fw-800" style="margin:0;">${currentMoment.label}</h2>
                <div class="t-sm muted">${currentMoment.hint}</div>
              </div>
            </div>
            <button data-action="speak-moment" data-kid="${kidId}" data-moment="${currentMoment.id}" class="btn btn-outline">
              🗣️ Escuchar
            </button>
          </div>

          <div class="stack-sm" style="gap:6px;">
            <div class="row-between t-xs fw-700">
              <span class="muted">Progreso de este momento</span>
              <span class="tabular">${momentStats.done} de ${momentStats.total}</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${momentStats.total > 0 ? Math.round((momentStats.done / momentStats.total) * 100) : 0}%;background:${momentStats.complete ? 'var(--success)' : accent};"></div>
            </div>
          </div>

          ${momentStats.complete ? `
            <div class="card-sm success-soft row-between animate-pop">
              <div class="row">
                <span style="font-size:32px;">${currentMoment.sticker}</span>
                <div>
                  <div class="t-base fw-800">¡Súper bien, ${escapeHtml(kid.name)}!</div>
                  <div class="t-xs muted">Has completado todo en "${currentMoment.label}".</div>
                </div>
              </div>
              ${(() => {
                const idx = MOMENTS.findIndex((x) => x.id === currentMoment.id);
                const nextM = MOMENTS[idx + 1];
                return nextM ? `
                  <button data-action="select-moment" data-moment="${nextM.id}" class="btn btn-primary">
                    Siguiente: ${nextM.icon} ${nextM.shortLabel} →
                  </button>
                ` : '';
              })()}
            </div>
          ` : ''}

          <div class="grid-2">
            ${momentMissions.map((m) => {
              const st = prog[m.id];
              const isDone = st === 'done';
              const isPending = st === 'pending';
              return `
                <div class="mission-card tap-card ${isDone ? 'done' : (isPending ? 'pending' : '')}">
                  <button data-action="toggle-mission" data-kid="${kidId}" data-mission="${m.id}"
                    class="mission-check ${isDone ? 'done animate-pop' : (isPending ? 'pending' : '')}"
                    aria-label="Marcar ${escapeHtml(m.title)}">
                    ${isDone
                      ? '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
                      : (isPending ? '⏳' : m.icon)}
                  </button>

                  <button data-action="toggle-mission" data-kid="${kidId}" data-mission="${m.id}"
                    class="flex-1 min-w-0 stack-sm" style="text-align:left;gap:6px;">
                    <div class="t-base fw-800 ${isDone ? 'strike' : ''}">${escapeHtml(m.title)}</div>
                    <div class="row-wrap" style="gap:6px;">
                      <span class="pill star-pill tabular">${'⭐'.repeat(Math.min(3, m.stars))} +${m.stars}</span>
                      ${isPending ? `<span class="t-xs fw-700" style="color:var(--warning);">Esperando a papás</span>` : ''}
                      ${isDone ? `<span class="t-xs fw-700" style="color:var(--success);">¡Hecho!</span>` : ''}
                    </div>
                  </button>

                  <div class="stack-sm shrink-0" style="gap:6px;align-items:flex-end;">
                    ${!isDone && m.timerMin > 0 ? `
                      <button data-action="open-timer" data-kid="${kidId}" data-mission="${m.id}" class="btn btn-outline" style="padding:6px 9px;font-size:12px;">
                        ⏱️ ${m.timerMin}m
                      </button>
                    ` : ''}
                    <button data-action="speak-mission" data-kid="${kidId}" data-mission="${m.id}" class="btn btn-icon btn-outline" title="Escuchar">
                      🗣️
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        ${renderFamilyGoalBanner()}
      ` : renderKidRewardsView(kidId)}
    </div>
  `;
}

function renderKidRewardsView(kidId) {
  const kid = state.kids[kidId];
  const accent = kidId === 'ben' ? 'var(--ben)' : 'var(--emma)';
  const myVouchers = state.vouchers.filter((v) => !v.used && (v.kidId === kidId || v.kidId === 'both'));

  return `
    <div class="stack-md">
      <div class="grid-3">
        ${state.rewards.map((r) => {
          const canAfford = kid.stars >= r.cost;
          const pct = Math.min(100, Math.round((kid.stars / Math.max(1, r.cost)) * 100));
          return `
            <div class="card stack-md" style="justify-content:space-between;">
              <div class="row" style="align-items:flex-start;">
                <div style="width:52px;height:52px;border-radius:16px;background:var(--secondary);display:flex;align-items:center;justify-content:center;font-size:28px;" class="shrink-0">
                  ${r.icon}
                </div>
                <div class="min-w-0 flex-1">
                  <span class="pill star-pill tabular">${r.cost} ⭐</span>
                  <div class="t-base fw-800" style="margin-top:6px;">${escapeHtml(r.title)}</div>
                  <div class="t-xs muted" style="margin-top:2px;">${escapeHtml(r.desc || '')}</div>
                </div>
              </div>
              <div class="stack-sm" style="gap:8px;">
                ${!canAfford ? `
                  <div class="row-between t-xs muted fw-600">
                    <span>Te faltan ${r.cost - kid.stars} ⭐</span>
                    <span class="tabular">${pct}%</span>
                  </div>
                  <div class="progress-track" style="height:8px;">
                    <div class="progress-fill" style="width:${pct}%;background:${accent};"></div>
                  </div>
                ` : ''}
                <button data-action="redeem-reward" data-kid="${kidId}" data-reward="${r.id}" ${!canAfford ? 'disabled' : ''}
                  class="btn btn-full ${canAfford ? 'btn-primary' : 'btn-secondary'}" style="${!canAfford ? 'opacity:0.6;' : ''}">
                  ${canAfford ? '🎉 ¡Lo quiero!' : 'Sigue ganando ⭐'}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <section class="card stack-sm">
        <h3 class="t-base fw-800" style="margin:0;">🎟️ Mis vales listos para usar</h3>
        ${myVouchers.length === 0 ? `
          <div class="surface-bg t-xs muted text-center" style="padding:22px;border-style:dashed;">
            Todavía no tienes vales guardados. ¡Cuando juntes estrellas, elige tu premio arriba!
          </div>
        ` : `
          <div class="grid-2">
            ${myVouchers.map((v) => `
              <div class="voucher-card">
                <div class="row min-w-0">
                  <span style="font-size:28px;" class="shrink-0">${v.icon}</span>
                  <div class="min-w-0">
                    <div class="t-sm fw-800 truncate">${escapeHtml(v.title)}</div>
                    <div class="t-xs muted">Enséñalo a papá o mamá</div>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </section>
    </div>
  `;
}

// ---------- Parents Profile ----------
function renderParentsPinGate() {
  return `
    <div class="stack-md">
      ${renderProfileSwitcherBar()}
      <div class="card stack-md text-center" style="max-width:360px;margin:16px auto;">
        <div class="avatar-md parents-soft" style="margin:0 auto;color:var(--parents);padding:10px;">
          ${AVATARS.parents.svg}
        </div>
        <div>
          <h2 class="t-xl fw-800" style="margin:0;">Perfil de Papás</h2>
          <p class="t-xs muted" style="margin:4px 0 0;">Introduce el PIN (inicial: <strong>1234</strong>)</p>
        </div>
        <div class="pin-dots">
          ${[0, 1, 2, 3].map((i) => `<div class="pin-dot ${ui.pinInput.length > i ? 'filled' : (ui.pinError ? 'err' : '')}"></div>`).join('')}
        </div>
        ${ui.pinError ? `<div class="t-xs fw-700" style="color:var(--error);">PIN incorrecto</div>` : ''}
        <div class="pin-grid">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Borrar', '0', 'OK'].map((k) => `
            <button data-action="pin-key" data-key="${k}" class="pin-key">${k}</button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderWeeklyChartSVG() {
  const todayBen = getKidDayStats(state, 'ben').done;
  const todayEmma = getKidDayStats(state, 'emma').done;
  const days = [
    ...(state.history || []).slice(-6),
    { date: getLocalDateKey(0), ben: todayBen, emma: todayEmma, isToday: true }
  ];
  const maxVal = Math.max(10, ...days.map((d) => Math.max(d.ben || 0, d.emma || 0)));
  const width = 560;
  const height = 190;
  const padL = 30;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const groupW = plotW / Math.max(1, days.length);
  const barW = Math.min(22, groupW * 0.28);

  const dayLabel = (dateStr, isToday) => {
    if (isToday) return 'Hoy';
    const parts = String(dateStr).split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2]);
    const w = dt.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '');
    return w.charAt(0).toUpperCase() + w.slice(1);
  };

  return `
    <div style="width:100%;overflow-x:auto;">
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;min-width:320px;height:auto;" role="img" aria-label="Acciones completadas">
        ${[0, Math.round(maxVal / 2), maxVal].map((v) => {
          const y = padT + plotH - (v / maxVal) * plotH;
          return `
            <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="var(--border)" stroke-dasharray="${v === 0 ? '' : '3 4'}" />
            <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="12" fill="var(--muted)">${v}</text>
          `;
        }).join('')}
        ${days.map((d, idx) => {
          const cx = padL + idx * groupW + groupW / 2;
          const hBen = ((d.ben || 0) / maxVal) * plotH;
          const hEmma = ((d.emma || 0) / maxVal) * plotH;
          return `
            <g>
              <rect x="${cx - barW - 2}" y="${padT + plotH - hBen}" width="${barW}" height="${Math.max(2, hBen)}" rx="5" fill="var(--ben)" />
              <rect x="${cx + 2}" y="${padT + plotH - hEmma}" width="${barW}" height="${Math.max(2, hEmma)}" rx="5" fill="var(--emma)" />
              <text x="${cx}" y="${height - 10}" text-anchor="middle" font-size="12" font-weight="${d.isToday ? '700' : '500'}" fill="${d.isToday ? 'var(--fg)' : 'var(--muted)'}">
                ${dayLabel(d.date, d.isToday)}
              </text>
            </g>
          `;
        }).join('')}
      </svg>
    </div>
  `;
}

function renderParentsView() {
  if (state.pinRequired && !ui.parentUnlocked) return renderParentsPinGate();

  const ben = state.kids.ben;
  const emma = state.kids.emma;
  const pendingTotal = getKidDayStats(state, 'ben').pending + getKidDayStats(state, 'emma').pending;
  const isNewCalendarDay = state.todayDate !== getLocalDateKey(0);
  const filteredMissions = state.missions.filter((m) => m.momentId === ui.parentMomentFilter);

  return `
    <div class="stack-md">
      ${renderProfileSwitcherBar()}

      <!-- Parents Banner -->
      <section class="card parents-soft row-between">
        <div class="row">
          <div style="width:48px;height:48px;border-radius:14px;background:var(--card);border:1px solid var(--border);padding:6px;color:var(--parents);" class="shrink-0">
            ${AVATARS.parents.svg}
          </div>
          <div>
            <h1 class="t-xl fw-800" style="margin:0;">Perfil de Papás</h1>
            <div class="t-xs muted">${escapeHtml(ui.user?.email || '')} · ${formatSpanishDate()}</div>
          </div>
        </div>
        <div class="row">
          <button data-action="new-day" class="btn btn-primary">🌅 Empezar nuevo día</button>
          ${state.pinRequired ? `<button data-action="lock-parents" class="btn btn-outline">🔒 Bloquear</button>` : ''}
        </div>
      </section>

      ${isNewCalendarDay ? `
        <div class="card-sm primary-soft row-between">
          <span class="t-xs fw-700">☀️ Ha cambiado el día desde el último reinicio (${escapeHtml(state.todayDate)}).</span>
          <button data-action="new-day" class="btn btn-primary" style="padding:6px 12px;font-size:12px;">Reiniciar para hoy</button>
        </div>
      ` : ''}

      <!-- Sub-tabs -->
      <nav class="tab-bar">
        ${[
          { id: 'overview', label: 'Hoy y Bonos', icon: '📋' },
          { id: 'missions', label: 'Rutinas (6 momentos)', icon: '✏️' },
          { id: 'rewards', label: 'Premios', icon: '🎁' },
          { id: 'progress', label: 'Semana', icon: '📊' },
          { id: 'settings', label: 'Ajustes', icon: '⚙️' }
        ].map((t) => `
          <button data-action="parent-tab" data-tab="${t.id}" class="tab-btn ${ui.parentTab === t.id ? 'active' : ''}">
            <span>${t.icon}</span><span>${t.label}</span>
          </button>
        `).join('')}
      </nav>

      ${ui.parentTab === 'overview' ? `
        <div class="stack-md">
          ${pendingTotal > 0 ? `
            <div class="card-sm warning-soft row-between">
              <span class="t-sm fw-700">⏳ Hay ${pendingTotal} acciones esperando visto bueno.</span>
              <button data-action="approve-all" class="btn btn-success">✓ Aprobar todas</button>
            </div>
          ` : ''}

          <section class="card stack-md">
            <div class="row-between">
              <div>
                <h2 class="t-base fw-800" style="margin:0;">📋 Panel en directo de los 6 momentos</h2>
                <div class="t-xs muted">Cualquier cambio se sincroniza al segundo en todos los móviles y tablets</div>
              </div>
              <div class="row">
                <span class="pill ben-badge">${escapeHtml(ben.name)}: ⭐ ${ben.stars}</span>
                <span class="pill emma-badge">${escapeHtml(emma.name)}: ⭐ ${emma.stars}</span>
              </div>
            </div>

            <div class="stack-sm">
              ${MOMENTS.map((m, idx) => {
                const benList = getMissionsForKidAndMoment(state, 'ben', m.id);
                const emmaList = getMissionsForKidAndMoment(state, 'emma', m.id);
                const benSt = getMomentStats(state, 'ben', m.id);
                const emmaSt = getMomentStats(state, 'emma', m.id);
                const isNow = detectCurrentMomentId() === m.id;
                return `
                  <details class="moment-acc ${isNow ? 'now' : ''}" ${isNow ? 'open' : ''}>
                    <summary>
                      <div class="row">
                        <span class="t-lg">${m.icon}</span>
                        <span class="t-sm fw-800">${idx + 1}. ${m.label}</span>
                        ${isNow ? `<span class="pill primary-soft">Ahora</span>` : ''}
                      </div>
                      <div class="row tabular">
                        <span class="pill ${benSt.complete ? 'success-badge' : 'ben-badge'}">${escapeHtml(ben.name)} ${benSt.done}/${benSt.total}</span>
                        <span class="pill ${emmaSt.complete ? 'success-badge' : 'emma-badge'}">${escapeHtml(emma.name)} ${emmaSt.done}/${emmaSt.total}</span>
                      </div>
                    </summary>
                    <div class="acc-body grid-2">
                      ${[
                        { id: 'ben', name: ben.name, list: benList, badge: 'ben-badge' },
                        { id: 'emma', name: emma.name, list: emmaList, badge: 'emma-badge' }
                      ].map((col) => `
                        <div class="stack-sm" style="gap:6px;">
                          <div><span class="pill ${col.badge}">${escapeHtml(col.name)}</span></div>
                          ${col.list.map((task) => {
                            const st = state.dailyProgress?.[col.id]?.[task.id];
                            const done = st === 'done';
                            const pend = st === 'pending';
                            return `
                              <button data-action="parent-toggle-mission" data-kid="${col.id}" data-mission="${task.id}"
                                class="card-sm row-between ${done ? 'success-soft' : (pend ? 'warning-soft' : '')}" style="text-align:left;padding:9px 12px;">
                                <span class="t-xs fw-700 truncate ${done ? 'strike' : ''}">${task.icon} ${escapeHtml(task.title)}</span>
                                <span class="t-xs fw-700 shrink-0">${done ? '✅' : (pend ? '⏳ Aprobar' : `+${task.stars}⭐`)}</span>
                              </button>
                            `;
                          }).join('')}
                        </div>
                      `).join('')}
                    </div>
                  </details>
                `;
              }).join('')}
            </div>
          </section>

          <div class="grid-2">
            <!-- Quick Bonus -->
            <section class="card stack-sm">
              <h3 class="t-sm fw-800" style="margin:0;">🌟 Estrellas extra rápidas</h3>
              ${QUICK_BONUSES.map((b, i) => `
                <div class="surface-bg row-between" style="padding:8px 10px;">
                  <span class="t-xs fw-600 truncate">${b.icon} ${b.label} <strong>(+${b.stars}⭐)</strong></span>
                  <div class="row shrink-0" style="gap:5px;">
                    <button data-action="quick-bonus" data-idx="${i}" data-target="ben" class="pill ben-badge">${escapeHtml(ben.name)}</button>
                    <button data-action="quick-bonus" data-idx="${i}" data-target="emma" class="pill emma-badge">${escapeHtml(emma.name)}</button>
                  </div>
                </div>
              `).join('')}
              <form id="bonus-form" class="stack-sm divider-top">
                <div class="row" style="gap:8px;">
                  <select name="target" class="select flex-1">
                    <option value="ben">${escapeHtml(ben.name)}</option>
                    <option value="emma">${escapeHtml(emma.name)}</option>
                    <option value="both">Ambos</option>
                  </select>
                  <select name="stars" class="select" style="width:92px;">
                    <option value="1">+1 ⭐</option>
                    <option value="2" selected>+2 ⭐</option>
                    <option value="3">+3 ⭐</option>
                    <option value="-1">-1 ⭐</option>
                  </select>
                </div>
                <div class="row" style="gap:8px;">
                  <input name="reason" type="text" required placeholder="Motivo personalizado..." class="input flex-1" />
                  <button type="submit" class="btn btn-primary shrink-0">Dar</button>
                </div>
              </form>
            </section>

            <!-- Vouchers -->
            <section class="card stack-sm">
              <div class="row-between">
                <h3 class="t-sm fw-800" style="margin:0;">🎟️ Vales canjeados pendientes</h3>
                <span class="pill btn-secondary tabular">${state.vouchers.filter((v) => !v.used).length}</span>
              </div>
              ${state.vouchers.filter((v) => !v.used).length === 0 ? `
                <div class="surface-bg t-xs muted text-center" style="padding:26px;border-style:dashed;">
                  No hay vales pendientes por entregar.
                </div>
              ` : state.vouchers.filter((v) => !v.used).map((v) => {
                const who = v.kidId === 'both' ? 'Ambos' : state.kids[v.kidId]?.name;
                const bCls = v.kidId === 'ben' ? 'ben-badge' : (v.kidId === 'emma' ? 'emma-badge' : 'primary-soft');
                return `
                  <div class="voucher-card">
                    <div class="row min-w-0">
                      <span class="t-xl shrink-0">${v.icon}</span>
                      <div class="min-w-0">
                        <div class="t-sm fw-700 truncate">${escapeHtml(v.title)}</div>
                        <span class="pill ${bCls}">${escapeHtml(who)}</span>
                      </div>
                    </div>
                    <button data-action="toggle-voucher" data-voucher="${v.id}" class="btn btn-secondary shrink-0">✓ Usado</button>
                  </div>
                `;
              }).join('')}
            </section>
          </div>
        </div>
      ` : ''}

      ${ui.parentTab === 'missions' ? `
        <div class="stack-md">
          <div class="scroll-strip">
            ${MOMENTS.map((m, idx) => `
              <button data-action="parent-moment-filter" data-moment="${m.id}"
                class="btn ${ui.parentMomentFilter === m.id ? 'btn-primary' : 'btn-outline'}" style="white-space:nowrap;">
                ${m.icon} ${idx + 1}. ${m.shortLabel}
              </button>
            `).join('')}
          </div>

          <div class="grid-editor">
            <section class="card stack-sm">
              <h3 class="t-sm fw-800" style="margin:0;">➕ Añadir acción</h3>
              <form id="add-mission-form" class="stack-sm">
                <div>
                  <label class="label">Momento del día</label>
                  <select name="momentId" class="select">
                    ${MOMENTS.map((m, idx) => `<option value="${m.id}" ${m.id === ui.parentMomentFilter ? 'selected' : ''}>${idx + 1}. ${m.icon} ${m.label}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="label">¿Qué tiene que hacer?</label>
                  <input name="title" type="text" required placeholder="Ej. Colgar el abrigo en su percha" class="input" />
                </div>
                <div class="row" style="gap:8px;">
                  <div class="flex-1">
                    <label class="label">Estrellas</label>
                    <input name="stars" type="number" min="1" max="5" value="2" class="input tabular" />
                  </div>
                  <div class="flex-1">
                    <label class="label">Reloj (m)</label>
                    <input name="timerMin" type="number" min="0" max="30" value="3" class="input tabular" />
                  </div>
                  <div class="flex-1">
                    <label class="label">Para</label>
                    <select name="assignedTo" class="select">
                      <option value="both">Ambos</option>
                      <option value="ben">${escapeHtml(ben.name)}</option>
                      <option value="emma">${escapeHtml(emma.name)}</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label class="label">Pictograma</label>
                  <div class="icon-picker">
                    ${MISSION_ICONS.map((ic) => `
                      <button type="button" data-action="pick-mission-icon" data-icon="${ic}" class="icon-opt ${ui.selectedMissionIcon === ic ? 'active' : ''}">${ic}</button>
                    `).join('')}
                  </div>
                </div>
                <button type="submit" class="btn btn-primary btn-full">Añadir acción</button>
              </form>
            </section>

            <section class="card stack-sm">
              <h3 class="t-sm fw-800" style="margin:0;">
                ${MOMENTS.find((m) => m.id === ui.parentMomentFilter)?.icon || ''} ${MOMENTS.find((m) => m.id === ui.parentMomentFilter)?.label || ''}
              </h3>
              ${filteredMissions.length === 0 ? `<div class="t-xs muted text-center" style="padding:20px;">Sin acciones en este momento.</div>` : filteredMissions.map((m) => {
                const who = m.assignedTo === 'both' ? 'Ambos' : state.kids[m.assignedTo]?.name;
                return `
                  <div class="surface-bg row-between" style="padding:10px 12px;${!m.active ? 'opacity:0.5;' : ''}">
                    <div class="row min-w-0">
                      <span class="t-xl shrink-0">${m.icon}</span>
                      <div class="min-w-0">
                        <div class="t-sm fw-700 truncate">${escapeHtml(m.title)}</div>
                        <div class="t-xs muted">+${m.stars} ⭐ · ${escapeHtml(who)} ${m.timerMin > 0 ? `· ⏱️ ${m.timerMin}m` : ''}</div>
                      </div>
                    </div>
                    <div class="row shrink-0" style="gap:6px;">
                      <button data-action="toggle-mission-active" data-mission="${m.id}" class="btn btn-outline" style="padding:6px 10px;font-size:12px;">
                        ${m.active ? 'Activa' : 'Pausada'}
                      </button>
                      <button data-action="delete-mission" data-mission="${m.id}" class="btn btn-icon btn-danger" title="Eliminar">🗑️</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </section>
          </div>
        </div>
      ` : ''}

      ${ui.parentTab === 'rewards' ? `
        <div class="stack-md">
          <section class="card stack-sm">
            <h3 class="t-sm fw-800" style="margin:0;">🤝 Premio del reto en equipo</h3>
            <form id="family-goal-form" class="row-wrap" style="align-items:flex-end;">
              <div class="flex-1" style="min-width:180px;">
                <label class="label">Premio compartido</label>
                <input name="title" type="text" required value="${escapeHtml(state.familyGoal.title)}" class="input" />
              </div>
              <div style="width:95px;">
                <label class="label">Meta ⭐</label>
                <input name="target" type="number" min="10" max="200" required value="${state.familyGoal.target}" class="input tabular" />
              </div>
              <div style="width:74px;">
                <label class="label">Icono</label>
                <select name="icon" class="select">
                  ${['🍦', '🍿', '🏞️', '🎢', '🍕', '🏖️', '🥞', '🎬', '🚲'].map((ic) => `<option value="${ic}" ${state.familyGoal.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}
                </select>
              </div>
              <button type="submit" class="btn btn-primary">Guardar</button>
            </form>
          </section>

          <div class="grid-editor">
            <section class="card stack-sm">
              <h3 class="t-sm fw-800" style="margin:0;">➕ Añadir premio</h3>
              <form id="add-reward-form" class="stack-sm">
                <div>
                  <label class="label">Premio</label>
                  <input name="title" type="text" required placeholder="Ej. Elegir el postre" class="input" />
                </div>
                <div>
                  <label class="label">Detalle breve</label>
                  <input name="desc" type="text" placeholder="Ej. Fruta con chocolate o yogur especial" class="input" />
                </div>
                <div>
                  <label class="label">Estrellas necesarias</label>
                  <input name="cost" type="number" min="3" max="100" value="10" required class="input tabular" />
                </div>
                <div>
                  <label class="label">Icono</label>
                  <div class="icon-picker">
                    ${REWARD_ICONS.map((ic) => `
                      <button type="button" data-action="pick-reward-icon" data-icon="${ic}" class="icon-opt ${ui.selectedRewardIcon === ic ? 'active' : ''}">${ic}</button>
                    `).join('')}
                  </div>
                </div>
                <button type="submit" class="btn btn-primary btn-full">Añadir premio</button>
              </form>
            </section>

            <section class="card stack-sm">
              <h3 class="t-sm fw-800" style="margin:0;">Premios activos (${state.rewards.length})</h3>
              ${state.rewards.map((r) => `
                <div class="surface-bg row-between" style="padding:10px 12px;">
                  <div class="row min-w-0">
                    <span class="t-xl shrink-0">${r.icon}</span>
                    <div class="min-w-0">
                      <div class="t-sm fw-700 truncate">${escapeHtml(r.title)}</div>
                      <div class="t-xs muted truncate">${r.cost} ⭐ · ${escapeHtml(r.desc || '')}</div>
                    </div>
                  </div>
                  <button data-action="delete-reward" data-reward="${r.id}" class="btn btn-icon btn-danger" title="Eliminar">🗑️</button>
                </div>
              `).join('')}
            </section>
          </div>
        </div>
      ` : ''}

      ${ui.parentTab === 'progress' ? `
        <div class="stack-md">
          <section class="card stack-sm">
            <div class="row-between">
              <div>
                <h3 class="t-base fw-800" style="margin:0;">📊 Últimos 7 días</h3>
                <div class="t-xs muted">Acciones completadas por día</div>
              </div>
              <div class="row t-xs fw-700">
                <span class="row" style="gap:5px;"><span style="width:11px;height:11px;border-radius:3px;background:var(--ben);display:inline-block;"></span>${escapeHtml(ben.name)}</span>
                <span class="row" style="gap:5px;"><span style="width:11px;height:11px;border-radius:3px;background:var(--emma);display:inline-block;"></span>${escapeHtml(emma.name)}</span>
              </div>
            </div>
            ${renderWeeklyChartSVG()}
          </section>

          <section class="card stack-sm">
            <h3 class="t-sm fw-800" style="margin:0;">📝 Actividad reciente</h3>
            <div class="list-div">
              ${(state.activityLog || []).slice(0, 12).map((item) => `
                <div class="row-between" style="padding:9px 0;">
                  <div class="row min-w-0">
                    <span>${item.icon}</span>
                    <span class="t-xs fw-600 truncate">${escapeHtml(item.text)}</span>
                  </div>
                  <span class="t-xs muted tabular shrink-0">${escapeHtml(item.time)}</span>
                </div>
              `).join('')}
            </div>
          </section>
        </div>
      ` : ''}

      ${ui.parentTab === 'settings' ? `
        <div class="grid-2">
          ${['ben', 'emma'].map((kidId) => {
            const k = state.kids[kidId];
            const color = kidId === 'ben' ? 'var(--ben)' : 'var(--emma)';
            return `
              <section class="card stack-sm">
                <h3 class="t-sm fw-800" style="margin:0;">Perfil de ${escapeHtml(k.name)} (${k.age} años)</h3>
                <div class="row" style="gap:8px;">
                  <div class="flex-1">
                    <label class="label">Nombre</label>
                    <input data-action="rename-kid" data-kid="${kidId}" type="text" value="${escapeHtml(k.name)}" class="input" />
                  </div>
                  <div style="width:82px;">
                    <label class="label">Edad</label>
                    <input data-action="set-age" data-kid="${kidId}" type="number" min="2" max="12" value="${k.age}" class="input tabular" />
                  </div>
                </div>
                <div>
                  <label class="label">Avatar</label>
                  <div class="avatar-grid">
                    ${['dino', 'astronaut', 'unicorn', 'cat', 'fox', 'bunny', 'bear'].map((av) => `
                      <button type="button" data-action="set-avatar" data-kid="${kidId}" data-avatar="${av}"
                        title="${AVATARS[av].label}" class="avatar-opt ${k.avatar === av ? 'active' : ''}" style="color:${color};">
                        <span class="avatar-opt-svg">${AVATARS[av].svg}</span>
                        <span class="avatar-opt-label">${AVATARS[av].label}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
              </section>
            `;
          }).join('')}

          <section class="card stack-sm" style="grid-column:1 / -1;">
            <h3 class="t-sm fw-800" style="margin:0;">Opciones, cuenta y copia de seguridad</h3>

            <label class="surface-bg row-between" style="padding:12px;cursor:pointer;">
              <div>
                <div class="t-sm fw-700">Requerir visto bueno de papás</div>
                <div class="t-xs muted">Las tareas que toquen Ben o Emma quedan pendientes hasta aprobarlas.</div>
              </div>
              <input type="checkbox" data-action="toggle-approval-mode" ${state.parentApprovalMode ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--primary);" />
            </label>

            <label class="surface-bg row-between" style="padding:12px;cursor:pointer;">
              <div>
                <div class="t-sm fw-700">Proteger perfil Papás con PIN</div>
                <div class="t-xs muted">Evita cambios accidentales en rutinas o estrellas.</div>
              </div>
              <input type="checkbox" data-action="toggle-pin-required" ${state.pinRequired ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--primary);" />
            </label>

            <form id="pin-change-form" class="row-wrap" style="align-items:flex-end;">
              <div class="flex-1" style="min-width:160px;">
                <label class="label">Cambiar PIN (4 dígitos)</label>
                <input name="newPin" type="text" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="Nuevo PIN (ej. 4321)" class="input" />
              </div>
              <button type="submit" class="btn btn-secondary">Actualizar PIN</button>
            </form>

            <div class="row-wrap divider-top">
              <button data-action="export-data" class="btn btn-outline">⬇️ Exportar copia (JSON)</button>
              <label class="btn btn-outline" style="cursor:pointer;">
                ⬆️ Importar copia
                <input type="file" accept="application/json" data-action="import-data" style="display:none;" />
              </label>
              <button data-action="logout" class="btn btn-danger" style="margin-left:auto;">Cerrar sesión (${escapeHtml(ui.user?.email || '')})</button>
            </div>
          </section>
        </div>
      ` : ''}
    </div>
  `;
}

// ---------- Main Render ----------
function render() {
  const app = document.getElementById('app');
  if (ui.authLoading || !ui.user || !isAuthorizedUser(ui.user)) {
    app.innerHTML = renderAuthScreen();
    return;
  }

  if (!state) {
    app.innerHTML = `
      <div class="auth-wrap">
        <div class="auth-card stack-md">
          <div style="font-size:42px;">${ui.syncError ? '🔐' : '☁️'}</div>
          <div class="t-lg fw-800">${ui.syncError ? 'Falta un último ajuste en Firebase' : 'Sincronizando con la familia...'}</div>
          <div class="t-sm muted">
            ${ui.syncError
              ? escapeHtml(ui.syncError)
              : `Conectado como ${escapeHtml(ui.user.email)}`}
          </div>
          ${ui.syncError ? `<button data-action="reload-page" class="btn btn-primary btn-full">Reintentar</button>` : ''}
          <button data-action="logout" class="btn btn-outline btn-full">Cerrar sesión</button>
        </div>
      </div>
    `;
    return;
  }

  if (ui.activeProfile === null) {
    app.innerHTML = renderProfilePicker();
  } else if (ui.activeProfile === 'ben' || ui.activeProfile === 'emma') {
    app.innerHTML = renderKidView(ui.activeProfile);
  } else {
    app.innerHTML = renderParentsView();
  }
}

// ---------- Event Listeners ----------
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const action = btn.dataset.action;

  if (action === 'login-google') {
    ui.authError = null;
    ui.authErrorCode = null;
    try {
      await signInWithGoogle();
    } catch (err) {
      ui.authErrorCode = err?.code || null;
      ui.authError = err?.message || 'Error al iniciar sesión con Google.';
      render();
    }
  } else if (action === 'logout') {
    await logoutUser();
  } else if (action === 'reload-page') {
    window.location.reload();
  } else if (action === 'install-pwa') {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      try {
        await deferredInstallPrompt.userChoice;
      } catch (_) {}
      deferredInstallPrompt = null;
      render();
    }
  } else if (action === 'toggle-theme') {
    toggleTheme();
  } else if (action === 'go-home') {
    ui.activeProfile = null;
    ui.pinInput = '';
    ui.pinError = false;
    render();
  } else if (action === 'enter-profile') {
    const prof = btn.dataset.profile;
    ui.activeProfile = prof;
    ui.kidViewMode = 'routine';
    ui.pinInput = '';
    ui.pinError = false;
    if (prof === 'ben' || prof === 'emma') ui.selectedMomentId = detectCurrentMomentId();
    render();
  } else if (action === 'toggle-sound') {
    mutateFamily((draft) => {
      draft.soundEnabled = !draft.soundEnabled;
      const enabled = draft.soundEnabled;
      return () => { if (enabled) playSound('complete'); };
    });
  } else if (action === 'toggle-voice') {
    mutateFamily((draft) => {
      draft.voiceEnabled = !draft.voiceEnabled;
      const enabled = draft.voiceEnabled;
      return () => showToast(enabled ? 'Lectura en voz alta activada' : 'Voz desactivada', enabled ? '🗣️' : '🤫');
    });
  } else if (action === 'kid-view-mode') {
    ui.kidViewMode = btn.dataset.mode;
    render();
  } else if (action === 'select-moment') {
    ui.selectedMomentId = btn.dataset.moment;
    render();
  } else if (action === 'jump-now-moment') {
    ui.selectedMomentId = detectCurrentMomentId();
    render();
  } else if (action === 'speak-moment') {
    const kid = state?.kids[btn.dataset.kid];
    const mom = MOMENTS.find((m) => m.id === btn.dataset.moment);
    const pendingTasks = getMissionsForKidAndMoment(state, btn.dataset.kid, btn.dataset.moment)
      .filter((t) => state.dailyProgress?.[btn.dataset.kid]?.[t.id] !== 'done');
    if (kid && mom) {
      if (pendingTasks.length === 0) {
        speakText(`¡Muy bien ${kid.name}! Ya has terminado todo en ${mom.label}.`);
      } else {
        speakText(`${kid.name}, ${mom.label}. Toca: ${pendingTasks.map((t) => t.title).join(', ')}.`);
      }
    }
  } else if (action === 'speak-mission') {
    const kid = state?.kids[btn.dataset.kid];
    const m = state?.missions.find((x) => x.id === btn.dataset.mission);
    if (kid && m) speakText(`${kid.name}: ${m.title}`);
  } else if (action === 'toggle-mission') {
    toggleMission(btn.dataset.kid, btn.dataset.mission, 0, false);
  } else if (action === 'parent-toggle-mission') {
    toggleMission(btn.dataset.kid, btn.dataset.mission, 0, true);
  } else if (action === 'open-timer') {
    openTimerModal(btn.dataset.kid, btn.dataset.mission);
  } else if (action === 'close-timer' || action === 'close-modal-backdrop') {
    closeTimerModal();
  } else if (action === 'timer-toggle') {
    toggleTimerRun();
  } else if (action === 'timer-reset') {
    resetTimer();
  } else if (action === 'timer-complete') {
    completeFromTimer();
  } else if (action === 'redeem-reward') {
    redeemReward(btn.dataset.kid, btn.dataset.reward);
  } else if (action === 'toggle-voucher') {
    toggleVoucherUsed(btn.dataset.voucher);
  } else if (action === 'claim-family-goal') {
    claimFamilyGoal();
  } else if (action === 'approve-all') {
    approveAllPending();
  } else if (action === 'pin-key') {
    const k = btn.dataset.key;
    ui.pinError = false;
    if (k === 'Borrar') {
      ui.pinInput = ui.pinInput.slice(0, -1);
    } else if (k === 'OK') {
      if (ui.pinInput === state.parentPin) {
        ui.parentUnlocked = true;
        ui.pinInput = '';
        playSound('complete');
      } else {
        ui.pinError = true;
        ui.pinInput = '';
        playSound('undo');
      }
    } else if (ui.pinInput.length < 4) {
      ui.pinInput += k;
      if (ui.pinInput.length === 4) {
        if (ui.pinInput === state.parentPin) {
          ui.parentUnlocked = true;
          ui.pinInput = '';
          playSound('complete');
        } else {
          ui.pinError = true;
          ui.pinInput = '';
          playSound('undo');
        }
      }
    }
    render();
  } else if (action === 'lock-parents') {
    ui.parentUnlocked = false;
    ui.pinInput = '';
    render();
  } else if (action === 'parent-tab') {
    ui.parentTab = btn.dataset.tab;
    render();
  } else if (action === 'parent-moment-filter') {
    ui.parentMomentFilter = btn.dataset.moment;
    render();
  } else if (action === 'new-day') {
    if (window.confirm('¿Empezar un nuevo día? Se guardará el progreso de hoy en la gráfica semanal y se limpiarán las casillas para empezar de cero.')) {
      startNewDay();
    }
  } else if (action === 'quick-bonus') {
    const b = QUICK_BONUSES[Number(btn.dataset.idx)];
    if (b) giveQuickBonus(btn.dataset.target, b.stars, b.label, b.icon);
  } else if (action === 'pick-mission-icon') {
    ui.selectedMissionIcon = btn.dataset.icon;
    render();
  } else if (action === 'pick-reward-icon') {
    ui.selectedRewardIcon = btn.dataset.icon;
    render();
  } else if (action === 'toggle-mission-active') {
    mutateFamily((draft) => {
      const m = draft.missions.find((x) => x.id === btn.dataset.mission);
      if (m) m.active = !m.active;
      return null;
    });
  } else if (action === 'delete-mission') {
    mutateFamily((draft) => {
      draft.missions = draft.missions.filter((x) => x.id !== btn.dataset.mission);
      return () => showToast('Acción eliminada', '🗑️');
    });
  } else if (action === 'delete-reward') {
    mutateFamily((draft) => {
      draft.rewards = draft.rewards.filter((x) => x.id !== btn.dataset.reward);
      return () => showToast('Premio eliminado', '🗑️');
    });
  } else if (action === 'set-avatar') {
    const av = btn.dataset.avatar;
    const kidId = btn.dataset.kid;
    if (AVATARS[av]) {
      mutateFamily((draft) => {
        draft.kids[kidId].avatar = av;
        return () => showToast(`Avatar de ${draft.kids[kidId].name} actualizado`, '✨');
      });
    }
  } else if (action === 'export-data') {
    if (!state) return;
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `consola_ben_emma_${getLocalDateKey(0)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Copia descargada', '⬇️');
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  const action = el.dataset.action;
  if (!action) return;

  if (action === 'toggle-approval-mode') {
    const checked = el.checked;
    mutateFamily((draft) => {
      draft.parentApprovalMode = checked;
      return () => showToast(checked ? 'Visto bueno activado' : 'Estrellas al instante activadas', '⚙️');
    });
  } else if (action === 'toggle-pin-required') {
    const checked = el.checked;
    mutateFamily((draft) => {
      draft.pinRequired = checked;
      return () => showToast(checked ? 'PIN activado' : 'PIN desactivado', '🔐');
    });
  } else if (action === 'rename-kid') {
    const val = el.value.trim();
    const kidId = el.dataset.kid;
    if (val) {
      mutateFamily((draft) => {
        draft.kids[kidId].name = val.slice(0, 18);
        return null;
      });
    }
  } else if (action === 'set-age') {
    const n = parseInt(el.value, 10);
    const kidId = el.dataset.kid;
    if (n >= 1 && n <= 16) {
      mutateFamily((draft) => {
        draft.kids[kidId].age = n;
        return null;
      });
    }
  } else if (action === 'import-data') {
    const file = el.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (parsed?.kids?.ben && parsed?.kids?.emma && Array.isArray(parsed.missions)) {
          mutateFamily((draft) => {
            Object.assign(draft, sanitizeFamilyDoc(parsed));
            return () => showToast('Copia restaurada y sincronizada', '✅');
          });
        } else {
          showToast('El archivo no es una copia válida', '⚠️');
        }
      } catch (_) {
        showToast('No se pudo leer el archivo JSON', '⚠️');
      }
    };
    reader.readAsText(file);
  }
});

document.addEventListener('submit', (e) => {
  const form = e.target;
  if (form.id === 'bonus-form') {
    e.preventDefault();
    const fd = new FormData(form);
    const target = String(fd.get('target') || 'ben');
    const stars = parseInt(fd.get('stars'), 10) || 0;
    const reason = String(fd.get('reason') || '').trim();
    if (!reason) return;
    giveQuickBonus(target, stars, reason, stars >= 0 ? '🌟' : '📝');
  } else if (form.id === 'family-goal-form') {
    e.preventDefault();
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const target = Math.max(10, parseInt(fd.get('target'), 10) || 30);
    const icon = String(fd.get('icon') || '🍦');
    if (!title) return;
    mutateFamily((draft) => {
      draft.familyGoal.title = title;
      draft.familyGoal.target = target;
      draft.familyGoal.icon = icon;
      return () => showToast('Reto familiar actualizado', icon);
    });
  } else if (form.id === 'add-mission-form') {
    e.preventDefault();
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    const momentId = String(fd.get('momentId') || ui.parentMomentFilter);
    if (!title) return;
    const icon = ui.selectedMissionIcon;
    mutateFamily((draft) => {
      draft.missions.push({
        id: 'm_' + Date.now(),
        momentId,
        title,
        icon,
        stars: Math.max(1, Math.min(5, parseInt(fd.get('stars'), 10) || 2)),
        timerMin: Math.max(0, Math.min(30, parseInt(fd.get('timerMin'), 10) || 0)),
        assignedTo: String(fd.get('assignedTo') || 'both'),
        active: true
      });
      ui.parentMomentFilter = momentId;
      return () => showToast(`Acción añadida: ${title}`, icon);
    });
  } else if (form.id === 'add-reward-form') {
    e.preventDefault();
    const fd = new FormData(form);
    const title = String(fd.get('title') || '').trim();
    if (!title) return;
    const icon = ui.selectedRewardIcon;
    mutateFamily((draft) => {
      draft.rewards.push({
        id: 'r_' + Date.now(),
        title,
        desc: String(fd.get('desc') || '').trim(),
        cost: Math.max(3, Math.min(100, parseInt(fd.get('cost'), 10) || 10)),
        icon
      });
      return () => showToast(`Premio añadido: ${title}`, icon);
    });
  } else if (form.id === 'pin-change-form') {
    e.preventDefault();
    const fd = new FormData(form);
    const newPin = String(fd.get('newPin') || '').trim();
    if (/^\d{4}$/.test(newPin)) {
      mutateFamily((draft) => {
        draft.parentPin = newPin;
        return () => showToast('PIN actualizado', '🔐');
      });
    } else {
      showToast('El PIN debe tener exactamente 4 números', '⚠️');
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.timer) closeTimerModal();
});

render();
