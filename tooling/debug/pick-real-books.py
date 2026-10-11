#!/usr/bin/env python3
"""Pêche de VRAIS books dans les fichiers de publication d'un jeu Math.

LECTURE SEULE sur `math/`. Aucun book n'est fabriqué, complété ni corrigé :
chaque fichier écrit est un book tel que le RGS le servirait, copié depuis
`library/publish_files/books_<mode>.jsonl.zst`.

Deux usages, décrits dans le fichier de configuration de l'app :

  scenarios   un book précis par situation (« Bonus avec retrigger », « Rage »…),
              choisi par des critères DÉCLARATIFS sur ses events — le premier
              book conforme par ordre d'ID, donc déterministe
  pools       un échantillon aléatoire (graine fixe) parmi les books d'un mode,
              pour enchaîner des spins comme en jeu réel

Critères disponibles (tous facultatifs, combinés en ET) :

  criteria        liste des criteria Math acceptés (`"0"`, `"basegame"`…)
  has / lacks     types d'events présents / absents
  count           {type: [min, max]} — nombre d'events de ce type
  fieldMax        [{type, field, min, max}] — valeur MAX du champ sur les events
                  de ce type (listes imbriquées aplaties : grilles…)
  fieldEquals     [{type, field, value}] — au moins un event avec cette valeur
  payout          [min, max] sur `payoutMultiplier`

Aucun nom propre à un jeu ici : la configuration vit à côté du Debug Panel.

    python tooling/debug/pick-real-books.py \\
        --math-game math/games/0_0_bite_bloom \\
        --config apps/bite-bloom/src/dev/realBooks.config.json \\
        --out apps/bite-bloom/src/dev/real-books
"""

import argparse
import io
import json
import random
import shutil
import sys
from pathlib import Path

import zstandard


def iter_books(game_dir: Path, mode: str):
    path = game_dir / "library" / "publish_files" / f"books_{mode}.jsonl.zst"
    if not path.exists():
        sys.exit(f"Books absents : {path} — lancer la simulation du jeu.")
    with open(path, "rb") as raw, zstandard.ZstdDecompressor().stream_reader(raw) as stream:
        for line in io.TextIOWrapper(stream, encoding="utf-8"):
            line = line.strip()
            if line:
                yield json.loads(line)


def numbers(value):
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from numbers(item)


def matches(book: dict, rule: dict) -> bool:
    events = book["events"]
    types = [event["type"] for event in events]

    if "criteria" in rule and str(book.get("criteria")) not in rule["criteria"]:
        return False
    if any(t not in types for t in rule.get("has", [])):
        return False
    if any(t in types for t in rule.get("lacks", [])):
        return False
    for event_type, (low, high) in rule.get("count", {}).items():
        if not low <= types.count(event_type) <= high:
            return False
    for spec in rule.get("fieldMax", []):
        values = [n for e in events if e["type"] == spec["type"] for n in numbers(e.get(spec["field"]))]
        top = max(values) if values else None
        if top is None or top < spec.get("min", float("-inf")) or top > spec.get("max", float("inf")):
            return False
    for spec in rule.get("fieldEquals", []):
        if not any(e["type"] == spec["type"] and e.get(spec["field"]) == spec["value"] for e in events):
            return False
    if "payout" in rule:
        low, high = rule["payout"]
        if not low <= book["payoutMultiplier"] <= high:
            return False
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--math-game", required=True)
    parser.add_argument("--config", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    game_dir = Path(args.math_game)
    config = json.loads(Path(args.config).read_text(encoding="utf-8"))
    out = Path(args.out)

    found: dict = {}
    pools: dict = {}
    for mode in sorted({rule["mode"] for rule in config["scenarios"] + config.get("pools", [])}):
        scenario_rules = [rule for rule in config["scenarios"] if rule["mode"] == mode]
        pool_rules = [rule for rule in config.get("pools", []) if rule["mode"] == mode]
        candidates = {rule["name"]: [] for rule in pool_rules}
        for book in iter_books(game_dir, mode):
            for rule in scenario_rules:
                if rule["name"] not in found and matches(book, rule):
                    found[rule["name"]] = book
            for rule in pool_rules:
                if matches(book, rule):
                    candidates[rule["name"]].append(book)
        for rule in pool_rules:
            pool = candidates[rule["name"]]
            random.Random(rule.get("seed", 0)).shuffle(pool)
            pools[rule["name"]] = pool[: rule["sample"]]

    missing = [rule["name"] for rule in config["scenarios"] if rule["name"] not in found]
    if missing:
        sys.exit(f"Aucun book réel pour : {', '.join(missing)} — élargir les critères ou la simulation.")

    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    entries = []
    for rule in config["scenarios"]:
        book = found[rule["name"]]
        (out / f"{rule['name']}.json").write_text(json.dumps(book, separators=(",", ":")), encoding="utf-8")
        entries.append({"name": rule["name"], "label": rule["label"], "mode": rule["mode"], "id": book["id"]})
    for name, books in pools.items():
        (out / f"pool-{name}.json").write_text(json.dumps(books, separators=(",", ":")), encoding="utf-8")

    lines = [
        "// GÉNÉRÉ par tooling/debug/pick-real-books.py — ne pas éditer à la main.",
        "// Vrais books des fichiers de publication Math, copiés sans modification.",
        "",
        "export const realScenarios = [",
    ]
    for entry in entries:
        lines.append(
            f"\t{{ name: {json.dumps(entry['name'])}, label: {json.dumps(entry['label'], ensure_ascii=False)}, "
            f"mode: {json.dumps(entry['mode'])}, bookId: {entry['id']}, "
            f"load: () => import('./{entry['name']}.json').then((m) => m.default) }},"
        )
    lines.append("] as const;")
    lines.append("")
    lines.append("export const realPools = {")
    for name in pools:
        lines.append(f"\t{json.dumps(name)}: () => import('./pool-{name}.json').then((m) => m.default),")
    lines.append("} as const;")
    (out / "index.ts").write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(f"{len(entries)} scénarios, " + ", ".join(f"{n} : {len(b)} books" for n, b in pools.items()))
    for entry in entries:
        print(f"  {entry['name']:<28} book {entry['id']}")


if __name__ == "__main__":
    main()
