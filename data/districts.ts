// The 30 districts of Odisha with the other spellings farmers commonly type.
// Farmers enter their district as free text, so "Balasore", "baleshwar" and
// "ବାଲେଶ୍ୱର" must all count as the same district on the officer dashboard.
export interface OdishaDistrict {
  name: string;      // canonical English name (matches data/kvkOdisha.ts where possible)
  odia: string;
  aliases: string[]; // other English spellings
}

export const ODISHA_DISTRICTS: OdishaDistrict[] = [
  { name: 'Angul', odia: 'ଅନୁଗୋଳ', aliases: ['Anugul'] },
  { name: 'Balangir', odia: 'ବଲାଙ୍ଗୀର', aliases: ['Bolangir'] },
  { name: 'Balasore', odia: 'ବାଲେଶ୍ୱର', aliases: ['Baleshwar', 'Baleswar', 'Baleshwer'] },
  { name: 'Bargarh', odia: 'ବରଗଡ', aliases: ['Baragarh'] },
  { name: 'Bhadrak', odia: 'ଭଦ୍ରକ', aliases: [] },
  { name: 'Boudh', odia: 'ବୌଦ୍ଧ', aliases: ['Baudh', 'Boudha'] },
  { name: 'Cuttack', odia: 'କଟକ', aliases: ['Katak'] },
  { name: 'Deogarh', odia: 'ଦେବଗଡ', aliases: ['Debagarh', 'Devgarh'] },
  { name: 'Dhenkanal', odia: 'ଢେଙ୍କାନାଳ', aliases: [] },
  { name: 'Gajapati', odia: 'ଗଜପତି', aliases: [] },
  { name: 'Ganjam', odia: 'ଗଞ୍ଜାମ', aliases: [] },
  { name: 'Jagatsinghpur', odia: 'ଜଗତସିଂହପୁର', aliases: ['Jagatsinghapur'] },
  { name: 'Jajpur', odia: 'ଯାଜପୁର', aliases: ['Jajapur'] },
  { name: 'Jharsuguda', odia: 'ଝାରସୁଗୁଡା', aliases: [] },
  { name: 'Kalahandi', odia: 'କଳାହାଣ୍ଡି', aliases: [] },
  { name: 'Kandhamal', odia: 'କନ୍ଧମାଳ', aliases: ['Phulbani'] },
  { name: 'Kendrapara', odia: 'କେନ୍ଦ୍ରାପଡା', aliases: ['Kendrapada'] },
  { name: 'Keonjhar', odia: 'କେନ୍ଦୁଝର', aliases: ['Kendujhar'] },
  { name: 'Khordha', odia: 'ଖୋର୍ଦ୍ଧା', aliases: ['Khurda', 'Khurdha', 'Khorda', 'Bhubaneswar'] },
  { name: 'Koraput', odia: 'କୋରାପୁଟ', aliases: [] },
  { name: 'Malkangiri', odia: 'ମାଲକାନଗିରି', aliases: ['Malakangiri'] },
  { name: 'Mayurbhanj', odia: 'ମୟୂରଭଞ୍ଜ', aliases: ['Baripada'] },
  { name: 'Nabarangpur', odia: 'ନବରଙ୍ଗପୁର', aliases: ['Nowrangpur', 'Nabarangapur'] },
  { name: 'Nayagarh', odia: 'ନୟାଗଡ', aliases: [] },
  { name: 'Nuapada', odia: 'ନୂଆପଡା', aliases: [] },
  { name: 'Puri', odia: 'ପୁରୀ', aliases: [] },
  { name: 'Rayagada', odia: 'ରାୟଗଡା', aliases: [] },
  { name: 'Sambalpur', odia: 'ସମ୍ବଲପୁର', aliases: [] },
  { name: 'Subarnapur', odia: 'ସୁବର୍ଣ୍ଣପୁର', aliases: ['Sonepur', 'Sonpur'] },
  { name: 'Sundargarh', odia: 'ସୁନ୍ଦରଗଡ', aliases: ['Rourkela'] },
];

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

// Finds the district a user typed, in any common spelling or in Odia.
export function findDistrict(input: string): OdishaDistrict | null {
  const n = norm(input);
  if (!n) return null;
  return (
    ODISHA_DISTRICTS.find(
      (d) => norm(d.name) === n || d.odia === input.trim() || d.aliases.some((a) => norm(a) === n)
    ) || null
  );
}

// Every spelling worth querying Firestore with (an `in` query allows up to 30 values).
export function districtVariants(input: string): string[] {
  const raw = input.trim();
  const d = findDistrict(raw);
  const names = d ? [d.name, ...d.aliases, d.odia] : [];
  const out = new Set<string>();
  for (const v of [raw, ...names]) {
    if (!v) continue;
    out.add(v);
    out.add(v.toLowerCase());
    out.add(v.toUpperCase());
    out.add(v.charAt(0).toUpperCase() + v.slice(1).toLowerCase());
  }
  return Array.from(out).slice(0, 30);
}
