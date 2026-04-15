#!/usr/bin/env python3
"""
CLI de l'outil de scraping - stockage en base de données SQLite.

Usage :
    python main.py scrape --url https://example.com --field titre --selector h1
    python main.py scrape --url https://example.com --config config.json
    python main.py list-pages
    python main.py list-items --url https://example.com
    python main.py stats
"""
import json
import logging
import sys
from pathlib import Path

import click
from rich.console import Console
from rich.table import Table
from rich import print as rprint

from scraper import Scraper, Database
from scraper.scraper import ScrapeConfig, ScrapeRule

console = Console()
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%H:%M:%S",
)


def _build_config_from_args(
    urls: tuple[str, ...],
    fields: tuple[str, ...],
    selectors: tuple[str, ...],
    attributes: tuple[str, ...],
    delay: float,
    timeout: int,
    retries: int,
    follow_links: bool,
    max_pages: int,
) -> ScrapeConfig:
    """Construit un ScrapeConfig à partir des arguments CLI."""
    if len(fields) != len(selectors):
        console.print("[red]Erreur : --field et --selector doivent être en nombre égal.[/red]")
        sys.exit(1)

    attrs = list(attributes) + ["text"] * (len(fields) - len(attributes))
    rules = [
        ScrapeRule(field=f, selector=s, attribute=a)
        for f, s, a in zip(fields, selectors, attrs)
    ]
    return ScrapeConfig(
        urls=list(urls),
        rules=rules,
        delay=delay,
        timeout=timeout,
        max_retries=retries,
        follow_links=follow_links,
        max_pages=max_pages,
    )


@click.group()
@click.option("--db", default="scraper.db", show_default=True, help="Chemin vers la base SQLite.")
@click.pass_context
def cli(ctx: click.Context, db: str) -> None:
    """Outil de scraping web avec stockage en base de données."""
    ctx.ensure_object(dict)
    ctx.obj["db"] = Database(f"sqlite:///{db}")


# ---------------------------------------------------------------------------
# scrape
# ---------------------------------------------------------------------------

@cli.command()
@click.option("--url", "-u", multiple=True, required=False, help="URL(s) à scraper.")
@click.option("--field", "-f", multiple=True, help="Nom du champ à extraire.")
@click.option("--selector", "-s", multiple=True, help="Sélecteur CSS correspondant.")
@click.option("--attribute", "-a", multiple=True, default=(), help="Attribut HTML (défaut : text).")
@click.option("--config", "-c", type=click.Path(exists=True), help="Fichier JSON de configuration.")
@click.option("--delay", default=1.0, show_default=True, help="Délai entre requêtes (s).")
@click.option("--timeout", default=10, show_default=True, help="Timeout HTTP (s).")
@click.option("--retries", default=3, show_default=True, help="Tentatives max par URL.")
@click.option("--follow-links", is_flag=True, help="Suivre les liens sur les pages visitées.")
@click.option("--max-pages", default=100, show_default=True, help="Limite de pages (follow-links).")
@click.pass_context
def scrape(
    ctx: click.Context,
    url: tuple[str, ...],
    field: tuple[str, ...],
    selector: tuple[str, ...],
    attribute: tuple[str, ...],
    config: str | None,
    delay: float,
    timeout: int,
    retries: int,
    follow_links: bool,
    max_pages: int,
) -> None:
    """Lance le scraping des URLs spécifiées."""
    db: Database = ctx.obj["db"]

    if config:
        raw = json.loads(Path(config).read_text())
        rules = [ScrapeRule(**r) for r in raw.get("rules", [])]
        cfg = ScrapeConfig(
            urls=raw.get("urls", list(url)),
            rules=rules,
            delay=raw.get("delay", delay),
            timeout=raw.get("timeout", timeout),
            max_retries=raw.get("max_retries", retries),
            follow_links=raw.get("follow_links", follow_links),
            max_pages=raw.get("max_pages", max_pages),
        )
    else:
        if not url:
            console.print("[red]Erreur : fournissez au moins une --url ou un --config.[/red]")
            sys.exit(1)
        cfg = _build_config_from_args(
            url, field, selector, attribute, delay, timeout, retries, follow_links, max_pages
        )

    scraper = Scraper(db=db, config=cfg)

    with console.status("[bold green]Scraping en cours…"):
        summary = scraper.run()

    console.print(f"\n[bold green]Terminé ![/bold green] "
                  f"{summary['scraped']} page(s) scrapée(s) sur {summary['visited']} visitée(s).")

    # Afficher un aperçu des données extraites
    for result in summary["results"]:
        if not result:
            continue
        console.print(f"\n[bold cyan]{result['url']}[/bold cyan]")
        console.print(f"  Titre : {result.get('title', 'N/A')}")
        for key, val in result.get("items", {}).items():
            console.print(f"  {key} : {val}")


