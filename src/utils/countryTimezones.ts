export interface CountryTimezoneRaw {
  country: string;
  iana: string;
  aliases?: string[];
}

export interface CountryTimezoneOption {
  value: string;
  country: string;
  iana: string;
  offsetLabel: string;
  aliases: string[];
}

export interface LiveZonedTime {
  iana: string;
  hours24: number;
  minutes: number;
  seconds: number;
  totalMinutes: number;
  formatted24: string;
  formatted12: string;
  dateLabel: string;
  dateKey: string;
  weekdayShort: string;
  isWeekend: boolean;
  secondsUntilMidnight: number;
}

export const COUNTRY_TIMEZONES_RAW: CountryTimezoneRaw[] = [
  { country: 'Afghanistan', iana: 'Asia/Kabul' },
  { country: 'Albania', iana: 'Europe/Tirane' },
  { country: 'Algeria', iana: 'Africa/Algiers' },
  { country: 'Argentina', iana: 'America/Argentina/Buenos_Aires' },
  { country: 'Armenia', iana: 'Asia/Yerevan' },
  { country: 'Australia (Adelaide)', iana: 'Australia/Adelaide' },
  { country: 'Australia (Brisbane)', iana: 'Australia/Brisbane' },
  { country: 'Australia (Melbourne / Sydney)', iana: 'Australia/Sydney' },
  { country: 'Australia (Perth)', iana: 'Australia/Perth' },
  { country: 'Austria', iana: 'Europe/Vienna' },
  { country: 'Azerbaijan', iana: 'Asia/Baku' },
  { country: 'Bahamas', iana: 'America/Nassau' },
  { country: 'Bahrain', iana: 'Asia/Bahrain' },
  { country: 'Bangladesh', iana: 'Asia/Dhaka' },
  { country: 'Belarus', iana: 'Europe/Minsk' },
  { country: 'Belgium', iana: 'Europe/Brussels' },
  { country: 'Bolivia', iana: 'America/La_Paz' },
  { country: 'Bosnia and Herzegovina', iana: 'Europe/Sarajevo' },
  { country: 'Brazil (Brasília / São Paulo)', iana: 'America/Sao_Paulo' },
  { country: 'Brazil (Manaus)', iana: 'America/Manaus' },
  { country: 'Brunei', iana: 'Asia/Brunei' },
  { country: 'Bulgaria', iana: 'Europe/Sofia' },
  { country: 'Cambodia', iana: 'Asia/Phnom_Penh' },
  { country: 'Cameroon', iana: 'Africa/Douala' },
  { country: 'Canada (Atlantic)', iana: 'America/Halifax' },
  { country: 'Canada (Central)', iana: 'America/Winnipeg' },
  { country: 'Canada (Eastern)', iana: 'America/Toronto' },
  { country: 'Canada (Mountain)', iana: 'America/Edmonton' },
  { country: 'Canada (Newfoundland)', iana: 'America/St_Johns' },
  { country: 'Canada (Pacific)', iana: 'America/Vancouver' },
  { country: 'Chile', iana: 'America/Santiago' },
  { country: 'China', iana: 'Asia/Shanghai' },
  { country: 'Colombia', iana: 'America/Bogota' },
  { country: 'Costa Rica', iana: 'America/Costa_Rica' },
  { country: 'Croatia', iana: 'Europe/Zagreb' },
  { country: 'Cuba', iana: 'America/Havana' },
  { country: 'Cyprus', iana: 'Asia/Nicosia' },
  { country: 'Czech Republic', iana: 'Europe/Prague', aliases: ['Czechia'] },
  { country: 'Denmark', iana: 'Europe/Copenhagen' },
  { country: 'Dominican Republic', iana: 'America/Santo_Domingo' },
  { country: 'Ecuador', iana: 'America/Guayaquil' },
  { country: 'Egypt', iana: 'Africa/Cairo' },
  { country: 'El Salvador', iana: 'America/El_Salvador' },
  { country: 'Estonia', iana: 'Europe/Tallinn' },
  { country: 'Ethiopia', iana: 'Africa/Addis_Ababa' },
  { country: 'Fiji', iana: 'Pacific/Fiji' },
  { country: 'Finland', iana: 'Europe/Helsinki' },
  { country: 'France', iana: 'Europe/Paris' },
  { country: 'Georgia', iana: 'Asia/Tbilisi' },
  { country: 'Germany', iana: 'Europe/Berlin' },
  { country: 'Ghana', iana: 'Africa/Accra' },
  { country: 'Greece', iana: 'Europe/Athens' },
  { country: 'Guatemala', iana: 'America/Guatemala' },
  { country: 'Honduras', iana: 'America/Tegucigalpa' },
  { country: 'Hong Kong', iana: 'Asia/Hong_Kong' },
  { country: 'Hungary', iana: 'Europe/Budapest' },
  { country: 'Iceland', iana: 'Atlantic/Reykjavik' },
  { country: 'India', iana: 'Asia/Kolkata' },
  { country: 'Indonesia (Central)', iana: 'Asia/Makassar' },
  { country: 'Indonesia (Eastern)', iana: 'Asia/Jayapura' },
  { country: 'Indonesia (Western)', iana: 'Asia/Jakarta' },
  { country: 'Iran', iana: 'Asia/Tehran' },
  { country: 'Iraq', iana: 'Asia/Baghdad' },
  { country: 'Ireland', iana: 'Europe/Dublin' },
  { country: 'Israel', iana: 'Asia/Jerusalem' },
  { country: 'Italy', iana: 'Europe/Rome' },
  { country: 'Jamaica', iana: 'America/Jamaica' },
  { country: 'Japan', iana: 'Asia/Tokyo' },
  { country: 'Jordan', iana: 'Asia/Amman' },
  { country: 'Kazakhstan', iana: 'Asia/Almaty' },
  { country: 'Kenya', iana: 'Africa/Nairobi' },
  { country: 'Kuwait', iana: 'Asia/Kuwait' },
  { country: 'Laos', iana: 'Asia/Vientiane' },
  { country: 'Latvia', iana: 'Europe/Riga' },
  { country: 'Lebanon', iana: 'Asia/Beirut' },
  { country: 'Lithuania', iana: 'Europe/Vilnius' },
  { country: 'Luxembourg', iana: 'Europe/Luxembourg' },
  { country: 'Malaysia', iana: 'Asia/Kuala_Lumpur' },
  { country: 'Mexico (Central)', iana: 'America/Mexico_City' },
  { country: 'Mexico (Mountain)', iana: 'America/Mazatlan' },
  { country: 'Mexico (Pacific)', iana: 'America/Tijuana' },
  { country: 'Mongolia', iana: 'Asia/Ulaanbaatar' },
  { country: 'Morocco', iana: 'Africa/Casablanca' },
  { country: 'Myanmar', iana: 'Asia/Yangon' },
  { country: 'Nepal', iana: 'Asia/Kathmandu' },
  { country: 'Netherlands', iana: 'Europe/Amsterdam' },
  { country: 'New Zealand', iana: 'Pacific/Auckland' },
  { country: 'Nicaragua', iana: 'America/Managua' },
  { country: 'Nigeria', iana: 'Africa/Lagos' },
  { country: 'Norway', iana: 'Europe/Oslo' },
  { country: 'Oman', iana: 'Asia/Muscat' },
  { country: 'Pakistan', iana: 'Asia/Karachi' },
  { country: 'Panama', iana: 'America/Panama' },
  { country: 'Paraguay', iana: 'America/Asuncion' },
  { country: 'Peru', iana: 'America/Lima' },
  { country: 'Philippines', iana: 'Asia/Manila' },
  { country: 'Poland', iana: 'Europe/Warsaw' },
  { country: 'Portugal', iana: 'Europe/Lisbon' },
  { country: 'Puerto Rico', iana: 'America/Puerto_Rico' },
  { country: 'Qatar', iana: 'Asia/Qatar' },
  { country: 'Romania', iana: 'Europe/Bucharest' },
  { country: 'Russia (Moscow)', iana: 'Europe/Moscow' },
  { country: 'Russia (Vladivostok)', iana: 'Asia/Vladivostok' },
  { country: 'Russia (Yekaterinburg)', iana: 'Asia/Yekaterinburg' },
  { country: 'Saudi Arabia', iana: 'Asia/Riyadh' },
  { country: 'Serbia', iana: 'Europe/Belgrade' },
  { country: 'Singapore', iana: 'Asia/Singapore' },
  { country: 'Slovakia', iana: 'Europe/Bratislava' },
  { country: 'Slovenia', iana: 'Europe/Ljubljana' },
  { country: 'South Africa', iana: 'Africa/Johannesburg' },
  { country: 'South Korea', iana: 'Asia/Seoul', aliases: ['Korea'] },
  { country: 'Spain', iana: 'Europe/Madrid' },
  { country: 'Sri Lanka', iana: 'Asia/Colombo' },
  { country: 'Sweden', iana: 'Europe/Stockholm' },
  { country: 'Switzerland', iana: 'Europe/Zurich' },
  { country: 'Taiwan', iana: 'Asia/Taipei' },
  { country: 'Tanzania', iana: 'Africa/Dar_es_Salaam' },
  { country: 'Thailand', iana: 'Asia/Bangkok' },
  { country: 'Tunisia', iana: 'Africa/Tunis' },
  { country: 'Turkey', iana: 'Europe/Istanbul', aliases: ['Türkiye'] },
  { country: 'Uganda', iana: 'Africa/Kampala' },
  { country: 'Ukraine', iana: 'Europe/Kyiv' },
  { country: 'United Arab Emirates', iana: 'Asia/Dubai', aliases: ['UAE', 'Dubai'] },
  { country: 'United Kingdom', iana: 'Europe/London', aliases: ['UK', 'Britain', 'England'] },
  { country: 'United States (Alaska)', iana: 'America/Anchorage', aliases: ['USA', 'US'] },
  { country: 'United States (Central)', iana: 'America/Chicago', aliases: ['USA', 'US'] },
  { country: 'United States (Eastern)', iana: 'America/New_York', aliases: ['USA', 'US'] },
  { country: 'United States (Hawaii)', iana: 'Pacific/Honolulu', aliases: ['USA', 'US'] },
  { country: 'United States (Mountain)', iana: 'America/Denver', aliases: ['USA', 'US'] },
  { country: 'United States (Pacific)', iana: 'America/Los_Angeles', aliases: ['USA', 'US'] },
  { country: 'Uruguay', iana: 'America/Montevideo' },
  { country: 'Uzbekistan', iana: 'Asia/Tashkent' },
  { country: 'Venezuela', iana: 'America/Caracas' },
  { country: 'Vietnam', iana: 'Asia/Ho_Chi_Minh' },
  { country: 'Zimbabwe', iana: 'Africa/Harare' },
];

