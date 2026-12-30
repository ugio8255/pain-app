// Rafraîchi classique du levain madre : 1 part de levain, 1 de farine, 0,5 d'eau.
export function nourrirDepuisLevain(levain) {
  return { levain, farine: levain, eau: levain / 2, total: levain * 2.5 }
}

export function nourrirPourObtenir(besoin, reserve) {
  return nourrirDepuisLevain((besoin + reserve) / 2.5)
}

const RAF = '50 g de levain + 50 g de farine de force + 25 g d’eau'

export const CREATION = [
  { jour: 1, titre: 'Première pâte', gestes: '50 g de farine complète + 50 g de farine de force + 50 g d’eau à 28 °C. Pétrir en boule ferme.', repos: '48 h à 24–26 °C, bocal couvert sans serrer.' },
  { jour: 2, titre: 'Repos', gestes: 'Ne rien ajouter.', repos: 'Quelques bulles ou une odeur forte sont normales.' },
  { jour: 3, titre: 'Premier rafraîchi', gestes: `Retirer la croûte, prélever le cœur : ${RAF}.`, repos: '24 h à 24–26 °C.' },
  { jour: 4, titre: 'Rafraîchi', gestes: `${RAF}. Jeter le reste.`, repos: '24 h. Une activité en baisse est normale à ce stade.' },
  { jour: 5, titre: 'Rafraîchi', gestes: `${RAF}.`, repos: '24 h. L’odeur devient plus lactée.' },
  { jour: 6, titre: 'Rafraîchi', gestes: `${RAF}.`, repos: '24 h. Marquer le niveau avec un élastique.' },
  { jour: 7, titre: 'Rafraîchi', gestes: `${RAF}.`, repos: '24 h. Il devrait commencer à gonfler franchement.' },
  { jour: 8, titre: 'Deux rafraîchis par jour', gestes: `Matin et soir : ${RAF}.`, repos: '12 h entre chaque, à 26 °C.' },
  { jour: 9, titre: 'Deux rafraîchis', gestes: `Matin et soir : ${RAF}.`, repos: 'Noter le temps qu’il met à doubler.' },
  { jour: 10, titre: 'Deux rafraîchis', gestes: `Matin et soir : ${RAF}.`, repos: 'Ce temps devrait raccourcir de jour en jour.' },
  { jour: 11, titre: 'Deux rafraîchis', gestes: `Matin et soir : ${RAF}.`, repos: 'Alvéoles fines et allongées, odeur douce.' },
  { jour: 12, titre: 'Deux rafraîchis', gestes: `Matin et soir : ${RAF}.`, repos: 'L’odeur doit tendre vers le yaourt, sans vinaigre.' },
  { jour: 13, titre: 'Deux rafraîchis', gestes: `Matin et soir : ${RAF}.`, repos: 'Noter le temps exact pour doubler.' },
  { jour: 14, titre: 'Test de force', gestes: `${RAF}, à 26–28 °C.`, repos: 'Prêt seulement s’il double en 3 à 4 h, plusieurs fois de suite, avec une odeur de yaourt et pas de vinaigre. Sinon, continuer deux rafraîchis par jour : c’est fréquent.' },
]
