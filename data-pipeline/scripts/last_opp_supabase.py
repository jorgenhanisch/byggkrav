#!/usr/bin/env python3
"""
Leser paragrafer fra data-pipeline/data/regelverk.json, lager embeddings med
OpenAI (text-embedding-3-small, 1536 dimensjoner) og laster dem opp til
tabellen `regelverk` i Supabase (upsert på id).

Miljøvariabler (leses fra data-pipeline/.env):
    SUPABASE_URL
    SUPABASE_SERVICE_ROLE_KEY
    OPENAI_API_KEY

Bruk:
    python data-pipeline/scripts/last_opp_supabase.py
    python data-pipeline/scripts/last_opp_supabase.py --limit 5 --dry-run
    python data-pipeline/scripts/last_opp_supabase.py --sok "rømningsvei fra soverom i kjeller"
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
import time
from pathlib import Path

import requests
import tiktoken
from dotenv import load_dotenv
from openai import OpenAI

SCRIPT_DIR = Path(__file__).resolve().parent
PIPELINE_DIR = SCRIPT_DIR.parent
STANDARD_INNFIL = PIPELINE_DIR / "data" / "regelverk.json"
ENV_FIL = PIPELINE_DIR / ".env"

TABELL = "regelverk"
EMBEDDING_MODELL = "text-embedding-3-small"
EMBEDDING_DIM = 1536

# text-embedding-3-small tar maks 8191 tokens per input, og maks 300 000 tokens per forespørsel.
MAKS_TOKENS_PER_INPUT = 8000
MAKS_TOKENS_PER_FORESPORSEL = 250_000
MAKS_INPUTS_PER_FORESPORSEL = 100
UPSERT_BATCH = 50

FELTER = ["id", "forskrift", "kapittel", "paragraf", "tittel", "lovtekst", "veiledning", "kilde_url"]

log = logging.getLogger("last_opp_supabase")
_enc = tiktoken.get_encoding("cl100k_base")


def krev_env(navn: str) -> str:
    verdi = os.environ.get(navn)
    if not verdi:
        sys.exit(f"Mangler miljøvariabel {navn} (forventet i {ENV_FIL})")
    return verdi


def embedding_tekst(p: dict) -> tuple[str, int, bool]:
    """Bygger teksten som embeddes. Returnerer (tekst, antall tokens, ble_avkortet)."""
    tekst = (
        f"{p['forskrift']} {p['paragraf']} {p['tittel']}\n"
        f"{p.get('kapittel') or ''}\n\n"
        f"Lovtekst:\n{p['lovtekst']}\n\n"
        f"Veiledning:\n{p.get('veiledning') or ''}"
    ).strip()
    tokens = _enc.encode(tekst)
    if len(tokens) <= MAKS_TOKENS_PER_INPUT:
        return tekst, len(tokens), False
    return _enc.decode(tokens[:MAKS_TOKENS_PER_INPUT]), MAKS_TOKENS_PER_INPUT, True


def lag_embeddings(klient: OpenAI, tekster: list[str], token_antall: list[int]) -> list[list[float]]:
    """Embedder i batcher som holder seg innenfor OpenAIs grenser per forespørsel."""
    resultat: list[list[float]] = []
    i = 0
    while i < len(tekster):
        batch, sum_tokens = [], 0
        while (
            i + len(batch) < len(tekster)
            and len(batch) < MAKS_INPUTS_PER_FORESPORSEL
            and sum_tokens + token_antall[i + len(batch)] <= MAKS_TOKENS_PER_FORESPORSEL
        ):
            sum_tokens += token_antall[i + len(batch)]
            batch.append(tekster[i + len(batch)])

        for forsok in range(1, 6):
            try:
                svar = klient.embeddings.create(model=EMBEDDING_MODELL, input=batch)
                break
            except Exception as e:  # noqa: BLE001
                if forsok == 5:
                    raise
                log.warning("Embedding-feil (forsøk %d/5): %s", forsok, e)
                time.sleep(2 ** forsok)

        vektorer = [d.embedding for d in sorted(svar.data, key=lambda d: d.index)]
        resultat.extend(vektorer)
        log.info("Embeddet %d/%d (%d tokens i batch)", len(resultat), len(tekster), sum_tokens)
        i += len(batch)
    return resultat


class Supabase:
    """Minimal klient mot Supabases REST-API (PostgREST) – unngår tunge avhengigheter."""

    def __init__(self, url: str, nokkel: str):
        self.rest = url.rstrip("/") + "/rest/v1"
        self.session = requests.Session()
        self.session.headers.update({
            "apikey": nokkel,
            "Authorization": f"Bearer {nokkel}",
            "Content-Type": "application/json",
        })

    def _sjekk(self, resp: requests.Response) -> requests.Response:
        if not resp.ok:
            raise RuntimeError(f"Supabase-feil {resp.status_code}: {resp.text[:500]}")
        return resp

    def upsert(self, tabell: str, rader: list[dict], on_conflict: str = "id") -> None:
        self._sjekk(self.session.post(
            f"{self.rest}/{tabell}",
            params={"on_conflict": on_conflict},
            headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
            data=json.dumps(rader),
            timeout=120,
        ))

    def rpc(self, funksjon: str, args: dict) -> list[dict]:
        resp = self._sjekk(self.session.post(f"{self.rest}/rpc/{funksjon}", data=json.dumps(args), timeout=60))
        return resp.json()

    def antall(self, tabell: str) -> int:
        resp = self._sjekk(self.session.head(
            f"{self.rest}/{tabell}", params={"select": "id"}, headers={"Prefer": "count=exact"}, timeout=30,
        ))
        return int(resp.headers.get("content-range", "*/0").split("/")[-1])


def last_opp(sb: Supabase, rader: list[dict]) -> None:
    for start in range(0, len(rader), UPSERT_BATCH):
        batch = rader[start:start + UPSERT_BATCH]
        sb.upsert(TABELL, batch)
        log.info("Upsertet %d/%d rader", start + len(batch), len(rader))


def testsok(sb: Supabase, klient: OpenAI, sporsmal: str, antall: int = 5) -> list[dict]:
    vektor = klient.embeddings.create(model=EMBEDDING_MODELL, input=sporsmal).data[0].embedding
    return sb.rpc("match_regelverk", {"query_embedding": vektor, "query_text": sporsmal, "match_count": antall})


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Last opp regelverk med embeddings til Supabase.")
    parser.add_argument("--innfil", type=Path, default=STANDARD_INNFIL)
    parser.add_argument("--limit", type=int, default=None, help="Bare de N første paragrafene (for testing)")
    parser.add_argument("--dry-run", action="store_true", help="Lag embeddings, men ikke last opp")
    parser.add_argument("--sok", metavar="TEKST", help="Kjør bare et testsøk mot match_regelverk")
    parser.add_argument("--antall", type=int, default=5, help="Antall treff i testsøk (standard: 5)")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s", datefmt="%H:%M:%S")
    for stoyende in ("httpx", "httpcore", "openai"):
        logging.getLogger(stoyende).setLevel(logging.WARNING)

    load_dotenv(ENV_FIL)
    openai_klient = OpenAI(api_key=krev_env("OPENAI_API_KEY"))
    sb = Supabase(krev_env("SUPABASE_URL"), krev_env("SUPABASE_SERVICE_ROLE_KEY"))

    if args.sok:
        treff = testsok(sb, openai_klient, args.sok, args.antall)
        if not treff:
            print("Ingen treff.")
        for t in treff:
            score = {k: v for k, v in t.items() if isinstance(v, (int, float)) and k != "id"}
            print(f"{t.get('forskrift')} {t.get('paragraf')} {t.get('tittel')}  {score}")
        return 0

    data = json.loads(args.innfil.read_text(encoding="utf-8"))
    paragrafer = [p for p in data["paragrafer"] if p.get("lovtekst")]
    if args.limit:
        paragrafer = paragrafer[: args.limit]
    log.info("Leste %d paragrafer fra %s", len(paragrafer), args.innfil)

    tekster, tokens = [], []
    for p in paragrafer:
        tekst, n, avkortet = embedding_tekst(p)
        if avkortet:
            log.info("Avkortet embedding-tekst for %s %s til %d tokens", p["forskrift"], p["paragraf"], n)
        tekster.append(tekst)
        tokens.append(n)
    log.info("Totalt %d tokens som skal embeddes", sum(tokens))

    vektorer = lag_embeddings(openai_klient, tekster, tokens)
    assert all(len(v) == EMBEDDING_DIM for v in vektorer), "Uventet embedding-dimensjon"

    rader = [{**{f: p.get(f) for f in FELTER}, "embedding": v} for p, v in zip(paragrafer, vektorer)]

    if args.dry_run:
        log.info("Dry run – lastet ikke opp %d rader", len(rader))
        return 0

    last_opp(sb, rader)
    log.info("Ferdig: lastet opp %d rader. Tabellen %s har nå %d rader.", len(rader), TABELL, sb.antall(TABELL))
    return 0


if __name__ == "__main__":
    sys.exit(main())
