#!/usr/bin/env python3
"""
Henter paragrafer og veiledningstekster for TEK17 og SAK10 fra DiBK
(https://www.dibk.no/regelverk) og lagrer dem i data-pipeline/data/regelverk.json.

Hver post har feltene:
    id, forskrift, kapittel, paragraf, tittel, lovtekst, veiledning, kilde_url

Fremgangsmåte:
  1. Oversiktssiden for hver forskrift hentes. Sidemenyen der inneholder alle
     kapitler ("Kapittel 11 Sikkerhet ved brann") og lenker til hver paragraf.
  2. Hver paragrafside hentes. Innholdet ligger i <section class="rich-text">,
     der veiledningen ligger i <ul class="guidance-text"> (sammenleggbare bokser).
     Alt annet (unntatt henvisningsboksen) er selve forskriftsteksten.

Bruk:
    python data-pipeline/scripts/hent_regelverk.py
    python data-pipeline/scripts/hent_regelverk.py --forskrift tek17 --limit 5
    python data-pipeline/scripts/hent_regelverk.py --cache-dir data-pipeline/data/cache

Avhengigheter: requests, beautifulsoup4 (se data-pipeline/requirements.txt).
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sys
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from hashlib import sha1
from pathlib import Path

import requests
from bs4 import BeautifulSoup, NavigableString, Tag

BASE_URL = "https://www.dibk.no"

FORSKRIFTER = {
    "tek17": {
        "navn": "TEK17",
        "fullt_navn": "Byggteknisk forskrift (TEK17)",
        "oversikt_url": f"{BASE_URL}/regelverk/byggteknisk-forskrift-tek17",
        "lovdata_url": "https://lovdata.no/forskrift/2017-06-19-840",
    },
    "sak10": {
        "navn": "SAK10",
        "fullt_navn": "Byggesaksforskriften (SAK10)",
        "oversikt_url": f"{BASE_URL}/regelverk/sak",
        "lovdata_url": "https://lovdata.no/forskrift/2010-03-26-488",
    },
}

SCRIPT_DIR = Path(__file__).resolve().parent
STANDARD_UTFIL = SCRIPT_DIR.parent / "data" / "regelverk.json"

USER_AGENT = "bygg-compliance-prototype/0.1 (regelverk-innhenting; python-requests)"

# "§ 11-1. Sikkerhet ved brann", "§ 13-1a. ...", "§ 16-3 Kommunens ...", "§ 6-5."
PARAGRAF_RE = re.compile(r"^§\s*(\d+\s*-\s*\d+\s*[a-z]?)\.?\s*(.*)$", re.IGNORECASE)
KAPITTEL_RE = re.compile(r"^Kapittel\s+(\d+[a-z]?)\s*(.*)$", re.IGNORECASE)

log = logging.getLogger("hent_regelverk")


@dataclass
class Paragraf:
    id: str
    forskrift: str
    kapittel: str
    paragraf: str
    tittel: str
    lovtekst: str
    veiledning: str
    kilde_url: str


# --------------------------------------------------------------------------- #
# HTTP
# --------------------------------------------------------------------------- #


class Henter:
    """Enkel HTTP-klient med høflig pause, gjentatte forsøk og valgfri disk-cache."""

    def __init__(self, pause: float = 0.5, cache_dir: Path | None = None, forsok: int = 3):
        self.pause = pause
        self.cache_dir = cache_dir
        self.forsok = forsok
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": USER_AGENT, "Accept-Language": "nb-NO,nb;q=0.9"})
        self._sist = 0.0
        if cache_dir:
            cache_dir.mkdir(parents=True, exist_ok=True)

    def hent(self, url: str) -> str:
        cache_fil = None
        if self.cache_dir:
            cache_fil = self.cache_dir / (sha1(url.encode()).hexdigest() + ".html")
            if cache_fil.exists():
                return cache_fil.read_text(encoding="utf-8")

        for forsok in range(1, self.forsok + 1):
            vent = self.pause - (time.monotonic() - self._sist)
            if vent > 0:
                time.sleep(vent)
            try:
                resp = self.session.get(url, timeout=30)
                self._sist = time.monotonic()
                if resp.status_code == 200:
                    resp.encoding = resp.encoding or "utf-8"
                    html = resp.text
                    if cache_fil:
                        cache_fil.write_text(html, encoding="utf-8")
                    return html
                if resp.status_code in (429, 500, 502, 503, 504):
                    log.warning("HTTP %s for %s (forsøk %d/%d)", resp.status_code, url, forsok, self.forsok)
                else:
                    resp.raise_for_status()
            except requests.RequestException as e:
                self._sist = time.monotonic()
                log.warning("Feil ved henting av %s (forsøk %d/%d): %s", url, forsok, self.forsok, e)
            time.sleep(2 ** forsok)
        raise RuntimeError(f"Klarte ikke å hente {url}")


# --------------------------------------------------------------------------- #
# HTML -> tekst
# --------------------------------------------------------------------------- #

BLOKK_TAGGER = {
    "p", "div", "section", "article", "br", "h1", "h2", "h3", "h4", "h5", "h6",
    "ul", "ol", "li", "table", "tr", "blockquote", "figure", "figcaption", "dl", "dt", "dd",
}


def _tabell_til_tekst(tabell: Tag) -> str:
    rader = []
    for tr in tabell.find_all("tr"):
        celler = [_rens(c.get_text(" ", strip=True)) for c in tr.find_all(["th", "td"])]
        if any(celler):
            rader.append(" | ".join(celler))
    return "\n".join(rader)


def _rens(tekst: str) -> str:
    return re.sub(r"[ \t ]+", " ", tekst).strip()


def html_til_tekst(element: Tag) -> str:
    """Gjør om et HTML-element til lesbar ren tekst med avsnitt, lister og tabeller."""
    deler: list[str] = []

    def gå(node, liste_niva: int = 0):
        if isinstance(node, NavigableString):
            deler.append(str(node))
            return
        if not isinstance(node, Tag):
            return
        navn = node.name
        if navn in ("script", "style", "svg", "button"):
            return
        if navn == "table":
            deler.append("\n" + _tabell_til_tekst(node) + "\n")
            return
        if navn == "br":
            deler.append("\n")
            return
        if navn == "li":
            # Hopp over "innpakkings"-li-er (<li style="list-style-type:none"><ol>...)
            direkte_tekst = "".join(
                str(c) for c in node.children if isinstance(c, NavigableString)
            ).strip()
            har_bare_liste = not direkte_tekst and all(
                (isinstance(c, NavigableString) and not c.strip())
                or (isinstance(c, Tag) and c.name in ("ul", "ol"))
                for c in node.children
            )
            if har_bare_liste:
                for barn in node.children:
                    gå(barn, liste_niva)
                return
            deler.append("\n" + "  " * max(liste_niva - 1, 0) + "- ")
            for barn in node.children:
                gå(barn, liste_niva)
            deler.append("\n")
            return
        if navn in ("ul", "ol"):
            deler.append("\n")
            for barn in node.children:
                gå(barn, liste_niva + 1)
            deler.append("\n")
            return
        blokk = navn in BLOKK_TAGGER
        if blokk:
            deler.append("\n")
        for barn in node.children:
            gå(barn, liste_niva)
        if blokk:
            deler.append("\n")

    gå(element)
    tekst = "".join(deler).replace("​", "").replace("﻿", "")
    linjer = [_rens(l) for l in tekst.split("\n")]
    # "a.Solenergianlegg" -> "a. Solenergianlegg" (bokstav-/nummerpunkter uten mellomrom)
    linjer = [re.sub(r"^([a-zæøå]|\d{1,2})\.(?=[A-ZÆØÅ])", r"\1. ", l) for l in linjer]
    # Slå sammen tomme linjer til maks ett blankt skille
    resultat: list[str] = []
    for linje in linjer:
        if linje:
            resultat.append(linje)
        elif resultat and resultat[-1] != "":
            resultat.append("")
    return "\n".join(resultat).strip()


# --------------------------------------------------------------------------- #
# Parsing
# --------------------------------------------------------------------------- #


@dataclass
class Lenke:
    kapittel: str
    paragraf: str
    tittel: str
    url: str


def finn_paragraflenker(oversikt_html: str) -> list[Lenke]:
    """Leser sidemenyen (innholdsfortegnelsen) og returnerer alle paragraf-lenker."""
    soup = BeautifulSoup(oversikt_html, "html.parser")
    meny = soup.select_one("ul.sidebar-accordion-navigation")
    if meny is None:
        raise RuntimeError("Fant ikke innholdsfortegnelsen (ul.sidebar-accordion-navigation) på oversiktssiden")

    lenker: list[Lenke] = []
    sett: set[str] = set()
    for kapittel_li in meny.find_all("li", class_="accordion-navigation", recursive=False):
        overskrift = kapittel_li.find("a", recursive=False)
        kap_tekst = _rens(overskrift.get_text(" ", strip=True)) if overskrift else ""
        m = KAPITTEL_RE.match(kap_tekst)
        kapittel = f"Kapittel {m.group(1)} {m.group(2)}".strip() if m else kap_tekst

        for a in kapittel_li.select("div.content a[href]"):
            tekst = _rens(a.get_text(" ", strip=True))
            pm = PARAGRAF_RE.match(tekst)
            if not pm:
                continue  # f.eks. "Innledning til kapittel ..."
            nummer = re.sub(r"\s+", "", pm.group(1))
            url = a["href"]
            if url.startswith("/"):
                url = BASE_URL + url
            if url in sett:
                continue
            sett.add(url)
            lenker.append(Lenke(kapittel=kapittel, paragraf=f"§ {nummer}", tittel=pm.group(2).strip(), url=url))
    return lenker


def parse_paragrafside(html: str) -> tuple[str | None, str, str]:
    """Returnerer (tittel fra siden, lovtekst, veiledning)."""
    soup = BeautifulSoup(html, "html.parser")
    artikkel = soup.select_one("article.rules-content") or soup.select_one("main")
    if artikkel is None:
        raise RuntimeError("Fant ikke innholdsområdet på paragrafsiden")

    overskrift = artikkel.select_one("h2.big-header") or artikkel.find("h2")
    sidetittel = _rens(overskrift.get_text(" ", strip=True)) if overskrift else None

    innhold = artikkel.select_one("section.rich-text")
    if innhold is None:
        return sidetittel, "", ""

    # Henvisningsboksen er verken lovtekst eller veiledning
    for boks in innhold.select("div.boxed-referral-list"):
        boks.decompose()

    veiledningsdeler: list[str] = []
    for ul in innhold.select("ul.guidance-text"):
        for li in ul.find_all("li", recursive=False):
            tittel_el = li.select_one(".accordion-title")
            tekst_el = li.select_one("div.content")
            tittel = _rens(tittel_el.get_text(" ", strip=True)) if tittel_el else "Veiledning"
            tekst = html_til_tekst(tekst_el) if tekst_el else ""
            if tekst:
                veiledningsdeler.append(f"## {tittel}\n{tekst}")
        ul.decompose()

    lovtekst = html_til_tekst(innhold)
    veiledning = "\n\n".join(veiledningsdeler)
    return sidetittel, lovtekst, veiledning


def lag_id(forskrift_nokkel: str, paragraf: str) -> str:
    nummer = paragraf.replace("§", "").strip().lower()
    return f"{forskrift_nokkel}-{nummer}"


# --------------------------------------------------------------------------- #
# Hovedprogram
# --------------------------------------------------------------------------- #


def hent_forskrift(henter: Henter, nokkel: str, limit: int | None = None) -> list[Paragraf]:
    info = FORSKRIFTER[nokkel]
    log.info("Henter innholdsfortegnelse for %s: %s", info["navn"], info["oversikt_url"])
    lenker = finn_paragraflenker(henter.hent(info["oversikt_url"]))
    log.info("Fant %d paragrafer i %s", len(lenker), info["navn"])
    if limit:
        lenker = lenker[:limit]

    resultat: list[Paragraf] = []
    for i, lenke in enumerate(lenker, 1):
        log.info("[%s %d/%d] %s %s", info["navn"], i, len(lenker), lenke.paragraf, lenke.tittel)
        try:
            sidetittel, lovtekst, veiledning = parse_paragrafside(henter.hent(lenke.url))
        except Exception as e:  # noqa: BLE001 – én feilende side skal ikke stoppe hele kjøringen
            log.error("Hoppet over %s (%s): %s", lenke.paragraf, lenke.url, e)
            continue

        tittel = lenke.tittel
        if not tittel and sidetittel:
            pm = PARAGRAF_RE.match(sidetittel)
            tittel = pm.group(2).strip() if pm else sidetittel

        if not lovtekst:
            # Opphevede paragrafer ("§ 8-10. Opphevet") har ingen lovtekst
            log.info("Hopper over %s %s: tom lovtekst (%s)", info["navn"], lenke.paragraf, tittel or "uten tittel")
            continue

        resultat.append(
            Paragraf(
                id=lag_id(nokkel, lenke.paragraf),
                forskrift=info["navn"],
                kapittel=lenke.kapittel,
                paragraf=lenke.paragraf,
                tittel=tittel,
                lovtekst=lovtekst,
                veiledning=veiledning,
                kilde_url=lenke.url,
            )
        )
    return resultat


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Hent TEK17 og SAK10 med veiledning fra DiBK.")
    parser.add_argument(
        "--forskrift", choices=[*FORSKRIFTER.keys(), "alle"], default="alle",
        help="Hvilken forskrift som skal hentes (standard: alle)",
    )
    parser.add_argument("--utfil", type=Path, default=STANDARD_UTFIL, help=f"Utfil (standard: {STANDARD_UTFIL})")
    parser.add_argument("--pause", type=float, default=0.5, help="Sekunder mellom forespørsler (standard: 0.5)")
    parser.add_argument("--limit", type=int, default=None, help="Maks antall paragrafer per forskrift (for testing)")
    parser.add_argument("--cache-dir", type=Path, default=None, help="Mappe for å cache rå HTML mellom kjøringer")
    parser.add_argument("-v", "--verbose", action="store_true", help="Mer logging")
    args = parser.parse_args(argv)

    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
        datefmt="%H:%M:%S",
    )

    henter = Henter(pause=args.pause, cache_dir=args.cache_dir)
    nokler = list(FORSKRIFTER) if args.forskrift == "alle" else [args.forskrift]

    paragrafer: list[Paragraf] = []
    for nokkel in nokler:
        paragrafer.extend(hent_forskrift(henter, nokkel, limit=args.limit))

    data = {
        "hentet": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "kilde": "Direktoratet for byggkvalitet (dibk.no/regelverk)",
        "forskrifter": {
            FORSKRIFTER[n]["navn"]: {
                "navn": FORSKRIFTER[n]["fullt_navn"],
                "kilde_url": FORSKRIFTER[n]["oversikt_url"],
                "lovdata_url": FORSKRIFTER[n]["lovdata_url"],
            }
            for n in nokler
        },
        "antall": len(paragrafer),
        "paragrafer": [asdict(p) for p in paragrafer],
    }

    args.utfil.parent.mkdir(parents=True, exist_ok=True)
    tmp = args.utfil.with_suffix(args.utfil.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(args.utfil)

    log.info("Lagret %d paragrafer til %s", len(paragrafer), args.utfil)
    return 0


if __name__ == "__main__":
    sys.exit(main())
