// [ISO code, name, dial code]
export const COUNTRIES: [string, string, string][] = [
  ['US', 'United States', '1'], ['CA', 'Canada', '1'], ['GB', 'United Kingdom', '44'], ['AU', 'Australia', '61'],
  ['NZ', 'New Zealand', '64'], ['IE', 'Ireland', '353'], ['TW', 'Taiwan', '886'], ['JP', 'Japan', '81'],
  ['KR', 'South Korea', '82'], ['HK', 'Hong Kong', '852'], ['SG', 'Singapore', '65'], ['MY', 'Malaysia', '60'],
  ['PH', 'Philippines', '63'], ['ID', 'Indonesia', '62'], ['TH', 'Thailand', '66'], ['VN', 'Vietnam', '84'],
  ['IN', 'India', '91'], ['CN', 'China', '86'], ['DE', 'Germany', '49'], ['FR', 'France', '33'],
  ['ES', 'Spain', '34'], ['IT', 'Italy', '39'], ['NL', 'Netherlands', '31'], ['BE', 'Belgium', '32'],
  ['CH', 'Switzerland', '41'], ['AT', 'Austria', '43'], ['SE', 'Sweden', '46'], ['NO', 'Norway', '47'],
  ['DK', 'Denmark', '45'], ['FI', 'Finland', '358'], ['PL', 'Poland', '48'], ['PT', 'Portugal', '351'],
  ['GR', 'Greece', '30'], ['CZ', 'Czechia', '420'], ['HU', 'Hungary', '36'], ['RO', 'Romania', '40'],
  ['UA', 'Ukraine', '380'], ['TR', 'Türkiye', '90'], ['IL', 'Israel', '972'], ['AE', 'United Arab Emirates', '971'],
  ['SA', 'Saudi Arabia', '966'], ['ZA', 'South Africa', '27'], ['NG', 'Nigeria', '234'], ['KE', 'Kenya', '254'],
  ['EG', 'Egypt', '20'], ['MX', 'Mexico', '52'], ['BR', 'Brazil', '55'], ['AR', 'Argentina', '54'],
  ['CL', 'Chile', '56'], ['CO', 'Colombia', '57'], ['PE', 'Peru', '51'], ['PR', 'Puerto Rico', '1'],
]

export function flag(iso: string) {
  return String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
}

export function guessCountry(): string {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language]
    for (const l of langs) {
      const region = new Intl.Locale(l).maximize().region
      if (region && COUNTRIES.some((c) => c[0] === region)) return region
    }
  } catch {
    /* ignore */
  }
  // No guess: the user picks, rather than starting on some particular country.
  return ''
}

/** Builds an E.164 number from a dial code and what the user typed. */
export function toE164(dial: string, input: string) {
  const raw = input.trim()
  if (raw.startsWith('+')) return '+' + raw.replace(/\D/g, '')
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('00')) return '+' + digits.slice(2)
  if (digits.startsWith(dial) && digits.length > 10) return '+' + digits
  digits = digits.replace(/^0+/, '') // national trunk prefix: a leading 0 isn't dialled after the country code
  return `+${dial}${digits}`
}
