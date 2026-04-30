const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const AUDIT_DIR = 'C:/Users/belki/Desktop/3d-demo-website/audit';

const VIEWPORTS = [
  { name: 'desktop',  width: 1440, height: 900  },
  { name: 'laptop',   width: 1280, height: 800  },
  { name: 'tablet',   width: 768,  height: 1024 },
  { name: 'mobile',   width: 390,  height: 844  },
];

const PAGES = [
  { name: 'index', url: 'file:///C:/Users/belki/Desktop/3d-demo-website/index.html' },
  { name: 'volta', url: 'file:///C:/Users/belki/Desktop/3d-demo-website/volta.html' },
];

async function shoot(page, filePath, clip) {
  if (clip) {
    await page.screenshot({ path: filePath, clip });
  } else {
    await page.screenshot({ path: filePath, fullPage: true });
  }
  console.log('SAVED:', filePath);
}

(async () => {
  const browser = await chromium.launch({ headless: true });

  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const pg = await ctx.newPage();

    for (const site of PAGES) {
      console.log(`\n==> ${site.name} @ ${vp.name} (${vp.width}x${vp.height})`);

      await pg.goto(site.url, { waitUntil: 'domcontentloaded' });
      await pg.waitForTimeout(3000); // Three.js init

      const base = `${AUDIT_DIR}/${site.name}_${vp.name}`;

      // Above-the-fold
      await shoot(pg, `${base}_atf.png`, { x: 0, y: 0, width: vp.width, height: vp.height });

      // Full-page
      await shoot(pg, `${base}_full.png`);

      // Extra: scroll to sections on index page for additional context
      if (site.name === 'index' && vp.width >= 768) {
        // Scroll to work section
        await pg.evaluate(() => {
          const el = document.getElementById('work');
          if (el) el.scrollIntoView({ behavior: 'instant' });
        });
        await pg.waitForTimeout(800);
        await shoot(pg, `${base}_work.png`, { x: 0, y: 0, width: vp.width, height: vp.height });

        // Scroll to contact
        await pg.evaluate(() => {
          const el = document.getElementById('contact');
          if (el) el.scrollIntoView({ behavior: 'instant' });
        });
        await pg.waitForTimeout(500);
        await shoot(pg, `${base}_contact.png`, { x: 0, y: 0, width: vp.width, height: vp.height });
      }

      // For volta: scroll to story section
      if (site.name === 'volta' && vp.width >= 768) {
        await pg.evaluate(() => {
          const el = document.querySelector('.volta-story');
          if (el) el.scrollIntoView({ behavior: 'instant' });
        });
        await pg.waitForTimeout(500);
        await shoot(pg, `${base}_story.png`, { x: 0, y: 0, width: vp.width, height: vp.height });
      }

      // Accessibility checks via console
      const a11y = await pg.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('img'));
        const missingAlt = imgs.filter(i => !i.alt).length;
        const buttons = Array.from(document.querySelectorAll('button'));
        const missingLabel = buttons.filter(b => !b.textContent.trim() && !b.getAttribute('aria-label')).length;
        const bodyBg = getComputedStyle(document.body).backgroundColor;
        const cursorNone = getComputedStyle(document.body).cursor;
        return {
          totalImgs: imgs.length,
          missingAlt,
          totalButtons: buttons.length,
          missingLabel,
          bodyBg,
          cursorStyle: cursorNone,
          bodyWidth: document.body.scrollWidth,
          windowWidth: window.innerWidth,
          hasOverflow: document.body.scrollWidth > window.innerWidth,
        };
      });

      console.log(`  A11Y:`, JSON.stringify(a11y, null, 2));

      // Check nav visibility
      const navCheck = await pg.evaluate(() => {
        const nav = document.querySelector('.nav nav');
        const cta = document.querySelector('.nav-cta');
        const banner = document.querySelector('.demo-banner');
        const cursor = document.querySelector('.cursor');
        return {
          navVisible: nav ? getComputedStyle(nav).display : 'N/A',
          ctaVisible: cta ? getComputedStyle(cta).display : 'N/A',
          bannerVisible: banner ? getComputedStyle(banner).display : 'N/A',
          cursorDisplay: cursor ? getComputedStyle(cursor).display : 'N/A',
        };
      });
      console.log(`  NAV:`, JSON.stringify(navCheck, null, 2));
    }

    await ctx.close();
  }

  await browser.close();
  console.log('\nAudit screenshots complete.');
})();
