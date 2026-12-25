/**
 * Comprehensive African & classic tailoring garment directory.
 * Supports fast accent-insensitive search, regional origins, categories,
 * and automatic persistence of newly typed garments in localStorage.
 */

export type GarmentCatalogCategoryId =
  | 'custom'
  | 'traditionnel'
  | 'homme'
  | 'femme'
  | 'ceremonie'
  | 'enfant'
  | 'groupe'
  | 'retouche';

export interface GarmentCatalogCategory {
  id: GarmentCatalogCategoryId;
  label: string;
}

export interface GarmentCatalogEntry {
  id: string;
  label: string;
  categoryId: GarmentCatalogCategoryId;
  origin?: string;
  keywords?: string[];
  isCustom?: boolean;
}

export const GARMENT_DIRECTORY_STORAGE_KEY = 'cahier-tailleur-garment-directory-v1';
export const MAX_SAVED_GARMENT_DIRECTORY_ITEMS = 150;

export const GARMENT_CATALOG_CATEGORIES: GarmentCatalogCategory[] = [
  { id: 'custom', label: 'Mes ajouts' },
  { id: 'traditionnel', label: 'Boubous & Traditions' },
  { id: 'femme', label: 'Femme & Pagne' },
  { id: 'homme', label: 'Homme & Costume' },
  { id: 'ceremonie', label: 'Mariage & Cérémonie' },
  { id: 'enfant', label: 'Enfants & Bébés' },
  { id: 'groupe', label: 'Groupes & Uniformes' },
  { id: 'retouche', label: 'Retouches & Accessoires' },
];

