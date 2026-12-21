export const MOMENTS = [
  {
    id: 'before_leaving',
    label: 'Antes de irnos por la mañana',
    shortLabel: 'Mañana',
    icon: '🌅',
    sticker: '☀️',
    hint: '¡Listos para salir!',
    startHour: 6,
    endHour: 11
  },
  {
    id: 'before_lunch',
    label: 'Antes de comer',
    shortLabel: 'Antes de comer',
    icon: '🍽️',
    sticker: '🧼',
    hint: 'Manos limpias y mesa lista',
    startHour: 11,
    endHour: 14
  },
  {
    id: 'after_lunch',
    label: 'Al acabar de comer',
    shortLabel: 'Tras comer',
    icon: '🥣',
    sticker: '✨',
    hint: 'Cada cosa en su sitio',
    startHour: 14,
    endHour: 17
  },
  {
    id: 'before_dinner',
    label: 'Antes de cenar',
    shortLabel: 'Antes de cenar',
    icon: '🌆',
    sticker: '🛁',
    hint: 'Juguetes recogidos y pijama',
    startHour: 17,
    endHour: 20
  },
  {
    id: 'after_dinner',
    label: 'Después de cenar',
    shortLabel: 'Tras cenar',
    icon: '🫧',
    sticker: '🪥',
    hint: 'Dientes brillantes',
    startHour: 20,
    endHour: 21
  },
  {
    id: 'before_bed',
    label: 'Antes de ir a dormir',
    shortLabel: 'A dormir',
    icon: '🌙',
    sticker: '⭐',
    hint: 'Cuento, besos y a descansar',
    startHour: 21,
    endHour: 24
  }
];

