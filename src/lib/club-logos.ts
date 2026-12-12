export const CLUB_LOGOS: Record<string, string> = {
  'Flamengo': 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Flamengo_logo.svg/120px-Flamengo_logo.svg.png',
  'Palmeiras': 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/Palmeiras_logo.svg/120px-Palmeiras_logo.svg.png',
  'Corinthians': 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Corinthians_badge.svg/120px-Corinthians_badge.svg.png',
  'São Paulo': 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6f/Coat_of_arms_of_S%C3%A3o_Paulo_FC.svg/120px-Coat_of_arms_of_S%C3%A3o_Paulo_FC.svg.png',
  'Fluminense': 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Fluminense_FC_logo.svg/120px-Fluminense_FC_logo.svg.png',
  'Internacional': 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/Internacional_de_Porto_Alegre_logo.svg/120px-Internacional_de_Porto_Alegre_logo.svg.png',
  'Atlético-MG': 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Clube_Atl%C3%A9tico_Mineiro_crest.svg/120px-Clube_Atl%C3%A9tico_Mineiro_crest.svg.png',
  'Botafogo': 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/93/Botafogo_de_Futebol_e_Regatas_logo.svg/120px-Botafogo_de_Futebol_e_Regatas_logo.svg.png',
  'Vasco': 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Vasco_da_Gama_Cruz_de_Malta.svg/120px-Vasco_da_Gama_Cruz_de_Malta.svg.png',
  'Cruzeiro': 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/93/Cruzeiro_Esporte_Clube_crest.svg/120px-Cruzeiro_Esporte_Clube_crest.svg.png',
  'Grêmio': 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Gr%C3%AAmio_Foot-Ball_Porto_Alegrense_logo.svg/120px-Gr%C3%AAmio_Foot-Ball_Porto_Alegrense_logo.svg.png',
  'Athletico-PR': 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Athletico-PR_logo_2019.svg/120px-Athletico-PR_logo_2019.svg.png',
  'Bahia': 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Esporte_Clube_Bahia_logo.svg/120px-Esporte_Clube_Bahia_logo.svg.png',
  'Santos': 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/Santos_FC_logo.svg/120px-Santos_FC_logo.svg.png',
  'Fortaleza': 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9e/Fortaleza_Esporte_Clube_logo.svg/120px-Fortaleza_Esporte_Clube_logo.svg.png',
  'Ceará': 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/70/Cear%C3%A1_Sporting_Club_logo.svg/120px-Cear%C3%A1_Sporting_Club_logo.svg.png',
  'Coritiba': 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/80/Coritiba_Foot_Ball_Club_logo.svg/120px-Coritiba_Foot_Ball_Club_logo.svg.png',
  'Vitória': 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/Esporte_Clube_Vit%C3%B3ria_logo.svg/120px-Esporte_Clube_Vit%C3%B3ria_logo.svg.png',
  'Chapecoense': 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/Chapecoense.svg/120px-Chapecoense.svg.png',
  'Red Bull Bragantino': 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/Red_Bull_Bragantino_logo.svg/120px-Red_Bull_Bragantino_logo.svg.png',
  'Mirassol': 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Mirassol_FC.svg/120px-Mirassol_FC.svg.png',
};

export function getClubLogo(clubName: string): string | null {
  // Try exact match first
  if (CLUB_LOGOS[clubName]) return CLUB_LOGOS[clubName];
  // Try partial match
  const key = Object.keys(CLUB_LOGOS).find(k =>
    clubName.toLowerCase().includes(k.toLowerCase()) ||
    k.toLowerCase().includes(clubName.toLowerCase())
  );
  return key ? CLUB_LOGOS[key] : null;
}
