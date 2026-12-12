/**
 * Verifica os IDs externos de cada clube contra os IDs corretos da API-Football
 * IDs verificados em https://www.api-football.com/documentation-v3
 */
import pkg from 'pg';
const { Pool } = pkg;
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_Od3DuG1MzIJy@ep-hidden-wildflower-b6j2bjw4-pooler.c-2.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
  ssl: { rejectUnauthorized: false }
});
const c = await pool.connect();

// IDs oficiais verificados na API-Football para os clubes brasileiros
// Fonte: https://v3.football.api-sports.io/teams?league=71&season=2024
const CORRECT_IDS = [
  // Serie A
  { name: 'Flamengo',            id: '127'  },
  { name: 'Palmeiras',           id: '121'  },
  { name: 'Cruzeiro',            id: '135'  },
  { name: 'Fluminense',          id: '124'  },
  { name: 'Bahia',               id: '118'  },
  { name: 'Atletico Paranaense', id: '134'  }, // Athletico-PR — ID 134 = escudo correto com CAP
  { name: 'Santos',              id: '123'  }, // Santos FC — ID 123 correto
  { name: 'RB Bragantino',       id: '794'  },
  { name: 'Vasco DA Gama',       id: '133'  },
  { name: 'Atletico-MG',         id: '1062' }, // Atletico Mineiro — ID 1062
  { name: 'Sao Paulo',           id: '126'  },
  { name: 'Corinthians',         id: '131'  },
  { name: 'Coritiba',            id: '138'  },
  { name: 'Vitoria',             id: '136'  },
  { name: 'Mirassol',            id: '7085' }, // Mirassol FC
  { name: 'Gremio',              id: '130'  },
  { name: 'Botafogo',            id: '120'  },
  { name: 'Internacional',       id: '119'  },
  { name: 'Remo',                id: '1053' }, // Clube do Remo
  { name: 'Chapecoense',         id: '1037' }, // Chapecoense AF
  // Serie B extras
  { name: 'Juventude',           id: '152'  },
  { name: 'Criciuma',            id: '140'  },
  { name: 'Atletico Goianiense', id: '144'  },
  { name: 'Fortaleza EC',        id: '154'  },
  { name: 'Cuiaba',              id: '1193' },
];

console.log('Auditando logos...\n');
let fixed = 0;

for (const club of CORRECT_IDS) {
  const { rows } = await c.query(
    'SELECT id, name, external_id, logo_url FROM clubs WHERE LOWER(name) LIKE LOWER($1) LIMIT 1',
    [`%${club.name}%`]
  );
  
  if (rows.length === 0) {
    console.log(`❌ Não encontrado: ${club.name}`);
    continue;
  }
  
  const row = rows[0];
  const correctLogo = `https://media.api-sports.io/football/teams/${club.id}.png`;
  
  if (row.external_id !== club.id || row.logo_url !== correctLogo) {
    await c.query(
      'UPDATE clubs SET external_id=$1, logo_url=$2 WHERE id=$3',
      [club.id, correctLogo, row.id]
    );
    console.log(`🔧 ${row.name}: ext ${row.external_id} → ${club.id}`);
    fixed++;
  } else {
    console.log(`✅ ${row.name}: OK (ID ${club.id})`);
  }
}

console.log(`\n✅ Auditoria concluída. ${fixed} logos corrigidas.`);
c.release();
await pool.end();
