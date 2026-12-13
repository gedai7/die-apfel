#!/usr/bin/env python3
"""Builds massagen/<slug>.html and datenschutz.html from tools/content.py.
Header, footer and the mobile tab bar are copied from index.html so every page stays in step with it.
Run from the repo root:  python3 tools/build_pages.py"""
import html, json, os, re, sys

sys.path.insert(0, os.path.dirname(__file__))
from content import TREATMENTS, COMING_SOON, INSTAGRAM  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
VER = re.search(r'style\.css\?v=(\w+)', INDEX).group(1)
API = re.search(r"window\.DIEAPFEL_API = '([^']*)'", INDEX).group(1)
H2 = "font-family: 'Figtree', 'Atkinson Hyperlegible', sans-serif; font-weight: 700; color: #FFFFFF; letter-spacing: -0.01em"
e = html.escape


def chunk(start, end):
    i = INDEX.index(start)
    return INDEX[i:INDEX.index(end, i) + len(end)]


def relink(block, up):
    """Rewrite home-page links for a page one folder down (up='../') or at the root (up='')."""
    block = block.replace('href="#top"', 'href="%sindex.html"' % up)
    block = re.sub(r'href="#([\w-]+)"', lambda m: 'href="%sindex.html#%s"' % (up, m.group(1)), block)
    block = block.replace('src="assets/', 'src="%sassets/' % up)
    block = block.replace('href="massagen/', 'href="%smassagen/' % up)
    block = block.replace('href="datenschutz.html"', 'href="%sdatenschutz.html"' % up)
    return block


TOPBAR = chunk('<!-- Top bar -->', '</div>\n</div>\n</div>')
HEADER = chunk('<!-- Nav -->', '</header>')
FOOTER = chunk('<!-- Footer -->', '</footer>')
TABBAR = chunk('<!-- Mobile: bottom tab bar', '</nav>')


def page(title, desc, body, up, ld=None, active='behandlungen'):
    head_ld = '<script type="application/ld+json">%s</script>\n' % json.dumps(ld, ensure_ascii=False) if ld else ''
    tabbar = relink(TABBAR, up).replace('data-sec="%s">' % active, 'data-sec="%s" class="active" aria-current="page">' % active)
    header = relink(HEADER, up).replace('data-sec="%s" style' % active, 'data-sec="%s" aria-current="page" style' % active)
    return f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta name="theme-color" content="#15291F">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Figtree:wght@600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{up}assets/css/style.css?v={VER}">
{head_ld}</head>
<body id="top">
<div style="width: 100%; background: radial-gradient(ellipse 80% 40% at 50% 0%, #1C3628 0%, #15291F 60%); color: #CFE0D3; font-family: 'Atkinson Hyperlegible', Verdana, sans-serif; font-size: 19px; line-height: 1.7">
{relink(TOPBAR, up)}

{header}

{body}

{relink(FOOTER, up)}

{tabbar}

</div>
<script>window.DIEAPFEL_API = '{API}';</script>
<script src="{up}assets/js/main.js?v={VER}"></script>
<script src="{up}assets/js/reels.js?v={VER}"></script>
</body>
</html>
'''


IG_SVG = ('<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">'
          '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>'
          '<circle cx="17.5" cy="6.5" r="1.1" fill="currentColor" stroke="none"/></svg>')


def treatment(t):
    up = '../'
    book = lambda tid: '../index.html?t=%s#buchen' % tid
    opts = ''.join(
        f'<div class="tp-opt"><div><div class="tp-dur">{e(d)}</div><div class="tp-price gold-t">CHF {p}</div>'
        f'<div class="tp-eve">ab 16 Uhr CHF {p + 20}</div></div>'
        f'<a href="{book(tid)}" class="btn-gold tp-btn">Termin buchen</a></div>'
        for (d, p), tid in zip(t['options'], t['ids']))
    bens = ''.join(f'<div class="tp-ben"><h3>{e(h)}</h3><p>{e(x)}</p></div>' for h, x in t['benefits'])
    reel = ''
    if t['reel']:
        reel = (f'<div class="tp-reel"><div class="reel" data-reel="{t["reel"]}"><button type="button" class="reel-load">'
                f'<span class="reel-ig">{IG_SVG}</span><span>Video von Instagram laden</span></button></div>'
                f'<p class="reel-note">Beim Laden werden Daten an Instagram (Meta) übertragen. <a href="../datenschutz.html">Datenschutz</a></p></div>')
    others = ''.join(f'<a href="{o["slug"]}.html" class="tp-other">{e(o["name"])}<span>{e(o["options"][0][0])} · CHF {o["options"][0][1]}</span></a>'
                     for o in TREATMENTS if o['slug'] != t['slug'])
    body = f'''<main>
<nav class="crumbs" aria-label="Brotkrümel"><a href="../index.html">Start</a><span aria-hidden="true">›</span><a href="../index.html#behandlungen">Behandlungen</a><span aria-hidden="true">›</span><span aria-current="page">{e(t["name"])}</span></nav>

<section class="tp-hero">
<div class="tp-hero-txt">
<span class="gold-t" style="font-size: 18px; font-weight: 700">{e(t["group"])}</span>
<h1 style="margin: 0; {H2}; font-size: clamp(36px, 5vw, 60px); line-height: 1.1">{e(t["name"])}</h1>
<p class="tp-lead">{e(t["lead"])}</p>
<div class="tp-opts">{opts}</div>
<p class="tp-small">12–15 Uhr Early Booking zum angegebenen Preis · Termine ab 16 Uhr +CHF 20 · Lieber telefonisch? <a href="tel:+41762578282">+41 76 257 82 82</a></p>
</div>
<img class="tp-img" src="../assets/img/{t["img"]}" alt="{e(t["name"])}">
</section>

