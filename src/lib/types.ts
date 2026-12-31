// Modèle de données de l'éditeur. Tout reste dans le navigateur.

export type EmbedField = {
  id: string;
  name: string;
  value: string;
  inline: boolean;
};

export type Embed = {
  id: string;
  title: string;
  url: string;
  description: string;
  color: number | null;
  timestamp: string; // ISO, vide si absent
  author: { name: string; url: string; icon_url: string };
  footer: { text: string; icon_url: string };
  image: string;
  thumbnail: string;
  fields: EmbedField[];
};

/** Style des boutons Discord : 1 primaire, 2 secondaire, 3 succès, 4 danger, 5 lien. */
export type ButtonStyle = 1 | 2 | 3 | 4 | 5;

export type Button = {
  id: string;
  style: ButtonStyle;
  label: string;
  emoji: string;
  url: string; // style 5
  customId: string; // styles 1 à 4 (webhooks d'application uniquement)
  disabled: boolean;
};

export type ActionRowComponent = { kind: "actionRow"; id: string; buttons: Button[] };
export type TextComponent = { kind: "text"; id: string; content: string };
export type Thumbnail = { url: string; description: string; spoiler: boolean };
export type SectionComponent = {
  kind: "section";
  id: string;
  texts: { id: string; content: string }[];
  accessory: { type: "thumbnail"; thumbnail: Thumbnail } | { type: "button"; button: Button };
};
export type GalleryItem = { id: string; url: string; description: string; spoiler: boolean };
export type GalleryComponent = { kind: "gallery"; id: string; items: GalleryItem[] };
export type FileComponent = { kind: "file"; id: string; url: string; spoiler: boolean };
export type SeparatorComponent = { kind: "separator"; id: string; divider: boolean; spacing: 1 | 2 };
/** Composant non géré par l'éditeur visuel (menu déroulant, etc.), conservé tel quel en JSON. */
export type RawComponent = { kind: "raw"; id: string; json: string };

export type ContainerChild =
  | ActionRowComponent
  | TextComponent
  | SectionComponent
  | GalleryComponent
  | FileComponent
  | SeparatorComponent
  | RawComponent;

export type ContainerComponent = {
  kind: "container";
  id: string;
  accentColor: number | null;
  spoiler: boolean;
  children: ContainerChild[];
};

export type TopComponent = ContainerChild | ContainerComponent;

export type Attachment = {
  id: string;
  filename: string;
  description: string;
  spoiler: boolean;
  size: number;
  contentType: string;
  /** Fichier choisi localement (nouvel envoi). Jamais sauvegardé. */
  file?: File;
  /** Pièce jointe déjà présente sur Discord (mode modification). */
  existingId?: string;
  url?: string;
};

export type Message = {
  id: string;
  /** Lien Discord du message à modifier. Vide = nouvel envoi. */
  messageLink: string;
  username: string;
  avatarUrl: string;
  content: string;
  componentsV2: boolean;
  embeds: Embed[];
  components: TopComponent[];
  attachments: Attachment[];
  threadId: string;
  threadName: string;
  appliedTags: string;
  tts: boolean;
  silent: boolean;
  suppressEmbeds: boolean;
  blockMentions: boolean;
};

export type Workspace = {
  webhookUrl: string;
  messages: Message[];
};

export type SavedWebhook = { name: string; url: string };
