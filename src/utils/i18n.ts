import type { AppLanguage } from '../types/civic';

export interface LanguageOption {
  code: AppLanguage;
  name: string;
  nativeName: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'es', name: 'Spanish', nativeName: 'Español' },
  { code: 'fr', name: 'French', nativeName: 'Français' },
  { code: 'zh', name: 'Chinese', nativeName: '中文' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский' },
];

export interface TranslationStrings {
  navAlarm: string;
  navCommute: string;
  navFocus: string;
  navFriends: string;
  navMarketplace: string;
  navSurvey: string;
  navSettings: string;
  ctaTrackCommute: string;
  heroTitleSuffix: string;
  kpiDetectedTime: string;
  kpiSimulatedClock: string;
  kpiExerciseGate: string;
  kpiCoins: string;
  settingsTitle: string;
  settingsSubtitle: string;
  secTheme: string;
  secProfile: string;
  secFriends: string;
  secPermissions: string;
  secHelp: string;
  secRegion: string;
  secLanguage: string;
  secLogout: string;
  themeLight: string;
  themeDark: string;
  logoutButton: string;
}

const DICTIONARIES: Record<AppLanguage, TranslationStrings> = {
  en: {
    navAlarm: 'Alarm',
    navCommute: 'Commute',
    navFocus: 'Focus Lock',
    navFriends: 'Friends',
    navMarketplace: 'Market',
    navSurvey: 'Survey',
    navSettings: 'Settings',
    ctaTrackCommute: 'Track Commute',
    heroTitleSuffix: 'Daily Quest',
    kpiDetectedTime: 'Local Time',
    kpiSimulatedClock: 'Preview Time',
    kpiExerciseGate: 'Morning Gate',
    kpiCoins: 'Dawn Coins',
    settingsTitle: 'Citizen Settings & Preferences',
    settingsSubtitle: 'Manage appearance, account credentials, friends, device permissions, region, language, and support.',
    secTheme: 'Theme',
    secProfile: 'Profile',
    secFriends: 'Friends & Contacts',
    secPermissions: 'Permissions',
    secHelp: 'Help & Feedback',
    secRegion: 'Region',
    secLanguage: 'Language',
    secLogout: 'Log Out',
    themeLight: 'Light Mode',
    themeDark: 'Dark Mode',
    logoutButton: 'Log Out',
  },
  es: {
    navAlarm: 'Alarma Matutina',
    navCommute: 'Ruta y Monedas',
    navFocus: 'Bloqueo y Sueño',
    navFriends: 'Chat Amigos',
    navMarketplace: 'Tienda',
    navSurvey: 'Encuesta',
    navSettings: 'Ajustes',
    ctaTrackCommute: 'Seguir Ruta',
    heroTitleSuffix: 'Misión Diaria',
    kpiDetectedTime: 'Hora Actual Detectada',
    kpiSimulatedClock: 'Reloj Simulado',
    kpiExerciseGate: 'Meta de Ejercicio',
    kpiCoins: 'Monedas Alba',
    settingsTitle: 'Ajustes y Preferencias',
    settingsSubtitle: 'Configura apariencia, cuenta, amigos, permisos, región, idioma y soporte.',
    secTheme: 'Tema',
    secProfile: 'Perfil',
    secFriends: 'Amigos y Contactos',
    secPermissions: 'Permisos',
    secHelp: 'Ayuda y Comentarios',
    secRegion: 'Región',
    secLanguage: 'Idioma',
    secLogout: 'Cerrar Sesión',
    themeLight: 'Modo Claro',
    themeDark: 'Modo Oscuro',
    logoutButton: 'Cerrar Sesión',
  },
  fr: {
    navAlarm: 'Alarme Réveil',
    navCommute: 'Trajet & Pièces',
    navFocus: 'Verrouillage & Nuit',
    navFriends: 'Chat Amis',
    navMarketplace: 'Boutique',
    navSurvey: 'Questionnaire',
    navSettings: 'Paramètres',
    ctaTrackCommute: 'Suivre le trajet',
    heroTitleSuffix: 'Quête Quotidienne',
    kpiDetectedTime: 'Heure Actuelle Détectée',
    kpiSimulatedClock: 'Horloge Simulée',
    kpiExerciseGate: 'Exercice du Matin',
    kpiCoins: 'Pièces Aube',
    settingsTitle: 'Paramètres & Préférences',
    settingsSubtitle: 'Gérez le thème, le profil, les amis, les autorisations, la région, la langue et l’aide.',
    secTheme: 'Thème',
    secProfile: 'Profil',
    secFriends: 'Amis & Contacts',
    secPermissions: 'Autorisations',
    secHelp: 'Aide & Retours',
    secRegion: 'Région',
    secLanguage: 'Langue',
    secLogout: 'Se Déconnecter',
    themeLight: 'Mode Clair',
    themeDark: 'Mode Sombre',
    logoutButton: 'Se Déconnecter',
  },
  zh: {
    navAlarm: '起床闹钟',
    navCommute: '通勤与晨币',
    navFocus: '应用锁与就寝',
    navFriends: '好友聊天',
    navMarketplace: '兑换市场',
    navSurvey: '个人问卷',
    navSettings: '设置',
    ctaTrackCommute: '追踪通勤',
    heroTitleSuffix: '每日自律冒险',
    kpiDetectedTime: '当前检测时间',
    kpiSimulatedClock: '模拟时钟',
    kpiExerciseGate: '晨间运动目标',
    kpiCoins: '曙光金币',
    settingsTitle: '系统设置与偏好',
    settingsSubtitle: '管理主题外观、账户信息、好友联系人、设备权限、地区时区、语言与帮助反馈。',
    secTheme: '主题',
    secProfile: '个人资料',
    secFriends: '好友与联系人',
    secPermissions: '权限',
    secHelp: '帮助与反馈',
    secRegion: '地区',
    secLanguage: '语言',
    secLogout: '退出登录',
    themeLight: '浅色模式',
    themeDark: '深色模式',
    logoutButton: '退出登录',
  },
  ja: {
    navAlarm: '起床アラーム',
    navCommute: '通勤とコイン',
    navFocus: 'アプリ制限と就寝',
    navFriends: 'フレンドチャット',
    navMarketplace: 'マーケット',
    navSurvey: 'アンケート',
    navSettings: '設定',
    ctaTrackCommute: '通勤を記録',
    heroTitleSuffix: 'デイリークエスト',
    kpiDetectedTime: '現在時刻（自動検出）',
    kpiSimulatedClock: 'シミュレーター時刻',
    kpiExerciseGate: '朝の運動ミッション',
    kpiCoins: 'ドーンコイン',
    settingsTitle: '設定と環境管理',
    settingsSubtitle: 'テーマ、プロフィール、フレンド、権限、地域、言語、ヘルプを管理します。',
    secTheme: 'テーマ',
    secProfile: 'プロフィール',
    secFriends: 'フレンド・連絡先',
    secPermissions: '権限',
    secHelp: 'ヘルプとフィードバック',
    secRegion: '地域',
    secLanguage: '言語',
    secLogout: 'ログアウト',
    themeLight: 'ライトモード',
    themeDark: 'ダークモード',
    logoutButton: 'ログアウト',
  },
  ko: {
    navAlarm: '기상 알람',
    navCommute: '통근 및 코인',
    navFocus: '앱 잠금 및 취침',
    navFriends: '친구 채팅',
    navMarketplace: '마켓',
    navSurvey: '설문조사',
    navSettings: '설정',
    ctaTrackCommute: '통근 추적',
    heroTitleSuffix: '일일 규율 퀘스트',
    kpiDetectedTime: '감지된 현재 시각',
    kpiSimulatedClock: '시뮬레이션 시계',
    kpiExerciseGate: '아침 운동 목표',
    kpiCoins: '새벽 코인',
    settingsTitle: '설정 및 환경구성',
    settingsSubtitle: '테마, 프로필, 친구 및 연락처, 권한, 지역, 언어, 고객 지원을 관리하세요.',
    secTheme: '테마',
    secProfile: '프로필',
    secFriends: '친구 및 연락처',
    secPermissions: '권한',
    secHelp: '도움말 및 피드백',
    secRegion: '지역',
    secLanguage: '언어',
    secLogout: '로그아웃',
    themeLight: '라이트 모드',
    themeDark: '다크 모드',
    logoutButton: '로그아웃',
  },
  ru: {
    navAlarm: 'Будильник',
    navCommute: 'Маршрут и монеты',
    navFocus: 'Блокировка и сон',
    navFriends: 'Чат друзей',
    navMarketplace: 'Магазин',
    navSurvey: 'Анкета',
    navSettings: 'Настройки',
    ctaTrackCommute: 'Отследить путь',
    heroTitleSuffix: 'Ежедневный квест',
    kpiDetectedTime: 'Определённое время',
    kpiSimulatedClock: 'Симулятор времени',
    kpiExerciseGate: 'Утренняя зарядка',
    kpiCoins: 'Монеты рассвета',
    settingsTitle: 'Настройки и предпочтения',
    settingsSubtitle: 'Управление темой, профилем, друзьями, разрешениями, регионом, языком и поддержкой.',
    secTheme: 'Тема',
    secProfile: 'Профиль',
    secFriends: 'Друзья и контакты',
    secPermissions: 'Разрешения',
    secHelp: 'Помощь и отзывы',
    secRegion: 'Регион',
    secLanguage: 'Язык',
    secLogout: 'Выйти',
    themeLight: 'Светлая тема',
    themeDark: 'Тёмная тема',
    logoutButton: 'Выйти',
  },
};

export function getTranslations(lang: AppLanguage): TranslationStrings {
  return DICTIONARIES[lang] ?? DICTIONARIES.en;
}
