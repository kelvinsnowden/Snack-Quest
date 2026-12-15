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
 * product shot used in the hero today); every lifestyle photograph should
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

export const SECRET_SANTA_IMAGES = {
  /** The hero: ideally a festive unboxing photo, kraft box and Asian snacks, people delighted. */
  hero: {
    src: '/snack-box-hero.webp',
    alt: 'A Snack Quest kraft box bursting with Asian snacks from Japan, Korea and beyond',
    fit: 'contain',
  } as CampaignImageSlot,

  /** The three highlights under "This Christmas, give something unexpected". */
  story: {
    discover: null as CampaignImageSlot,
    surprise: null as CampaignImageSlot,
    share: null as CampaignImageSlot,
  },

  /** Box cards. A box's image uploaded in Admin → Products wins over these. */
  boxes: {
    discovery: { src: '/hero-box.webp', alt: 'The Discovery Box: a kraft box filled with Asian snacks' } as CampaignImageSlot,
    ultimate: {
      src: '/snack-box-hero.webp',
      alt: 'The Ultimate Box: a kraft box overflowing with Asian snacks and drinks',
      fit: 'contain',
    } as CampaignImageSlot,
  },

  /** "Who deserves a little Asian snack adventure?" */
  recipients: {
    'uncles-aunties': null as CampaignImageSlot,
    parents: null as CampaignImageSlot,
    siblings: null as CampaignImageSlot,
    friends: null as CampaignImageSlot,
    'special-someone': null as CampaignImageSlot,
    children: null as CampaignImageSlot,
  },
} as const;