# ---------------------------------------------------------------------------
# list-pages
# ---------------------------------------------------------------------------

@cli.command("list-pages")
@click.pass_context
def list_pages(ctx: click.Context) -> None:
    """Liste toutes les pages scrapées dans la base."""
    db: Database = ctx.obj["db"]
    pages = db.get_all_pages()

    if not pages:
        console.print("[yellow]Aucune page en base.[/yellow]")
        return

    table = Table(title="Pages scrapées", show_lines=True)
    table.add_column("ID", style="dim", width=6)
    table.add_column("URL", style="cyan", no_wrap=False)
    table.add_column("Titre", style="white")
    table.add_column("HTTP", style="green", width=6)
    table.add_column("Date", style="magenta", width=20)

    for p in pages:
        table.add_row(
            str(p.id),
            p.url,
            p.title or "",
            str(p.status_code or ""),
            str(p.scraped_at)[:19],
        )

    console.print(table)


# ---------------------------------------------------------------------------
# list-items
# ---------------------------------------------------------------------------

@cli.command("list-items")
@click.option("--url", "-u", help="Filtrer par URL.")
@click.option("--field", "-f", help="Filtrer par nom de champ.")
@click.pass_context
def list_items(ctx: click.Context, url: str | None, field: str | None) -> None:
    """Liste les éléments extraits stockés en base."""
    db: Database = ctx.obj["db"]

    if url:
        items = db.get_items_by_url(url)
    elif field:
        items = db.get_items_by_field(field)
    else:
        console.print("[yellow]Précisez --url ou --field pour filtrer.[/yellow]")
        sys.exit(1)

    if not items:
        console.print("[yellow]Aucun élément trouvé.[/yellow]")
        return

    table = Table(title="Éléments extraits", show_lines=True)
    table.add_column("ID", style="dim", width=6)
    table.add_column("Champ", style="cyan", width=20)
    table.add_column("Valeur", style="white")
    table.add_column("Sélecteur", style="dim")
    table.add_column("Date", style="magenta", width=20)

    for item in items:
        table.add_row(
            str(item.id),
            item.field,
            (item.value or "")[:120],
            item.selector or "",
            str(item.created_at)[:19],
        )

    console.print(table)


# ---------------------------------------------------------------------------
# stats
# ---------------------------------------------------------------------------

@cli.command()
@click.pass_context
def stats(ctx: click.Context) -> None:
    """Affiche les statistiques de la base de données."""
    db: Database = ctx.obj["db"]
    s = db.stats()
    console.print("\n[bold]Statistiques de la base de données[/bold]")
    console.print(f"  Pages scrapées : [green]{s['pages']}[/green]")
    console.print(f"  Éléments stockés : [green]{s['items']}[/green]\n")


# ---------------------------------------------------------------------------
# init-config
# ---------------------------------------------------------------------------

@cli.command("init-config")
@click.argument("output", default="config.json")
def init_config(output: str) -> None:
    """Génère un fichier de configuration JSON d'exemple."""
    example = {
        "urls": ["https://example.com"],
        "rules": [
            {"field": "titre", "selector": "h1", "attribute": "text", "multiple": False},
            {"field": "liens", "selector": "a", "attribute": "href", "multiple": True},
            {"field": "paragraphes", "selector": "p", "attribute": "text", "multiple": True},
        ],
        "delay": 1.5,
        "timeout": 10,
        "max_retries": 3,
        "follow_links": False,
        "max_pages": 50,
    }
    Path(output).write_text(json.dumps(example, indent=2, ensure_ascii=False))
    console.print(f"[green]Fichier de configuration créé : {output}[/green]")


if __name__ == "__main__":
    cli()