<section class="tp-sec">
<span class="gold-t" style="font-size: 18px; font-weight: 700">Wirkung</span>
<h2 style="margin: 6px 0 24px; {H2}; font-size: clamp(28px, 3.6vw, 40px)">Was die {e(t["name"])} bewirkt</h2>
<div class="tp-bens">{bens}</div>
</section>

<section class="tp-sec tp-two">
<div class="tp-box"><h2 style="margin: 0 0 8px; {H2}; font-size: 26px">Für wen?</h2><p>{e(t["for"])}</p>
<h2 style="margin: 22px 0 8px; {H2}; font-size: 26px">Ablauf</h2><p>{e(t["flow"])}</p></div>
<div class="tp-box tp-note"><h2 style="margin: 0 0 8px; {H2}; font-size: 26px">Gut zu wissen</h2><p>{e(t["tip"])}</p>
<p>Bei Ihrer ersten Buchung füllen Sie einen kurzen Gesundheitsfragebogen aus, damit Daniela die Behandlung auf Sie abstimmen kann.</p>
<a href="{book(t["ids"][0])}" class="btn-gold tp-btn" style="align-self: flex-start">Jetzt Termin wählen</a></div>
{reel}
</section>

<section class="tp-sec">
<h2 style="margin: 0 0 18px; {H2}; font-size: 28px">Weitere Behandlungen</h2>
<div class="tp-others">{others}<div class="tp-other tp-soon">{e(COMING_SOON["name"])}<span>{e(COMING_SOON["badge"])}</span></div></div>
</section>
</main>'''
    ld = {"@context": "https://schema.org", "@type": "Service", "name": t['name'], "description": t['lead'],
          "provider": {"@type": "HealthAndBeautyBusiness", "name": "Die Apfel – Massage by Daniela Pipos", "telephone": "+41762578282",
                       "address": {"@type": "PostalAddress", "streetAddress": "Via Surpunt 9A", "postalCode": "7018",
                                   "addressLocality": "Flims Waldhaus", "addressCountry": "CH"}},
          "areaServed": "Flims, Laax, Trin, Chur",
          "offers": [{"@type": "Offer", "price": str(p), "priceCurrency": "CHF", "name": d} for d, p in t['options']]}
    title = f"{t['name']} in Flims | Die Apfel – Daniela Pipos"
    desc = f"{t['name']} in Flims Waldhaus: {t['lead']} " + ' / '.join(f"{d} CHF {p}" for d, p in t['options']) + '. Online buchen.'
    return page(title, desc[:300], body, up, ld)


def privacy():
    body = f'''<main class="tp-sec" style="max-width: 860px">
<h1 style="margin: 40px 0 10px; {H2}; font-size: clamp(34px, 4.6vw, 50px)">Datenschutz</h1>
<p class="tp-small">[Entwurf – vor Veröffentlichung rechtlich prüfen lassen]</p>
<h2 style="{H2}; font-size: 26px">Verantwortlich</h2>
<p>Die Apfel – Daniela Pipos, Via Surpunt 9A, 7018 Flims Waldhaus, +41 76 257 82 82, <a href="mailto:dieapfel68@gmail.com">dieapfel68@gmail.com</a>.</p>
<h2 style="{H2}; font-size: 26px">Online-Buchung</h2>
<p>Für Ihre Buchung speichern wir Name, Telefon, E-Mail, Termin, Behandlung und Ihre Notiz. Die Daten liegen in einer Google-Tabelle und im Google-Kalender von Die Apfel (Google Ireland Ltd.) und werden nur für Ihre Termine, Bestätigungen und Erinnerungen verwendet.</p>
<h2 style="{H2}; font-size: 26px">Gesundheitsfragebogen</h2>
<p>Bei der ersten Buchung fragen wir nach Gesundheitsangaben (z. B. Schwangerschaft, Allergien, Erkrankungen). Diese Angaben sind besonders schützenswerte Personendaten. Wir speichern sie nur mit Ihrer ausdrücklichen Einwilligung, ausschliesslich damit Daniela Pipos die Behandlung sicher planen kann. Sie werden nicht weitergegeben. Sie können Ihre Einwilligung jederzeit widerrufen und die Löschung verlangen – ein Anruf oder eine Nachricht genügt.</p>
<h2 style="{H2}; font-size: 26px">Instagram-Videos</h2>
<p>Videos von Instagram werden erst geladen, wenn Sie auf «Video von Instagram laden» klicken. Dann werden Daten (u. a. Ihre IP-Adresse) an Meta Platforms Ireland Ltd. übertragen, und Instagram kann Cookies setzen.</p>
<h2 style="{H2}; font-size: 26px">Schriften</h2>
<p>Die Schriften werden von Google Fonts geladen; dabei wird Ihre IP-Adresse an Google übertragen.</p>
<h2 style="{H2}; font-size: 26px">Ihre Rechte</h2>
<p>Sie haben das Recht auf Auskunft, Berichtigung und Löschung Ihrer Daten. Kontakt: +41 76 257 82 82 oder <a href="mailto:dieapfel68@gmail.com">dieapfel68@gmail.com</a>.</p>
</main>'''
    return page('Datenschutz | Die Apfel', 'Datenschutzerklärung von Die Apfel, Massagepraxis in Flims.', body, '', active='kontakt')


if __name__ == '__main__':
    os.makedirs(os.path.join(ROOT, 'massagen'), exist_ok=True)
    for t in TREATMENTS:
        open(os.path.join(ROOT, 'massagen', t['slug'] + '.html'), 'w', encoding='utf-8').write(treatment(t))
    open(os.path.join(ROOT, 'datenschutz.html'), 'w', encoding='utf-8').write(privacy())
    print('built', len(TREATMENTS), 'treatment pages + datenschutz.html')
