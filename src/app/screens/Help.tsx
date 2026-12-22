import type { ReactNode } from 'react'
import { Header, Screen } from '../ui'

/** Section dépliable (élément natif <details>). */
function Section({ emoji, title, children }: { emoji: string; title: string; children: ReactNode }) {
  return (
    <details className="group overflow-hidden rounded-[18px] border border-bordure bg-carte">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
        <span className="text-2xl leading-none" aria-hidden="true">{emoji}</span>
        <span className="flex-1">{title}</span>
        <span className="text-texte-2 transition-transform group-open:rotate-90" aria-hidden="true">›</span>
      </summary>
      <div className="flex flex-col gap-2.5 border-t border-bordure px-4 py-3.5 text-[15px] leading-[1.5] [&_b]:font-semibold [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </details>
  )
}

/** Aide interne (menu ☰ → Aide). */
export function Help() {
  return (
    <Screen header={<Header title="Aide" />}>
      <p className="text-texte-2">Touchez un sujet pour le déplier.</p>

      <Section emoji="🏠" title="Accueil : trouver une idée en quelques touches">
        <p>Choisissez une <b>catégorie</b> (Type de plat, Appareil…), puis un <b>critère</b> (Plat, Four…) : les recettes correspondantes s’affichent.</p>
        <ul>
          <li><b>+ Affiner</b> ajoute un autre filtre, par exemple Plat puis Air Fryer. Le nombre sur chaque carte tient compte des filtres déjà choisis.</li>
          <li>Touchez une pastille (« Plat × ») pour retirer ce filtre.</li>
          <li>La carte <b>🧪 #à tester</b> montre directement les recettes portant cette étiquette.</li>
          <li><b>🎲 Tirer une idée au hasard</b> lance le tirage parmi les plats.</li>
          <li>Le bouton retour remonte d’une étape à la fois.</li>
        </ul>
      </Section>

      <Section emoji="📋" title="Idées : rechercher, filtrer, trier">
        <ul>
          <li>La <b>recherche</b> porte sur le nom et la note, sans tenir compte des accents ni des majuscules.</li>
          <li><b>Filtres</b> ouvre tous les critères et étiquettes. Les raccourcis <b>Plat</b> et <b>Rapide</b> filtrent en une touche.</li>
          <li>Plusieurs critères d’une même catégorie s’additionnent (Four <i>ou</i> Air Fryer) ; des catégories différentes se cumulent (Plat <i>et</i> Four).</li>
          <li><b>Tri</b> : derniers ajouts ou alphabétique. Le choix vaut aussi pour les listes de l’accueil.</li>
          <li>Sur chaque carte, la dernière ligne indique l’origine : 🔗 site d’un lien, 📖 livre ou autre.</li>
        </ul>
      </Section>

      <Section emoji="➕" title="Ajouter, modifier, dupliquer une idée">
        <ul>
          <li><b>+</b> (onglet Idées) ouvre le formulaire. Seul le nom est obligatoire.</li>
          <li>Si une idée au nom proche existe déjà, un avertissement s’affiche (l’enregistrement reste possible).</li>
          <li><b>Partager depuis le téléphone</b> : sur une recette (Cookomix, Instagram…), touchez Partager puis <b>La Popote</b>. Le nom et l’origine sont préremplis. Il faut avoir installé l’application (voir plus bas).</li>
          <li><b>Dupliquer</b> (fiche d’une idée) crée une variante préremplie : quiche aux poireaux → quiche aux lardons.</li>
          <li>Le menu ☰ reste accessible pendant une modification : en revenant, le formulaire est retrouvé tel quel.</li>
        </ul>
      </Section>

      <Section emoji="🎲" title="Au hasard : le tirage">
        <p>Le tirage propose une idée au hasard parmi celles du <b>type</b> choisi en haut (Entrée, Plat, Dessert…). <b>Une autre !</b> en tire une nouvelle, sans reproposer la précédente.</p>
        <ul>
          <li>Lancé depuis une liste filtrée (Idées ou accueil), le tirage <b>garde ces filtres</b> : par exemple Plat + Air Fryer.</li>
          <li>Les onglets en haut sont les critères de la <b>catégorie du tirage</b>, « Type de plat » par défaut. Pour en changer : Critères et étiquettes → <b>Modifier</b> sur une catégorie → <b>Utiliser pour « Au hasard »</b>.</li>
          <li>Pour <b>masquer un onglet</b> (par exemple Apéro) : Critères et étiquettes, touchez le <b>🎲</b> à droite du critère. Dé en couleur = proposé, dé grisé = masqué.</li>
          <li>L’onglet <b>Plat</b> est sélectionné par défaut, même si son nom contient un emoji.</li>
        </ul>
      </Section>

      <Section emoji="📅" title="Planning de la semaine">
        <ul>
          <li>Chaque jour a deux cases, <b>midi</b> et <b>soir</b>. Touchez une case pour y mettre une <b>idée</b> ou un <b>texte libre</b> (« Restes, chez mamie… »).</li>
          <li>Touchez le <b>nom du jour</b> pour le nommer (« Anniversaire de Léa ») : le jour est alors mis en évidence.</li>
          <li>Depuis une case remplie : voir l’idée, modifier, <b>déplacer</b> (ou <b>échanger</b> si la case visée est occupée), vider.</li>
          <li><b>Planifier</b> depuis la fiche d’une idée ou depuis le tirage propose la prochaine case libre.</li>
          <li>Flèches ‹ › pour changer de semaine, <b>Aujourd’hui</b> pour revenir à la semaine en cours.</li>
        </ul>
      </Section>

      <Section emoji="🏷️" title="Critères, catégories et étiquettes">
        <p>Les <b>critères</b> (Plat, Four, Rapide…) sont rangés en <b>catégories</b> (Type de plat, Appareil, Temps…). Les <b>étiquettes</b> (#Soir, #à tester…) sont libres : on les crée en les tapant dans le formulaire d’une idée.</p>
        <ul>
          <li>Menu ☰ → <b>Critères et étiquettes</b> : renommer, ajouter, supprimer, réordonner en faisant glisser la poignée ⠿.</li>
          <li><b>Modifier</b> une catégorie permet aussi de choisir son <b>emoji</b>, affiché sur sa carte de l’accueil.</li>
          <li>Renommer une étiquette avec le nom d’une autre propose de les <b>fusionner</b>.</li>
          <li>Supprimer un critère ou une étiquette le retire des idées, qui restent dans la liste.</li>
        </ul>
      </Section>

      <Section emoji="🗑️" title="Corbeille">
        <p>Une idée supprimée part dans la <b>corbeille</b> (menu ☰), où elle peut être restaurée pendant <b>30 jours</b>. Elle est ensuite effacée automatiquement, la nuit. Si elle était au planning, son nom y reste en texte libre.</p>
      </Section>

      <Section emoji="📱" title="Installer l’application sur le téléphone">
        <p>Dans Chrome sur Android, ouvrez La Popote puis menu ⋮ → <b>Installer l’application</b> (ou « Ajouter à l’écran d’accueil »). L’icône apparaît comme une application, et La Popote devient disponible dans le menu <b>Partager</b>.</p>
        <p>Dans <b>Réglages</b>, indiquez votre prénom : il s’affiche sur les idées que vous ajoutez.</p>
      </Section>
    </Screen>
  )
}