export const AVATARS = {
  dino: {
    label: 'Dinosaurio',
    svg: `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.14"/>
      <path d="M23 16 L27 10 L31 16 L35 11 L39 17 L43 14 L43 22 L22 22 Z" fill="#2A9D8F"/>
      <ellipse cx="32" cy="36" rx="18" ry="15" fill="#43B581"/>
      <ellipse cx="32" cy="43" rx="11" ry="7" fill="#D8F3DC"/>
      <circle cx="25" cy="33" r="2.7" fill="#1F2937"/>
      <circle cx="39" cy="33" r="2.7" fill="#1F2937"/>
      <circle cx="25.9" cy="32.1" r="0.9" fill="#FFFFFF"/>
      <circle cx="39.9" cy="32.1" r="0.9" fill="#FFFFFF"/>
      <path d="M25.5 41 Q32 46 38.5 41" fill="none" stroke="#1B4332" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="20.5" cy="37.5" r="2.2" fill="#F4A261" opacity="0.55"/>
      <circle cx="43.5" cy="37.5" r="2.2" fill="#F4A261" opacity="0.55"/>
    </svg>`
  },
  unicorn: {
    label: 'Unicornio',
    svg: `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.14"/>
      <!-- Ears -->
      <path d="M18 19 L25 25 L17 29 Z" fill="#FFFDF9" stroke="#E2D5E8" stroke-width="1.4"/>
      <path d="M46 19 L39 25 L47 29 Z" fill="#FFFDF9" stroke="#E2D5E8" stroke-width="1.4"/>
      <path d="M19.5 21.5 L23.5 25 L19 27 Z" fill="#F9A8D4"/>
      <path d="M44.5 21.5 L40.5 25 L45 27 Z" fill="#F9A8D4"/>
      <!-- Golden Horn -->
      <polygon points="32,7 27.5,24 36.5,24" fill="#FBBF24" stroke="#D97706" stroke-width="1.2" stroke-linejoin="round"/>
      <line x1="29.3" y1="18.5" x2="34.8" y2="17" stroke="#FEF3C7" stroke-width="1.5" stroke-linecap="round"/>
      <line x1="30.4" y1="14" x2="33.8" y2="13" stroke="#FEF3C7" stroke-width="1.4" stroke-linecap="round"/>
      <!-- Pastel Mane -->
      <path d="M21 25 Q25 18 31 23 Q37 18 43 25 Q39 28 32 27 Q25 28 21 25 Z" fill="#F472B6"/>
      <path d="M24 25 Q29 20 34 25 Q38 22 41 26 Q35 28 24 25 Z" fill="#A78BFA"/>
      <!-- Face -->
      <ellipse cx="32" cy="38" rx="17" ry="14" fill="#FFFDF9" stroke="#E2D5E8" stroke-width="1.4"/>
      <!-- Muzzle -->
      <ellipse cx="32" cy="44" rx="10" ry="6.2" fill="#FCE7F3"/>
      <!-- Eyes -->
      <circle cx="25" cy="35" r="2.6" fill="#1F2937"/>
      <circle cx="39" cy="35" r="2.6" fill="#1F2937"/>
      <circle cx="25.9" cy="34.1" r="0.9" fill="#FFFFFF"/>
      <circle cx="39.9" cy="34.1" r="0.9" fill="#FFFFFF"/>
      <!-- Cheeks -->
      <circle cx="20.2" cy="39.5" r="2.3" fill="#F9A8D4" opacity="0.65"/>
      <circle cx="43.8" cy="39.5" r="2.3" fill="#F9A8D4" opacity="0.65"/>
      <!-- Nostrils & Smile -->
      <circle cx="29" cy="43" r="1" fill="#EC4899" opacity="0.7"/>
      <circle cx="35" cy="43" r="1" fill="#EC4899" opacity="0.7"/>
      <path d="M28.5 46.2 Q32 48.8 35.5 46.2" fill="none" stroke="#9D174D" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`
  },
  fox: {
    label: 'Zorro',
    svg: `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.14"/>
      <path d="M16 14 L26 24 L15 30 Z" fill="#EA6A32"/>
      <path d="M48 14 L38 24 L49 30 Z" fill="#EA6A32"/>
      <path d="M18 18 L24 24 L18 27 Z" fill="#FDE6D8"/>
      <path d="M46 18 L40 24 L46 27 Z" fill="#FDE6D8"/>
      <ellipse cx="32" cy="36" rx="18" ry="15" fill="#F27D42"/>
      <path d="M15 37 Q23 49 32 49 Q41 49 49 37 Q40 34 32 41 Q24 34 15 37 Z" fill="#FFF7F2"/>
      <circle cx="25" cy="34" r="2.6" fill="#1F2937"/>
      <circle cx="39" cy="34" r="2.6" fill="#1F2937"/>
      <circle cx="25.9" cy="33.1" r="0.9" fill="#FFFFFF"/>
      <circle cx="39.9" cy="33.1" r="0.9" fill="#FFFFFF"/>
      <ellipse cx="32" cy="40" rx="3.2" ry="2.2" fill="#1F2937"/>
      <path d="M28.5 44.2 Q32 46.8 35.5 44.2" fill="none" stroke="#1F2937" stroke-width="1.9" stroke-linecap="round"/>
    </svg>`
  },
  cat: {
    label: 'Gatita',
    svg: `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.14"/>
      <path d="M17 15 L27 23 L16 31 Z" fill="#F4A261"/>
      <path d="M47 15 L37 23 L48 31 Z" fill="#F4A261"/>
      <path d="M19 19 L25 24 L19 28 Z" fill="#FAD2C3"/>
      <path d="M45 19 L39 24 L45 28 Z" fill="#FAD2C3"/>
      <ellipse cx="32" cy="36" rx="18" ry="15" fill="#F6B27A"/>
      <ellipse cx="32" cy="41" rx="9.5" ry="7.2" fill="#FFF7F0"/>
      <circle cx="25" cy="34" r="2.6" fill="#1F2937"/>
      <circle cx="39" cy="34" r="2.6" fill="#1F2937"/>
      <circle cx="25.9" cy="33.1" r="0.9" fill="#FFFFFF"/>
      <circle cx="39.9" cy="33.1" r="0.9" fill="#FFFFFF"/>
      <polygon points="32,40.8 29.4,38 34.6,38" fill="#E76F51"/>
      <path d="M28.5 43.2 Q32 45.8 35.5 43.2" fill="none" stroke="#1F2937" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M15 38 L22 39 M15 42 L22 41.5 M49 38 L42 39 M49 42 L42 41.5" stroke="#B5653B" stroke-width="1.5" stroke-linecap="round"/>
    </svg>`
  },
  bunny: {
    label: 'Conejito',
    svg: `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.14"/>
      <ellipse cx="24" cy="18" rx="5" ry="12" fill="#F8EDE3" stroke="#D8C3B0" stroke-width="1.5"/>
      <ellipse cx="40" cy="18" rx="5" ry="12" fill="#F8EDE3" stroke="#D8C3B0" stroke-width="1.5"/>
      <ellipse cx="24" cy="18.5" rx="2.4" ry="8" fill="#F6C1C1"/>
      <ellipse cx="40" cy="18.5" rx="2.4" ry="8" fill="#F6C1C1"/>
      <ellipse cx="32" cy="38" rx="17" ry="14" fill="#FFF8F2" stroke="#D8C3B0" stroke-width="1.5"/>
      <circle cx="25.5" cy="36" r="2.5" fill="#1F2937"/>
      <circle cx="38.5" cy="36" r="2.5" fill="#1F2937"/>
      <circle cx="26.3" cy="35.1" r="0.85" fill="#FFFFFF"/>
      <circle cx="39.3" cy="35.1" r="0.85" fill="#FFFFFF"/>
      <ellipse cx="32" cy="40.5" rx="2.5" ry="1.8" fill="#F28482"/>
      <path d="M29 43.5 Q32 46 35 43.5" fill="none" stroke="#1F2937" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="21" cy="40" r="2.3" fill="#F6BD60" opacity="0.45"/>
      <circle cx="43" cy="40" r="2.3" fill="#F6BD60" opacity="0.45"/>
    </svg>`
  },
  bear: {
    label: 'Osito',
    svg: `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.14"/>
      <circle cx="18" cy="22" r="7" fill="#A47148"/>
      <circle cx="46" cy="22" r="7" fill="#A47148"/>
      <circle cx="18" cy="22" r="3.8" fill="#E6CCB2"/>
      <circle cx="46" cy="22" r="3.8" fill="#E6CCB2"/>
      <ellipse cx="32" cy="36" rx="18" ry="15.5" fill="#B07D56"/>
      <ellipse cx="32" cy="41.5" rx="9" ry="6.8" fill="#EDE0D4"/>
      <circle cx="25" cy="33.5" r="2.6" fill="#1F2937"/>
      <circle cx="39" cy="33.5" r="2.6" fill="#1F2937"/>
      <circle cx="25.9" cy="32.6" r="0.9" fill="#FFFFFF"/>
      <circle cx="39.9" cy="32.6" r="0.9" fill="#FFFFFF"/>
      <ellipse cx="32" cy="39.5" rx="3.2" ry="2.2" fill="#3D2618"/>
      <path d="M28.5 43.5 Q32 46 35.5 43.5" fill="none" stroke="#3D2618" stroke-width="1.9" stroke-linecap="round"/>
    </svg>`
  },
  astronaut: {
    label: 'Astronauta',
    svg: `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.14"/>
      <circle cx="32" cy="35" r="18.5" fill="#E5EDF5" stroke="#94A3B8" stroke-width="2"/>
      <rect x="19" y="24" width="26" height="19" rx="9" fill="#1E293B"/>
      <path d="M23 28 Q28 25 34 27" fill="none" stroke="#60A5FA" stroke-width="2.2" stroke-linecap="round" opacity="0.8"/>
      <circle cx="26.5" cy="34" r="2.4" fill="#F8FAFC"/>
      <circle cx="37.5" cy="34" r="2.4" fill="#F8FAFC"/>
      <path d="M28.5 38.5 Q32 41 35.5 38.5" fill="none" stroke="#38BDF8" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="32" cy="13" r="3" fill="#F59E0B"/>
      <line x1="32" y1="15" x2="32" y2="19" stroke="#94A3B8" stroke-width="2"/>
    </svg>`
  },
  parents: {
    label: 'Papás',
    svg: `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="currentColor" opacity="0.14"/>
      <path d="M16 33 L32 18 L48 33" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M21 31 V47 H43 V31" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>
      <path d="M32 39 C32 39 26.5 35.5 26.5 32.5 C26.5 30.8 27.8 29.5 29.4 29.5 C30.5 29.5 31.4 30.2 32 31.1 C32.6 30.2 33.5 29.5 34.6 29.5 C36.2 29.5 37.5 30.8 37.5 32.5 C37.5 35.5 32 39 32 39 Z" fill="#E76F51"/>
    </svg>`
  }
};