export const BUILT_IN_GARMENT_DIRECTORY: GarmentCatalogEntry[] = [
  // Boubous & Tenues traditionnelles africaines
  { id: 'grand-boubou', label: 'Boubou grand boubou', categoryId: 'traditionnel', origin: 'Afrique de l’Ouest', keywords: ['boubou', 'trois pieces', 'bazin', 'brode'] },
  { id: 'boubou-senegalais', label: 'Boubou sénégalais', categoryId: 'traditionnel', origin: 'Sénégal', keywords: ['mbalax', 'bazin', 'wolof'] },
  { id: 'boubou-3-pieces', label: 'Boubou 3 pièces', categoryId: 'traditionnel', origin: 'Afrique de l’Ouest', keywords: ['ensemble', 'bazin', 'broderie'] },
  { id: 'boubou-bazin-riche', label: 'Boubou bazin riche', categoryId: 'traditionnel', origin: 'Mali / Sénégal', keywords: ['getzner', 'brode', 'fete'] },
  { id: 'boubou-femme-papillon', label: 'Boubou papillon', categoryId: 'traditionnel', origin: 'Afrique de l’Ouest', keywords: ['ample', 'pagne', 'soie', 'mousseline'] },
  { id: 'boubou-haoussa', label: 'Boubou haoussa', categoryId: 'traditionnel', origin: 'Cameroun / Niger / Nigeria', keywords: ['babban riga', 'nord', 'brode'] },
  { id: 'kaba-ngondo', label: 'Kaba ngondo', categoryId: 'traditionnel', origin: 'Cameroun', keywords: ['duala', 'sawa', 'robe ample', 'pagne'] },
  { id: 'kaba-droit', label: 'Kaba droit', categoryId: 'traditionnel', origin: 'Cameroun', keywords: ['robe', 'pagne'] },
  { id: 'kaba-trapeze', label: 'Kaba trapèze', categoryId: 'traditionnel', origin: 'Cameroun', keywords: ['robe', 'pagne'] },
  { id: 'kaba-dentelle', label: 'Kaba en dentelle', categoryId: 'traditionnel', origin: 'Cameroun', keywords: ['ceremonie', 'fete'] },
  { id: 'toghu-cameroun', label: 'Toghu (tenue royale)', categoryId: 'traditionnel', origin: 'Cameroun', keywords: ['grassfields', 'bamileke', 'bamenda', 'brode'] },
  { id: 'ensemble-ndop', label: 'Ensemble Ndop', categoryId: 'traditionnel', origin: 'Cameroun', keywords: ['bamileke', 'tissu traditionnel', 'bleu blanc'] },
  { id: 'sanja-cameroun', label: 'Sanja', categoryId: 'traditionnel', origin: 'Cameroun', keywords: ['sawa', 'duala', 'pagne homme'] },
  { id: 'obom-cameroun', label: 'Tenue Obom', categoryId: 'traditionnel', origin: 'Cameroun', keywords: ['ecorce', 'beti', 'ekang'] },
  { id: 'agbada', label: 'Agbada', categoryId: 'traditionnel', origin: 'Nigeria / Bénin / Togo', keywords: ['grand boubou', 'yoruba', 'brode'] },
  { id: 'dashiki', label: 'Dashiki', categoryId: 'traditionnel', origin: 'Afrique de l’Ouest', keywords: ['danshiki', 'tunique', 'imprime'] },
  { id: 'kaftan', label: 'Kaftan', categoryId: 'traditionnel', origin: 'Afrique & Maghreb', keywords: ['caftan', 'tunique longue', 'brode'] },
  { id: 'caftan-marocain', label: 'Caftan marocain', categoryId: 'traditionnel', origin: 'Maroc', keywords: ['kaftan', 'sfifa', 'soiree'] },
  { id: 'takchita', label: 'Takchita', categoryId: 'traditionnel', origin: 'Maroc', keywords: ['caftan', 'ceinture', 'mariage'] },
  { id: 'gandoura', label: 'Gandoura', categoryId: 'traditionnel', origin: 'Sahel & Maghreb', keywords: ['nord cameroun', 'tchad', 'niger'] },
  { id: 'djellaba', label: 'Djellaba', categoryId: 'traditionnel', origin: 'Maghreb', keywords: ['jelaba', 'capuche', 'longue'] },
  { id: 'jabador', label: 'Jabador', categoryId: 'traditionnel', origin: 'Maroc', keywords: ['homme', '2 pieces', 'fete'] },
  { id: 'abaya', label: 'Abaya', categoryId: 'traditionnel', origin: 'Afrique & Orient', keywords: ['robe longue', 'voile', 'modeste'] },
  { id: 'jilbab', label: 'Jilbab', categoryId: 'traditionnel', origin: 'Afrique & Orient', keywords: ['tenue longue', 'modeste'] },
  { id: 'qamis-thobe', label: 'Qamis / Thobe', categoryId: 'traditionnel', origin: 'Sahel & Orient', keywords: ['jalabiya', 'tunique longue', 'priere'] },
  { id: 'jalabiya', label: 'Jalabiya', categoryId: 'traditionnel', origin: 'Tchad / Soudan / Nord', keywords: ['gandoura', 'tunique'] },
  { id: 'iro-buba', label: 'Iro et Buba', categoryId: 'traditionnel', origin: 'Nigeria', keywords: ['yoruba', 'pagne', 'blouse'] },
  { id: 'buba-sokoto', label: 'Buba et Sokoto', categoryId: 'traditionnel', origin: 'Nigeria / Cameroun', keywords: ['homme', 'pantalon', 'tunique'] },
  { id: 'isiagu', label: 'Isiagu (tête de lion)', categoryId: 'traditionnel', origin: 'Nigeria', keywords: ['igbo', 'velours', 'ceremonie'] },
  { id: 'kente-tenue', label: 'Tenue en Kente', categoryId: 'traditionnel', origin: 'Ghana / Côte d’Ivoire', keywords: ['tisse', 'royal', 'pagne'] },
  { id: 'tenue-bogolan', label: 'Tenue en Bogolan', categoryId: 'traditionnel', origin: 'Mali', keywords: ['coton', 'artisanal', 'boue'] },
  { id: 'faso-dan-fani', label: 'Tenue Faso Dan Fani', categoryId: 'traditionnel', origin: 'Burkina Faso', keywords: ['pagne tisse', 'coton'] },
  { id: 'pagne-baoule', label: 'Tenue pagne tissé Baoulé', categoryId: 'traditionnel', origin: 'Côte d’Ivoire', keywords: ['kita', 'tisse', 'ceremonie'] },
  { id: 'kitenge-tenue', label: 'Tenue Kitenge', categoryId: 'traditionnel', origin: 'Afrique de l’Est / RDC', keywords: ['liputa', 'pagne'] },
  { id: 'liputa-congo', label: 'Liputa (3 pagnes)', categoryId: 'traditionnel', origin: 'RDC / Congo', keywords: ['femme', 'pagne', 'congolais'] },
  { id: 'kanzu', label: 'Kanzu', categoryId: 'traditionnel', origin: 'Afrique de l’Est', keywords: ['tunique blanche', 'ouganda', 'tanzanie'] },
  { id: 'habesha-kemis', label: 'Habesha Kemis', categoryId: 'traditionnel', origin: 'Éthiopie / Érythrée', keywords: ['robe blanche', 'tisse', 'brode'] },

  // Femme & Pagne
  { id: 'complet-pagne', label: 'Complet pagne (3 pièces)', categoryId: 'femme', origin: 'Afrique', keywords: ['jupe', 'haut', 'foulard', 'wax'] },
  { id: 'taille-basse', label: 'Taille basse', categoryId: 'femme', origin: 'Sénégal / Mali / Guinée', keywords: ['femme', 'jupe longue', 'haut cintre'] },
  { id: 'robe-pagne-wax', label: 'Robe en pagne wax', categoryId: 'femme', origin: 'Afrique', keywords: ['wax', 'robe', 'quotidien'] },
  { id: 'robe-sirene', label: 'Robe sirène', categoryId: 'femme', origin: 'Moderne & Pagne', keywords: ['soiree', 'mariage', 'fitee'] },
  { id: 'robe-droite', label: 'Robe droite pagne', categoryId: 'femme', origin: 'Afrique', keywords: ['bureau', 'crayon', 'classique'] },
  { id: 'robe-evasee', label: 'Robe évasée', categoryId: 'femme', origin: 'Afrique & Moderne', keywords: ['patineuse', 'cintree', 'fete'] },
  { id: 'robe-bustier', label: 'Robe bustier', categoryId: 'femme', origin: 'Soirée', keywords: ['sans bretelles', 'soiree', 'fete'] },
  { id: 'robe-portefeuille', label: 'Robe portefeuille', categoryId: 'femme', origin: 'Moderne', keywords: ['cache coeur', 'ceinture'] },
  { id: 'robe-longue-soiree', label: 'Robe longue de soirée', categoryId: 'femme', origin: 'Gala', keywords: ['ceremonie', 'dentelle', 'satin'] },
  { id: 'robe-midi', label: 'Robe midi', categoryId: 'femme', origin: 'Bureau & Sortie', keywords: ['mi longue', 'wax', 'tissu'] },
  { id: 'robe-chemise', label: 'Robe chemise', categoryId: 'femme', origin: 'Moderne', keywords: ['boutons', 'wax', 'lin'] },
  { id: 'robe-moulante', label: 'Robe moulante', categoryId: 'femme', origin: 'Moderne', keywords: ['near body', 'fitee'] },
  { id: 'robe-cape', label: 'Robe cape', categoryId: 'femme', origin: 'Cérémonie', keywords: ['manches cape', 'elegante'] },
  { id: 'robe-dos-nu', label: 'Robe dos nu', categoryId: 'femme', origin: 'Soirée', keywords: ['soiree', 'gala'] },
  { id: 'robe-princesse', label: 'Robe princesse', categoryId: 'femme', origin: 'Cérémonie', keywords: ['ample', 'fete', 'bouffante'] },
  { id: 'robe-fendue', label: 'Robe fendue', categoryId: 'femme', origin: 'Soirée & Pagne', keywords: ['fente', 'wax', 'soiree'] },
  { id: 'robe-dentelle-guipure', label: 'Robe en dentelle / guipure', categoryId: 'femme', origin: 'Afrique', keywords: ['cord lace', 'ceremonie', 'aso ebi'] },
  { id: 'robe-soie-satin', label: 'Robe en soie / satin', categoryId: 'femme', origin: 'Soirée', keywords: ['fluide', 'ceremonie'] },
  { id: 'jupe-droite', label: 'Jupe droite pagne', categoryId: 'femme', origin: 'Afrique', keywords: ['crayon', 'bureau', 'wax'] },
  { id: 'jupe-sirene', label: 'Jupe sirène', categoryId: 'femme', origin: 'Afrique', keywords: ['longue', 'fete', 'pagne'] },
  { id: 'jupe-plissee', label: 'Jupe plissée', categoryId: 'femme', origin: 'Moderne & Pagne', keywords: ['plis', 'wax'] },
  { id: 'jupe-portefeuille', label: 'Jupe portefeuille', categoryId: 'femme', origin: 'Afrique', keywords: ['nouee', 'pagne'] },
  { id: 'jupe-evasee-midi', label: 'Jupe évasée midi', categoryId: 'femme', origin: 'Moderne', keywords: ['ample', 'wax'] },
  { id: 'jupe-longue', label: 'Jupe longue', categoryId: 'femme', origin: 'Afrique', keywords: ['maxijupe', 'pagne'] },
  { id: 'tailleur-jupe', label: 'Tailleur jupe droite', categoryId: 'femme', origin: 'Bureau', keywords: ['veste', 'jupe', 'ensemble'] },
  { id: 'tailleur-pantalon', label: 'Tailleur pantalon', categoryId: 'femme', origin: 'Bureau', keywords: ['veste', 'pantalon', 'ensemble'] },
  { id: 'ensemble-pantalon-pagne', label: 'Ensemble pantalon pagne', categoryId: 'femme', origin: 'Afrique', keywords: ['wax', 'tunique', '2 pieces'] },
  { id: 'combinaison-pagne', label: 'Combinaison pagne', categoryId: 'femme', origin: 'Afrique', keywords: ['jumpsuit', 'wax', 'soiree'] },
  { id: 'combinaison-pantalon', label: 'Combinaison pantalon', categoryId: 'femme', origin: 'Moderne', keywords: ['jumpsuit', 'classique'] },
  { id: 'combishort-wax', label: 'Combishort en wax', categoryId: 'femme', origin: 'Moderne', keywords: ['short', 'pagne'] },
  { id: 'haut-peplum', label: 'Haut péplum', categoryId: 'femme', origin: 'Afrique', keywords: ['basque', 'pagne', 'dentelle'] },
  { id: 'blouse-pagne', label: 'Blouse / Haut en pagne', categoryId: 'femme', origin: 'Afrique', keywords: ['mariniere', 'wax'] },
  { id: 'chemisier-coton', label: 'Chemisier blanc coton', categoryId: 'femme', origin: 'Bureau', keywords: ['chemise femme', 'bureau'] },
  { id: 'corsage-dentelle', label: 'Corsage en dentelle', categoryId: 'femme', origin: 'Cérémonie', keywords: ['haut', 'brode'] },
  { id: 'kimono-pagne', label: 'Kimono en pagne', categoryId: 'femme', origin: 'Afrique & Moderne', keywords: ['veste ouverte', 'wax'] },
  { id: 'pantalon-taille-haute-f', label: 'Pantalon taille haute femme', categoryId: 'femme', origin: 'Moderne', keywords: ['palazzo', 'large'] },
  { id: 'pantalon-palazzo', label: 'Pantalon palazzo', categoryId: 'femme', origin: 'Afrique & Moderne', keywords: ['large', 'wax', 'fluide'] },
  { id: 'short-taille-haute', label: 'Short taille haute pagne', categoryId: 'femme', origin: 'Moderne', keywords: ['wax', 'ete'] },
  { id: 'cape-pagne', label: 'Veste cape / Blazer pagne', categoryId: 'femme', origin: 'Moderne', keywords: ['veste', 'bureau', 'wax'] },

  // Homme & Costume
  { id: 'ensemble-senator', label: 'Ensemble Senator', categoryId: 'homme', origin: 'Nigeria / Cameroun', keywords: ['homme', 'chic', '2 pieces', 'tunique'] },
  { id: 'ensemble-atiku', label: 'Ensemble Atiku', categoryId: 'homme', origin: 'Nigeria / Cameroun', keywords: ['coton', 'brode', 'homme'] },
  { id: 'tunique-africaine', label: 'Tunique africaine', categoryId: 'homme', origin: 'Afrique', keywords: ['ensemble', 'pantalon', 'brode'] },
  { id: 'tunique-col-mao', label: 'Tunique col mao', categoryId: 'homme', origin: 'Afrique & Moderne', keywords: ['col officier', 'bazin', 'lin'] },
  { id: 'tunique-brodee', label: 'Tunique brodée manche longue', categoryId: 'homme', origin: 'Afrique', keywords: ['ceremonie', 'bazin', 'coton'] },
  { id: 'ensemble-lin-homme', label: 'Ensemble en lin homme', categoryId: 'homme', origin: 'Afrique', keywords: ['chemise', 'pantalon', 'leger'] },
  { id: 'ensemble-demi-saison', label: 'Ensemble manche courte', categoryId: 'homme', origin: 'Afrique', keywords: ['tunique courte', 'pantalon'] },
  { id: 'chemise-wax', label: 'Chemise en pagne wax', categoryId: 'homme', origin: 'Afrique', keywords: ['imprime', 'manche courte', 'longue'] },
  { id: 'chemise-col-mao', label: 'Chemise col mao', categoryId: 'homme', origin: 'Moderne', keywords: ['col officier', 'lin', 'coton'] },
  { id: 'chemise-bogolan', label: 'Chemise en bogolan', categoryId: 'homme', origin: 'Mali', keywords: ['artisanal', 'coton'] },
  { id: 'chemise-kente', label: 'Chemise en kente', categoryId: 'homme', origin: 'Ghana / Côte d’Ivoire', keywords: ['tisse', 'fete'] },
  { id: 'chemise-slim', label: 'Chemise slim classique', categoryId: 'homme', origin: 'Bureau', keywords: ['popeline', 'coton', 'bureau'] },
  { id: 'chemise-manche-courte', label: 'Chemise manche courte', categoryId: 'homme', origin: 'Quotidien', keywords: ['coton', 'lin', 'wax'] },
  { id: 'chemise-brodee', label: 'Chemise brodée', categoryId: 'homme', origin: 'Afrique', keywords: ['motifs', 'fete'] },
  { id: 'costume-2-pieces', label: 'Costume 2 pièces', categoryId: 'homme', origin: 'Classique', keywords: ['veste', 'pantalon', 'bureau'] },
  { id: 'costume-3-pieces', label: 'Costume 3 pièces', categoryId: 'homme', origin: 'Classique', keywords: ['veste', 'gilet', 'pantalon', 'mariage'] },
  { id: 'smoking', label: 'Smoking', categoryId: 'homme', origin: 'Gala & Mariage', keywords: ['tuxedo', 'revers satin', 'soiree'] },
  { id: 'blazer-homme', label: 'Blazer / Veste de costume', categoryId: 'homme', origin: 'Classique', keywords: ['veste', 'cintree'] },
  { id: 'veste-africaine', label: 'Veste africaine (abacost)', categoryId: 'homme', origin: 'Afrique centrale', keywords: ['col mao', 'safari', 'veste'] },
  { id: 'veste-nehru', label: 'Veste Nehru / Col officier', categoryId: 'homme', origin: 'Moderne', keywords: ['costume', 'ceremonie'] },
  { id: 'veste-ndop', label: 'Veste avec parement Ndop', categoryId: 'homme', origin: 'Cameroun', keywords: ['costume', 'tradition'] },
  { id: 'gilet-costume', label: 'Gilet de costume', categoryId: 'homme', origin: 'Classique', keywords: ['sans manche', '3 pieces'] },
  { id: 'pantalon-classique', label: 'Pantalon classique', categoryId: 'homme', origin: 'Bureau', keywords: ['pince', 'toile', 'laine'] },
  { id: 'pantalon-chino', label: 'Pantalon chino', categoryId: 'homme', origin: 'Moderne', keywords: ['coton', 'cintre'] },
  { id: 'pantalon-cargo', label: 'Pantalon cargo', categoryId: 'homme', origin: 'Moderne', keywords: ['poches', 'toile'] },
  { id: 'pantalon-pagne-h', label: 'Pantalon en pagne / lin', categoryId: 'homme', origin: 'Afrique', keywords: ['wax', 'leger'] },
  { id: 'sarouel', label: 'Sarouel', categoryId: 'homme', origin: 'Afrique & Orient', keywords: ['ample', 'traditionnel'] },
  { id: 'polo-wax', label: 'Polo détails wax / brodé', categoryId: 'homme', origin: 'Afrique', keywords: ['casual', 'coton'] },
  { id: 'bomber-wax', label: 'Blouson / Bomber wax', categoryId: 'homme', origin: 'Moderne', keywords: ['veste', 'streetwear'] },
  { id: 'manteau-court-h', label: 'Manteau court homme', categoryId: 'homme', origin: 'Moderne', keywords: ['veste longue'] },

  // Mariage, Dot & Cérémonie
  { id: 'robe-mariee', label: 'Robe de mariée', categoryId: 'ceremonie', origin: 'Mariage', keywords: ['blanche', 'dentelle', 'traine'] },
  { id: 'robe-mariage-coutumier', label: 'Robe de mariage coutumier', categoryId: 'ceremonie', origin: 'Afrique', keywords: ['dot', 'traditionnel', 'pagne'] },
  { id: 'tenue-dot-femme', label: 'Tenue de dot femme', categoryId: 'ceremonie', origin: 'Afrique', keywords: ['fiancailles', 'tradition', 'kaba', 'dentelle'] },
  { id: 'tenue-dot-homme', label: 'Tenue de dot homme', categoryId: 'ceremonie', origin: 'Afrique', keywords: ['fiancailles', 'ndop', 'toghu', 'senator'] },
  { id: 'couple-assorti', label: 'Ensemble couple assorti', categoryId: 'ceremonie', origin: 'Afrique', keywords: ['homme femme', 'pagne', 'mariage', 'saint valentin'] },
  { id: 'costume-mariage', label: 'Costume de mariage', categoryId: 'ceremonie', origin: 'Mariage', keywords: ['marie', '3 pieces', 'smoking'] },
  { id: 'boubou-ceremonie', label: 'Boubou de cérémonie', categoryId: 'ceremonie', origin: 'Afrique', keywords: ['bazin', 'brode', 'fete'] },
  { id: 'demoiselle-honneur', label: 'Robe demoiselle d’honneur', categoryId: 'ceremonie', origin: 'Mariage', keywords: ['cortege', 'bridesmaid', 'satin'] },
  { id: 'garcon-honneur', label: 'Tenue garçon d’honneur', categoryId: 'ceremonie', origin: 'Mariage', keywords: ['cortege', 'costume', 'tunique'] },
  { id: 'tenue-bapteme', label: 'Tenue de baptême', categoryId: 'ceremonie', origin: 'Cérémonie', keywords: ['blanc', 'fete', 'famille'] },
  { id: 'tenue-communion', label: 'Tenue de communion', categoryId: 'ceremonie', origin: 'Cérémonie', keywords: ['aube', 'blanc', 'eglise'] },
  { id: 'tenue-tabaski-aid', label: 'Tenue de Tabaski / Aïd', categoryId: 'ceremonie', origin: 'Afrique', keywords: ['fete', 'bazin', 'boubou', 'kaftan'] },
  { id: 'tenue-noel', label: 'Tenue de fête / Noël', categoryId: 'ceremonie', origin: 'Afrique', keywords: ['soiree', 'famille', 'pagne'] },
  { id: 'tenue-deuil', label: 'Tenue de deuil / veillée', categoryId: 'ceremonie', origin: 'Afrique', keywords: ['noir', 'blanc', 'pagne uni'] },
  { id: 'aso-ebi', label: 'Tenue Aso Ebi', categoryId: 'ceremonie', origin: 'Nigeria / Afrique', keywords: ['dentelle', 'gele', 'famille'] },

  // Enfants & Bébés
  { id: 'robe-enfant-pagne', label: 'Robe enfant en pagne', categoryId: 'enfant', origin: 'Enfant', keywords: ['fille', 'wax', 'fete'] },
  { id: 'kaba-fille', label: 'Kaba petite fille', categoryId: 'enfant', origin: 'Cameroun', keywords: ['fille', 'tradition'] },
  { id: 'boubou-enfant', label: 'Ensemble boubou enfant', categoryId: 'enfant', origin: 'Afrique', keywords: ['garcon', 'bazin', 'fete'] },
  { id: 'chemise-enfant-wax', label: 'Chemise enfant wax', categoryId: 'enfant', origin: 'Enfant', keywords: ['garcon', 'pagne'] },
  { id: 'pantalon-enfant', label: 'Pantalon enfant', categoryId: 'enfant', origin: 'Enfant', keywords: ['ecole', 'fete'] },
  { id: 'costume-enfant', label: 'Costume enfant', categoryId: 'enfant', origin: 'Enfant', keywords: ['mariage', 'cortege', 'garcon'] },
  { id: 'uniforme-scolaire-g', label: 'Uniforme scolaire garçon', categoryId: 'enfant', origin: 'École', keywords: ['ecole', 'kaki', 'chemise', 'short'] },
  { id: 'uniforme-scolaire-f', label: 'Uniforme scolaire fille', categoryId: 'enfant', origin: 'École', keywords: ['ecole', 'robe', 'jupe'] },
  { id: 'barboteuse-wax', label: 'Barboteuse bébé wax', categoryId: 'enfant', origin: 'Bébé', keywords: ['bebe', 'pagne', 'bapteme'] },

  // Groupes & Uniformes
  { id: 'tenue-chorale', label: 'Tenue de chorale', categoryId: 'groupe', origin: 'Église / Groupe', keywords: ['lot', 'uniforme', 'pagne'] },
  { id: 'tenue-association', label: 'Tenue d’association / tontine', categoryId: 'groupe', origin: 'Afrique', keywords: ['reunion', 'pagne', 'groupe', '8 mars'] },
  { id: 'tenue-8-mars', label: 'Tenue du 8 mars (pagne)', categoryId: 'groupe', origin: 'Cameroun / Afrique', keywords: ['journee femme', 'pagne', 'lot'] },
  { id: 'uniforme-entreprise', label: 'Uniforme d’entreprise', categoryId: 'groupe', origin: 'Travail', keywords: ['equipe', 'societe', 'lot'] },
  { id: 'blouse-medicale', label: 'Blouse médicale', categoryId: 'groupe', origin: 'Santé', keywords: ['infirmier', 'medecin', 'hopital'] },
  { id: 'tablier-pro', label: 'Tablier professionnel', categoryId: 'groupe', origin: 'Travail', keywords: ['restaurant', 'cuisine', 'salon'] },
  { id: 'toge-ceremonie', label: 'Toge de soutenance / cérémonie', categoryId: 'groupe', origin: 'Université', keywords: ['diplome', 'avocat', 'pasteur'] },

  // Retouches & Accessoires
  { id: 'retouche-ourlet', label: 'Retouche ourlet', categoryId: 'retouche', origin: 'Retouche', keywords: ['raccourcir', 'pantalon', 'robe'] },
  { id: 'retouche-cintrage', label: 'Retouche taille / cintrage', categoryId: 'retouche', origin: 'Retouche', keywords: ['ajuster', 'resserrer'] },
  { id: 'changement-fermeture', label: 'Changement fermeture éclair', categoryId: 'retouche', origin: 'Retouche', keywords: ['zip', 'braguette'] },
  { id: 'ajustement-manches', label: 'Ajustement manches', categoryId: 'retouche', origin: 'Retouche', keywords: ['reprendre', 'raccourcir'] },
  { id: 'doublure-vetement', label: 'Pose de doublure', categoryId: 'retouche', origin: 'Finition', keywords: ['interieur', 'robe', 'veste'] },
  { id: 'gele-foulard', label: 'Gele / Attache foulard', categoryId: 'retouche', origin: 'Accessoire', keywords: ['tete', 'mariage', 'pagne'] },
  { id: 'foulard-turban', label: 'Foulard / Turban assorti', categoryId: 'retouche', origin: 'Accessoire', keywords: ['tete', 'wax'] },
  { id: 'cravate-noeud-wax', label: 'Cravate / Nœud papillon wax', categoryId: 'retouche', origin: 'Accessoire', keywords: ['homme', 'mariage', 'pochette'] },
  { id: 'pochette-costume', label: 'Pochette de costume', categoryId: 'retouche', origin: 'Accessoire', keywords: ['homme', 'veste'] },
  { id: 'sac-pagne', label: 'Sac / Pochette en pagne', categoryId: 'retouche', origin: 'Accessoire', keywords: ['wax', 'femme'] },
  { id: 'babouches-assorties', label: 'Babouches assorties', categoryId: 'retouche', origin: 'Accessoire', keywords: ['boubou', 'ndop', 'pieds'] },
];

