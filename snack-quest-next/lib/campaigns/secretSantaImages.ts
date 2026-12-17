/**
 * Every photograph on the Secret Santa page (§ Christmas pre-order
 * campaign), in one place.
 *
 * To add a photo: put the file in `public/secret-santa/` and set its slot
 * below to `{ src: '/secret-santa/<file>', alt: '<what it shows>' }`.
 * A box slot left `null` draws a designed placeholder in the campaign
 * colours, so the page is finished with or without a box photo.
 *
 * `fit: 'contain'` is for a cut-out on a transparent background; every
 * photograph should use the default, `'cover'`, which fills its frame.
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

/** One photograph on the wall of real customers. */
export interface CustomerPhoto extends CampaignImage {
  /** `wide` spans two columns: a landscape photo. Every other photo is cropped 4:5. */
  shape: 'portrait' | 'wide';
}

export const SECRET_SANTA_IMAGES = {
  /** Box cards. A box's image uploaded in Admin → Products wins over these. */
  boxes: {
    /** A real Discovery Box: a tall photo, framed on the Snack Quest sticker and the snacks. */
    discovery: {
      src: '/secret-santa/box-discovery.webp',
      alt: 'An open Snack Quest Discovery Box packed with Asian snacks, with a "Thank you, Explorer!" card on top',
      position: '50% 48%',
    } as CampaignImageSlot,
    /** A real Ultimate Box, cropped to the card's 5:4 frame: the sticker, the snacks and the drinks. */
    ultimate: {
      src: '/secret-santa/box-ultimate.webp',
      alt: 'An open Snack Quest Ultimate Box packed with snacks and cans of drink, with a "Thank you, Explorer!" card in front',
    } as CampaignImageSlot,
  },

  /**
   * Real Snack Quest customers with their boxes, in the order the wall lays
   * them out: on a wide screen two rows of portrait, portrait, wide, then
   * wide, portrait, portrait. Only photos of real customers belong here.
   */
  customers: [
    {
      src: '/secret-santa/customer-peek.webp',
      alt: 'A customer peeking out from behind the lid of his open Snack Quest box of Asian snacks',
      shape: 'portrait',
    },
    {
      src: '/secret-santa/customer-full-box.webp',
      alt: 'A customer holding an open Snack Quest box packed to the brim with Asian snacks',
      shape: 'portrait',
      position: '50% 40%',
    },
    {
      src: '/secret-santa/customer-unboxing.webp',
      alt: 'A customer smiling at her open Snack Quest box, a "Thank you, Explorer!" card on top of the snacks',
      shape: 'wide',
    },
    {
      src: '/secret-santa/customer-tasting.webp',
      alt: 'Two friends sitting outside, one opening a packet of Korean snacks from their Snack Quest box',
      shape: 'wide',
      position: '50% 60%',
    },
    {
      src: '/secret-santa/customer-couple.webp',
      alt: 'Two customers holding their Snack Quest box with its sticker',
      shape: 'portrait',
    },
    {
      src: '/secret-santa/customer-card.webp',
      alt: 'A customer holding up the "Thank you, Explorer!" card from her Snack Quest box',
      shape: 'portrait',
    },
  ] as readonly CustomerPhoto[],
} as const;