export const MISSION_ICONS = ['🚽', '👕', '🪥', '👟', '🎒', '🧸', '🧼', '🥄', '🍽️', '🧻', '🪑', '🛁', '🫧', '🧺', '📖', '😴', '💧', '🥗', '🧥', '🤝', '🦖', '🚀', '🦄'];
export const REWARD_ICONS = ['📖', '🎵', '🎨', '🫧', '🎬', '🥞', '🏞️', '🍦', '🎲', '🍿', '🚲', '🧩', '🦖', '🚀', '🦄'];

export const QUICK_BONUSES = [
  { label: 'Compartió o ayudó a su hermano/a', stars: 2, icon: '🤝' },
  { label: 'Hizo caso a la primera', stars: 2, icon: '🌟' },
  { label: 'Ayudó sin que se lo pidieran', stars: 2, icon: '💛' },
  { label: 'Recogió súper rápido', stars: 1, icon: '⚡' }
];

export function detectCurrentMomentId() {
  const h = new Date().getHours();
  for (const m of MOMENTS) {
    if (h >= m.startHour && h < m.endHour) return m.id;
  }
  return h < 6 ? 'before_bed' : 'before_leaving';
}

export function getLocalDateKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatSpanishDate() {
  const str = new Date().toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildDefaultFamilyState(updatedBy = '') {
  return {
    todayDate: getLocalDateKey(0),
    soundEnabled: true,
    voiceEnabled: true,
    parentApprovalMode: false,
    parentPin: '1234',
    pinRequired: true,
    kids: {
      ben: {
        id: 'ben',
        name: 'Ben',
        age: 3,
        avatar: 'dino',
        stars: 0,
        streak: 0,
        bestStreak: 0,
        totalCompleted: 0
      },
      emma: {
        id: 'emma',
        name: 'Emma',
        age: 4,
        avatar: 'cat',
        stars: 0,
        streak: 0,
        bestStreak: 0,
        totalCompleted: 0
      }
    },
    familyGoal: {
      title: 'Ir a por helado en familia',
      icon: '🍦',
      current: 0,
      target: 30,
      completedCount: 0
    },
    missions: [
      // 1. Antes de irnos por la mañana
      { id: 'm_m1', momentId: 'before_leaving', title: 'Hacer pis', icon: '🚽', stars: 1, timerMin: 0, assignedTo: 'both', active: true },
      { id: 'm_m2', momentId: 'before_leaving', title: 'Ayudar a vestirme', icon: '👕', stars: 2, timerMin: 5, assignedTo: 'ben', active: true },
      { id: 'm_m2e', momentId: 'before_leaving', title: 'Vestirme sola', icon: '👕', stars: 2, timerMin: 5, assignedTo: 'emma', active: true },
      { id: 'm_m3', momentId: 'before_leaving', title: 'Lavarme dientes y cara', icon: '🪥', stars: 2, timerMin: 2, assignedTo: 'both', active: true },
      { id: 'm_m4', momentId: 'before_leaving', title: 'Ponerme zapatos y coger mochila', icon: '👟', stars: 2, timerMin: 3, assignedTo: 'both', active: true },

      // 2. Antes de comer
      { id: 'm_bl1', momentId: 'before_lunch', title: 'Recoger los juguetes', icon: '🧸', stars: 2, timerMin: 3, assignedTo: 'both', active: true },
      { id: 'm_bl2', momentId: 'before_lunch', title: 'Lavarme las manos con jabón', icon: '🧼', stars: 1, timerMin: 1, assignedTo: 'both', active: true },
      { id: 'm_bl3', momentId: 'before_lunch', title: 'Ayudar a poner servilletas', icon: '🥄', stars: 2, timerMin: 3, assignedTo: 'ben', active: true },
      { id: 'm_bl3e', momentId: 'before_lunch', title: 'Ayudar a poner la mesa', icon: '🥄', stars: 2, timerMin: 3, assignedTo: 'emma', active: true },

      // 3. Al acabar de comer
      { id: 'm_al1', momentId: 'after_lunch', title: 'Llevar mi plato a la cocina', icon: '🍽️', stars: 2, timerMin: 0, assignedTo: 'both', active: true },
      { id: 'm_al2', momentId: 'after_lunch', title: 'Limpiarme boca y manos', icon: '🧻', stars: 1, timerMin: 0, assignedTo: 'both', active: true },
      { id: 'm_al3', momentId: 'after_lunch', title: 'Guardar mi silla bien puesta', icon: '🪑', stars: 1, timerMin: 0, assignedTo: 'both', active: true },

      // 4. Antes de cenar
      { id: 'm_bd1', momentId: 'before_dinner', title: 'Guardar juguetes en su caja', icon: '🧸', stars: 2, timerMin: 5, assignedTo: 'both', active: true },
      { id: 'm_bd2', momentId: 'before_dinner', title: 'Baño y ponerme el pijama', icon: '🛁', stars: 2, timerMin: 10, assignedTo: 'both', active: true },
      { id: 'm_bd3', momentId: 'before_dinner', title: 'Lavarme las manos', icon: '🧼', stars: 1, timerMin: 1, assignedTo: 'both', active: true },

      // 5. Después de cenar
      { id: 'm_ad1', momentId: 'after_dinner', title: 'Llevar mi vaso o plato', icon: '🍽️', stars: 2, timerMin: 0, assignedTo: 'both', active: true },
      { id: 'm_ad2', momentId: 'after_dinner', title: 'Lavarme los dientes de noche', icon: '🪥', stars: 2, timerMin: 2, assignedTo: 'both', active: true },
      { id: 'm_ad3', momentId: 'after_dinner', title: 'Echar la ropa sucia al cesto', icon: '🧺', stars: 1, timerMin: 0, assignedTo: 'both', active: true },

      // 6. Antes de ir a dormir
      { id: 'm_bb1', momentId: 'before_bed', title: 'Último pis antes de dormir', icon: '🚽', stars: 1, timerMin: 0, assignedTo: 'both', active: true },
      { id: 'm_bb2', momentId: 'before_bed', title: 'Elegir y escuchar el cuento', icon: '📖', stars: 2, timerMin: 0, assignedTo: 'both', active: true },
      { id: 'm_bb3', momentId: 'before_bed', title: 'Besos y a la cama tranquilo/a', icon: '😴', stars: 2, timerMin: 0, assignedTo: 'both', active: true }
    ],
    dailyProgress: {
      ben: {},
      emma: {}
    },
    rewards: [
      { id: 'r1', title: 'Elegir 1 cuento extra', cost: 8, icon: '📖', desc: 'Un cuento más antes de dormir.' },
      { id: 'r2', title: 'Elegir música en el coche', cost: 8, icon: '🎵', desc: 'Tú eres el DJ del viaje.' },
      { id: 'r3', title: 'Baño con espuma especial', cost: 10, icon: '🫧', desc: '¡Muchas burbujas en la bañera!' },
      { id: 'r4', title: 'Tarde de pintura o plastilina', cost: 10, icon: '🎨', desc: 'Manualidades en familia.' },
      { id: 'r5', title: 'Elegir el parque', cost: 12, icon: '🏞️', desc: 'Decides a qué parque vamos hoy.' },
      { id: 'r6', title: 'Elegir peli o dibujos del finde', cost: 12, icon: '🎬', desc: 'Sesión de cine en el sofá.' },
      { id: 'r7', title: 'Desayuno de tortitas', cost: 15, icon: '🥞', desc: 'Desayuno especial el fin de semana.' }
    ],
    vouchers: [],
    history: [],
    activityLog: [
      { id: 'a_init', text: 'Consola Familiar creada y sincronizada', time: 'Hoy', icon: '🏡' }
    ],
    updatedAt: Date.now(),
    updatedBy
  };
}