export function normalizeGarmentSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeGarmentDirectoryLabel(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 60);
}

function makeCustomId(label: string): string {
  const slug = normalizeGarmentSearch(label)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `dir:${slug || 'item'}`;
}

export function readSavedGarmentDirectory(): GarmentCatalogEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(GARMENT_DIRECTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: GarmentCatalogEntry[] = [];
    for (const item of parsed) {
      const label =
        typeof item === 'string'
          ? sanitizeGarmentDirectoryLabel(item)
          : item && typeof item.label === 'string'
            ? sanitizeGarmentDirectoryLabel(item.label)
            : '';
      if (label.length < 2) continue;
      const key = normalizeGarmentSearch(label);
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({
        id: makeCustomId(label),
        label,
        categoryId: 'custom',
        isCustom: true,
      });
      if (result.length >= MAX_SAVED_GARMENT_DIRECTORY_ITEMS) break;
    }
    return result;
  } catch {
    return [];
  }
}

export function writeSavedGarmentDirectory(entries: GarmentCatalogEntry[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const payload = entries
      .filter((e) => e.isCustom)
      .slice(0, MAX_SAVED_GARMENT_DIRECTORY_ITEMS)
      .map((e) => ({ id: e.id, label: e.label }));
    window.localStorage.setItem(GARMENT_DIRECTORY_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function isGarmentInDirectory(
  rawLabel: string,
  savedCustom: GarmentCatalogEntry[],
): boolean {
  const norm = normalizeGarmentSearch(sanitizeGarmentDirectoryLabel(rawLabel));
  if (!norm) return true;
  if (BUILT_IN_GARMENT_DIRECTORY.some((e) => normalizeGarmentSearch(e.label) === norm)) {
    return true;
  }
  return savedCustom.some((e) => normalizeGarmentSearch(e.label) === norm);
}

/**
 * Adds a garment label into the user's persistent personal directory if it
 * doesn't already exist in either the built-in African directory or custom list.
 * Returns `{ entries, added }`.
 */
export function addGarmentToDirectoryList(
  rawLabel: string,
  savedCustom: GarmentCatalogEntry[],
): { entries: GarmentCatalogEntry[]; added: GarmentCatalogEntry | null } {
  const label = sanitizeGarmentDirectoryLabel(rawLabel);
  if (label.length < 2) return { entries: savedCustom, added: null };
  if (isGarmentInDirectory(label, savedCustom)) {
    return { entries: savedCustom, added: null };
  }
  const added: GarmentCatalogEntry = {
    id: makeCustomId(label),
    label,
    categoryId: 'custom',
    isCustom: true,
  };
  const next = [added, ...savedCustom].slice(0, MAX_SAVED_GARMENT_DIRECTORY_ITEMS);
  return { entries: next, added };
}

export function removeGarmentFromDirectoryList(
  id: string,
  savedCustom: GarmentCatalogEntry[],
): GarmentCatalogEntry[] {
  return savedCustom.filter((e) => e.id !== id);
}

/**
 * Searches custom + built-in garments across label, origin, category, and keywords.
 */
export function searchGarmentDirectory(
  query: string,
  savedCustom: GarmentCatalogEntry[],
  categoryFilter: GarmentCatalogCategoryId | 'all' = 'all',
): GarmentCatalogEntry[] {
  const normQuery = normalizeGarmentSearch(query);
  const terms = normQuery ? normQuery.split(' ').filter(Boolean) : [];
  const all: GarmentCatalogEntry[] = [...savedCustom, ...BUILT_IN_GARMENT_DIRECTORY];

  return all.filter((entry) => {
    if (categoryFilter !== 'all' && entry.categoryId !== categoryFilter) {
      return false;
    }
    if (terms.length === 0) return true;
    const catLabel =
      GARMENT_CATALOG_CATEGORIES.find((c) => c.id === entry.categoryId)?.label ?? '';
    const haystack = normalizeGarmentSearch(
      [entry.label, entry.origin ?? '', catLabel, ...(entry.keywords ?? [])].join(' '),
    );
    return terms.every((term) => haystack.includes(term));
  });
}

/**
 * Group directory entries by category in display order, omitting empty categories.
 */
export function groupGarmentDirectory(
  entries: GarmentCatalogEntry[],
): Array<{ category: GarmentCatalogCategory; items: GarmentCatalogEntry[] }> {
  const map = new Map<GarmentCatalogCategoryId, GarmentCatalogEntry[]>();
  for (const entry of entries) {
    const list = map.get(entry.categoryId) ?? [];
    list.push(entry);
    map.set(entry.categoryId, list);
  }
  const groups: Array<{ category: GarmentCatalogCategory; items: GarmentCatalogEntry[] }> = [];
  for (const category of GARMENT_CATALOG_CATEGORIES) {
    const items = map.get(category.id);
    if (items && items.length > 0) {
      groups.push({ category, items });
    }
  }
  return groups;
}
