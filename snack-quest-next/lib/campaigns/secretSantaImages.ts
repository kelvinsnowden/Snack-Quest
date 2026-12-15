/**
 * Every photograph on the Secret Santa page (§ Christmas pre-order
 * campaign), in one place.
 *
 * To add a photo: put the file in `public/secret-santa/` and set its slot
 * below to `{ src: '/secret-santa/<file>', alt: '<what it shows>' }`.
 * A slot left `null` draws a designed placeholder in the campaign colours,
 * so the page is finished with or without a photo in any slot.
 *
 * `fit: 'contain'` is for a cut-out on a transparent background (the
 * Ultimate box's product shot today); every lifestyle photograph should
 * use the default, `'cover'`, which fills its frame.
 *
 * The two boxes can also be given a photo from Admin → Products (the
 * box's image). An uploaded image there wins over the slot here.
 */

export interface CampaignImage {
  src: string;
  alt: string;
  fit?: 'cover' | 'contain';
  /** Focal point for a cropped photo, as CSS `object-position`, e.g. '50% 30%'. */
  position?: string;
}

export type CampaignImageSlot = CampaignImage | null;

/**
 * The hero photograph, supplied in two shapes. Each screen downloads only
 * its own: the wide one from 1024px up, the tall one below that.
 *
 * Both are composed with empty space for the text: the left side of the
 * wide photo, the top of the tall one. A replacement should keep that
 * composition, with its sizes updated here. `clearTop` is the share of
 * the tall photo's height, from the top, with no people in it: the hero
 * lays its buttons over exactly that much.
 */
export interface HeroPhoto {
  alt: string;
  desktop: { src: string; width: number; height: number };
  mobile: { src: string; width: number; height: number; clearTop: number };
}

export const SECRET_SANTA_HERO_PHOTO: HeroPhoto = {
  alt: 'Two friends laughing as they open a Snack Quest box of Asian snacks beside a Christmas tree',
  desktop: { src: '/secret-santa/hero-desktop.webp', width: 1672, height: 941 },
  mobile: { src: '/secret-santa/hero-mobile.webp', width: 1024, height: 1536, clearTop: 0.3 },
};

export const SECRET_SANTA_IMAGES = {
  /** The three highlights under "This Christmas, give something unexpected". */
  story: {
    discover: {
      src: '/secret-santa/story-discover.webp',
      alt: 'A young woman studying a pink packet of Japanese snacks from her open Snack Quest box beside a Christmas tree',
      position: '50% 30%',
    } as CampaignImageSlot,
    surprise: {
      src: '/secret-santa/story-surprise.webp',
      alt: 'A girl grinning as she opens a Snack Quest box of Asian snacks from her older brother',
      position: '50% 35%',
    } as CampaignImageSlot,
    share: {
      src: '/secret-santa/story-share.webp',
      alt: 'Three generations of a family sharing Asian snacks from a Snack Quest box around a coffee table at Christmas',
      position: '50% 45%',
    } as CampaignImageSlot,
  },

  /** Box cards. A box's image uploaded in Admin → Products wins over these. */
  boxes: {
    /** A real Discovery Box: a tall photo, framed on the Snack Quest sticker and the snacks. */
    discovery: {
      src: '/secret-santa/box-discovery.webp',
      alt: 'An open Snack Quest Discovery Box packed with Asian snacks, with a "Thank you, Explorer!" card on top',
      position: '50% 48%',
    } as CampaignImageSlot,
    ultimate: {
      src: '/snack-box-hero.webp',
      alt: 'The Ultimate Box: a kraft box overflowing with Asian snacks and drinks',
      fit: 'contain',
    } as CampaignImageSlot,
  },

  /** "Who deserves a little Asian snack adventure?" */
  recipients: {
    'uncles-aunties': {
      src: '/secret-santa/recipient-uncles-aunties.webp',
      alt: 'An aunt opening a ribboned Snack Quest box as her niece and nephew lean in, laughing',
      position: '50% 35%',
    } as CampaignImageSlot,
    'anime-kdrama-fans': {
      src: '/secret-santa/recipient-anime-kdrama-fans.webp',
      alt: 'Two friends in hoodies laughing over instant noodles and Pocky from a Snack Quest box during a late-night show marathon',
    } as CampaignImageSlot,
    siblings: {
      src: '/secret-santa/recipient-siblings.webp',
      alt: 'Two brothers by the Christmas tree, one fanning his mouth after a spicy Korean snack while the other laughs',
      position: '50% 40%',
    } as CampaignImageSlot,
    friends: {
      src: '/secret-santa/recipient-friends.webp',
      alt: 'Four friends around a coffee table as one opens a Snack Quest box of Asian snacks',
      position: '48% 50%',
    } as CampaignImageSlot,
    /** For now the Discover photo again: swap in a couple when there is one. */
    'special-someone': {
      src: '/secret-santa/story-discover.webp',
      alt: 'A young woman delighted by a pink packet of Japanese snacks from her Snack Quest box',
      position: '55% 30%',
    } as CampaignImageSlot,
    children: {
      src: '/secret-santa/recipient-children.webp',
      alt: 'Three children on a rug discovering Asian snacks in an open Snack Quest box',
    } as CampaignImageSlot,
  },
} as const;