export function formatUtcOffset(iana: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: iana,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date());
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'UTC';
    return tzPart === 'GMT' ? 'UTC+0' : tzPart.replace('GMT', 'UTC');
  } catch {
    return 'UTC';
  }
}

export function getCountryTimezoneOptions(): CountryTimezoneOption[] {
  return COUNTRY_TIMEZONES_RAW.map((entry) => {
    const offsetLabel = formatUtcOffset(entry.iana);
    return {
      value: `${entry.country} (${offsetLabel})`,
      country: entry.country,
      iana: entry.iana,
      offsetLabel,
      aliases: entry.aliases ?? [],
    };
  });
}

export function getBrowserIanaTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles';
  } catch {
    return 'America/Los_Angeles';
  }
}

export function getLocalCountryTimezone(options: CountryTimezoneOption[]): CountryTimezoneOption {
  const iana = getBrowserIanaTimezone();
  const direct = options.find((opt) => opt.iana === iana);
  if (direct) return direct;
  return options.find((opt) => opt.iana === 'America/Los_Angeles') ?? options[0];
}

export function resolveIanaFromSurveyTimezone(timezoneValue?: string | null): string {
  if (!timezoneValue) return getBrowserIanaTimezone();

  // Direct IANA fallback if stored previously
  if (timezoneValue.includes('/')) {
    const valid = COUNTRY_TIMEZONES_RAW.find((c) => c.iana === timezoneValue);
    if (valid) return valid.iana;
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezoneValue });
      return timezoneValue;
    } catch {
      // Continue lookup
    }
  }

  const normalized = timezoneValue.toLowerCase();
  const matched = COUNTRY_TIMEZONES_RAW.find((entry) => {
    const countryLower = entry.country.toLowerCase();
    return (
      normalized === countryLower ||
      normalized.startsWith(`${countryLower} (`) ||
      normalized.includes(countryLower)
    );
  });

  return matched ? matched.iana : getBrowserIanaTimezone();
}

