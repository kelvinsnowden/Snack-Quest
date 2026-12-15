import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const alt = 'Snack Quest Secret Santa 2026: the gift they won’t see coming. Only 50 Christmas pre-orders.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// Rendered on request like the site's own share image, never at build time.
export const dynamic = 'force-dynamic';

/**
 * The link preview for /secret-santa (§ Christmas pre-order campaign), the
 * card WhatsApp, Instagram, X and Facebook show when the page is shared.
 *
 * Every file read here is optional: a crawler gets one try and caches a
 * failure as a blank card, so a missing photo or font drops that one
 * element rather than the whole image (the same rule as the site's own
 * share image).
 */
async function readOptional(relative: string): Promise<Buffer | null> {
  try {
    return await readFile(path.join(process.cwd(), relative));
  } catch (error) {
    console.error(`secret-santa opengraph-image: could not read ${relative}`, error);
    return null;
  }
}

const BULBS = ['#ff7a00', '#c8ff00', '#ffd88a', '#6c3bff', '#fff8ee'];

export default async function Image() {
  const [box, logo, font] = await Promise.all([
    readOptional('public/secret-santa/og-box.png'),
    readOptional('public/logo.png'),
    readOptional('assets/fonts/BagelFatOne-OG-subset.ttf'),
  ]);
  const display = font ? 'Bagel Fat One' : 'sans-serif';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          background: 'radial-gradient(circle at 75% 45%, #6c3bff 0%, #1b0a45 62%)',
          color: '#fff8ee',
          fontFamily: 'sans-serif',
        }}
      >
        {/* String lights along the top edge. */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, display: 'flex', justifyContent: 'space-around' }}>
          {Array.from({ length: 16 }, (_, i) => (
            <div
              key={i}
              style={{
                width: 22,
                height: 30,
                marginTop: i % 2 === 0 ? 14 : 30,
                borderRadius: '45% 45% 50% 50%',
                background: BULBS[i % BULBS.length],
                boxShadow: `0 0 26px 6px ${BULBS[i % BULBS.length]}88`,
              }}
            />
          ))}
        </div>

        {/*
          One column, top to bottom, so nothing can overlap whatever the
          renderer measures: the pill, the headline, the two facts, then the
          logo row pinned to the bottom. It stops at x = 700, short of the
          box photo, which starts at x = 730.
        */}
        <div style={{ display: 'flex', flexDirection: 'column', padding: '92px 0 40px 64px', width: 700, height: '100%' }}>
          <div
            style={{
              display: 'flex',
              alignSelf: 'flex-start',
              padding: '10px 22px',
              borderRadius: 999,
              border: '2px solid rgba(200,255,0,0.5)',
              color: '#c8ff00',
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: 4,
            }}
          >
            SNACK QUEST SECRET SANTA 2026
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 24, fontFamily: display, fontSize: 64, lineHeight: 1 }}>
            {/*
              Separate flex items with a gap: a space between styled spans is
              dropped by the renderer. A plain apostrophe, because the font
              file holds basic Latin only.
            */}
            <div style={{ display: 'flex', gap: 20 }}>
              <div style={{ display: 'flex' }}>THE</div>
              <div style={{ display: 'flex', color: '#ff7a00' }}>GIFT</div>
              <div style={{ display: 'flex' }}>THEY</div>
            </div>
            <div style={{ display: 'flex' }}>{"WON'T SEE"}</div>
            <div style={{ display: 'flex', color: '#c8ff00' }}>COMING.</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 22, fontSize: 26, fontWeight: 700, lineHeight: 1.25, color: '#ffd88a' }}>
            <div style={{ display: 'flex' }}>Only 50 Christmas orders</div>
            <div style={{ display: 'flex' }}>Pre-orders close 21 December, 2 PM EAT</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 'auto' }}>
            {logo ? (
              <img
                src={`data:image/png;base64,${logo.toString('base64')}`}
                alt=""
                width={64}
                height={64}
                style={{ borderRadius: 18 }}
              />
            ) : null}
            <div style={{ display: 'flex', fontFamily: display, fontSize: 28, color: '#fff8ee' }}>THE WORLD IN EVERY BITE.</div>
          </div>
        </div>

        {box ? (
          <img
            src={`data:image/png;base64,${box.toString('base64')}`}
            alt=""
            width={430}
            height={458}
            style={{ position: 'absolute', right: 40, bottom: 36 }}
          />
        ) : null}
      </div>
    ),
    {
      ...size,
      ...(font ? { fonts: [{ name: 'Bagel Fat One', data: font, style: 'normal' as const, weight: 400 as const }] } : {}),
    },
  );
}
