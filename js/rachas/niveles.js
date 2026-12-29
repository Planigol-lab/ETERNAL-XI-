// Los rivales de cada nivel del modo Rachas, del más fácil al más difícil. Los decide el usuario (aceptó este reparto) y son
// iguales para todo el mundo: para cambiar un equipo de nivel basta con mover su id. Una prueba comprueba que están todos.
export const NIVELES = [
  // Nivel 1
  ['manchester-united-2026-27', 'como-2026-27', 'brighton-2026-27', 'atletico-madrid-2026-27', 'leeds-2000-01', 'schalke-2010-11', 'villarreal-2005-06', 'girona-2023-24', 'real-sociedad-2002-03', 'celtic-2002-03'],
  // Nivel 2
  ['athletic-2011-12', 'turquia-2002', 'liverpool-2004-05', 'leicester-2015-16', 'manchester-city-2026-27', 'uruguay-2010', 'bayern-2026-27', 'roma-2000-01', 'galatasaray-1999-00', 'lyon-2005-06'],
  // Nivel 3
  ['croacia-1998', 'santos-2011', 'alemania-2002', 'borussia-dortmund-2011-12', 'arsenal-2026-27', 'republica-checa-2004', 'werder-bremen-2003-04', 'portugal-2004', 'real-madrid-2026-27', 'paises-bajos-1998'],
  // Nivel 4
  ['marruecos-2022', 'tottenham-2018-19', 'zenit-2007-08', 'deportivo-1999-00', 'grecia-2004', 'atalanta-2023-24', 'paises-bajos-2010', 'river-plate-2018', 'napoles-2022-23', 'barcelona-2026-27'],
  // Nivel 5
  ['psv-2004-05', 'valencia-2003-04', 'belgica-2018', 'sevilla-2006-07', 'boca-juniors-2000-01', 'brasil-1998', 'monaco-2016-17', 'chile-2015', 'croacia-2018', 'argentina-2014', 'real-madrid-2001-02'],
  // Nivel 6
  ['ajax-2018-19', 'portugal-2016', 'flamengo-2019', 'inglaterra-2020', 'porto-2003-04', 'psg-2026-27', 'real-madrid-2002-03', 'lazio-1999-00', 'barcelona-2015-16', 'chelsea-2020-21'],
  // Nivel 7
  ['milan-2006-07', 'chelsea-2004-05', 'bayer-leverkusen-2023-24', 'bayern-2000-01', 'juventus-2016-17', 'atletico-madrid-2013-14', 'arsenal-2003-04', 'real-madrid-2013-14', 'francia-2006', 'alemania-1996'],
  // Nivel 8
  ['manchester-city-2017-18', 'barcelona-2005-06', 'juventus-2002-03', 'milan-2002-03', 'manchester-united-2007-08', 'italia-2020', 'liverpool-2019-20', 'real-madrid-2016-17', 'liverpool-2018-19', 'real-madrid-2021-22'],
  // Nivel 9
  ['brasil-2002', 'francia-2000', 'inter-2009-10', 'espana-2024', 'espana-2026', 'barcelona-2014-15', 'francia-2018', 'argentina-2022', 'bayern-2019-20', 'italia-2006'],
  // Nivel 10
  ['francia-1998', 'espana-2008', 'barcelona-2008-09', 'manchester-city-2022-23', 'psg-2024-25', 'alemania-2014', 'espana-2012', 'bayern-2012-13', 'barcelona-2010-11', 'espana-2010'],
];

// Grupo de un equipo cuando lo elige el usuario: 1 los mejores (los rivales del nivel 10) y 10 los más flojos.
export const grupoDe = (id) => NIVELES.length - NIVELES.findIndex((ids) => ids.includes(id));
export const equiposDelGrupo = (grupo) => NIVELES[NIVELES.length - grupo];