export function getLiveZonedTime(timezoneValue?: string | null, date = new Date()): LiveZonedTime {
  const iana = resolveIanaFromSurveyTimezone(timezoneValue);

  try {
    const parts24 = new Intl.DateTimeFormat('en-GB', {
      timeZone: iana,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);

    const yStr = parts24.find((p) => p.type === 'year')?.value ?? String(date.getFullYear());
    const moStr = parts24.find((p) => p.type === 'month')?.value ?? String(date.getMonth() + 1).padStart(2, '0');
    const dStr = parts24.find((p) => p.type === 'day')?.value ?? String(date.getDate()).padStart(2, '0');
    const hStr = parts24.find((p) => p.type === 'hour')?.value ?? '00';
    const mStr = parts24.find((p) => p.type === 'minute')?.value ?? '00';
    const sStr = parts24.find((p) => p.type === 'second')?.value ?? '00';

    const hours24 = parseInt(hStr, 10) % 24;
    const minutes = parseInt(mStr, 10) % 60;
    const seconds = parseInt(sStr, 10) % 60;
    const dateKey = `${yStr}-${moStr}-${dStr}`;
    const secondsUntilMidnight = Math.max(0, 86400 - (hours24 * 3600 + minutes * 60 + seconds));

    const formatted24 = `${String(hours24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    const formatted12 = new Intl.DateTimeFormat('en-US', {
      timeZone: iana,
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date);
    const dateLabel = new Intl.DateTimeFormat('en-US', {
      timeZone: iana,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(date);
    const weekdayShort = new Intl.DateTimeFormat('en-US', {
      timeZone: iana,
      weekday: 'short',
    }).format(date);
    const isWeekend = weekdayShort === 'Sat' || weekdayShort === 'Sun';

    return {
      iana,
      hours24,
      minutes,
      seconds,
      totalMinutes: hours24 * 60 + minutes,
      formatted24,
      formatted12,
      dateLabel,
      dateKey,
      weekdayShort,
      isWeekend,
      secondsUntilMidnight,
    };
  } catch {
    const hours24 = date.getHours();
    const minutes = date.getMinutes();
    const seconds = date.getSeconds();
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate()
    ).padStart(2, '0')}`;
    const secondsUntilMidnight = Math.max(0, 86400 - (hours24 * 3600 + minutes * 60 + seconds));
    const dayIdx = date.getDay();
    const weekdayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx] ?? 'Mon';
    const isWeekend = dayIdx === 0 || dayIdx === 6;
    return {
      iana,
      hours24,
      minutes,
      seconds,
      totalMinutes: hours24 * 60 + minutes,
      formatted24: `${String(hours24).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`,
      formatted12: date.toLocaleTimeString('en-US'),
      dateLabel: date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      dateKey,
      weekdayShort,
      isWeekend,
      secondsUntilMidnight,
    };
  }
}

export function formatShortTimeForIana(iana: string, date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: iana,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return '';
  }
}
