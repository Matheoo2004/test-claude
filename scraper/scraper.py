"""
Module de scraping - extraction de données via requests + BeautifulSoup.
"""
import time
import logging
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

from .database import Database

logger = logging.getLogger(__name__)


@dataclass
class ScrapeRule:
    """Règle d'extraction pour un champ donné."""
    field: str            # Nom du champ à stocker
    selector: str         # Sélecteur CSS
    attribute: str = "text"  # "text" ou nom d'attribut HTML (href, src, …)
    multiple: bool = False    # True = extraire tous les éléments correspondants


@dataclass
class ScrapeConfig:
    """Configuration d'un job de scraping."""
    urls: list[str]
    rules: list[ScrapeRule]
    delay: float = 1.0           # Délai entre les requêtes (secondes)
    timeout: int = 10            # Timeout HTTP (secondes)
    max_retries: int = 3         # Nombre de tentatives en cas d'échec
    user_agent: str = (
        "Mozilla/5.0 (compatible; ScraperBot/1.0)"
    )
    follow_links: bool = False   # Suivre les liens trouvés sur la page
    link_selector: str = "a[href]"  # Sélecteur pour les liens à suivre
    max_pages: int = 100         # Limite de pages en mode follow_links


class Scraper:
    """
    Scraper web générique.

    Exemple d'utilisation :
    >>> from scraper import Scraper, Database
    >>> from scraper.scraper import ScrapeConfig, ScrapeRule
    >>> db = Database()
    >>> config = ScrapeConfig(
    ...     urls=["https://example.com"],
    ...     rules=[ScrapeRule(field="titre", selector="h1")],
    ... )
    >>> scraper = Scraper(db=db, config=config)
    >>> scraper.run()
    """

    def __init__(self, db: Database, config: ScrapeConfig) -> None:
        self.db = db
        self.config = config
        self._session = requests.Session()
        self._session.headers.update({"User-Agent": config.user_agent})
        self._visited: set[str] = set()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def run(self) -> dict[str, Any]:
        """Lance le scraping de toutes les URLs configurées."""
        results: list[dict] = []
        queue = list(self.config.urls)

        while queue:
            url = queue.pop(0)
            if url in self._visited:
                continue
            if len(self._visited) >= self.config.max_pages:
                logger.warning("Limite max_pages=%d atteinte", self.config.max_pages)
                break

            self._visited.add(url)
            result = self._scrape_url(url)
            if result:
                results.append(result)
                if self.config.follow_links:
                    new_links = self._extract_links(result["html"], url)
                    queue.extend(l for l in new_links if l not in self._visited)

            if queue:
                time.sleep(self.config.delay)

        return {
            "scraped": len(results),
            "visited": len(self._visited),
            "results": results,
        }

    def scrape_one(self, url: str) -> dict | None:
        """Scrape une seule URL et retourne les données extraites."""
        return self._scrape_url(url)

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    def _fetch(self, url: str) -> requests.Response | None:
        """Effectue la requête HTTP avec retry."""
        for attempt in range(1, self.config.max_retries + 1):
            try:
                response = self._session.get(url, timeout=self.config.timeout)
                response.raise_for_status()
                return response
            except requests.RequestException as exc:
                logger.warning("Tentative %d/%d échouée pour %s : %s",
                               attempt, self.config.max_retries, url, exc)
                if attempt < self.config.max_retries:
                    time.sleep(2 ** attempt)
        return None

    def _scrape_url(self, url: str) -> dict | None:
        """Scrape une URL et enregistre les données en BDD."""
        logger.info("Scraping : %s", url)
        response = self._fetch(url)
        if response is None:
            return None

        soup = BeautifulSoup(response.text, "lxml")
        title = soup.title.string.strip() if soup.title else None

        page = self.db.upsert_page(url=url, title=title, status_code=response.status_code)

        extracted: dict[str, Any] = {"url": url, "title": title, "items": {}}

        for rule in self.config.rules:
            elements = soup.select(rule.selector)
            if not elements:
                logger.debug("Aucun élément pour le sélecteur '%s' sur %s", rule.selector, url)
                continue

            targets = elements if rule.multiple else [elements[0]]
            values = []
            for el in targets:
                if rule.attribute == "text":
                    value = el.get_text(strip=True)
                else:
                    value = el.get(rule.attribute, "")
                if value:
                    values.append(value)
                    self.db.save_item(
                        page_id=page.id,
                        url=url,
                        field=rule.field if not rule.multiple else f"{rule.field}[]",
                        value=value,
                        selector=rule.selector,
                    )

            extracted["items"][rule.field] = values if rule.multiple else (values[0] if values else None)

        extracted["html"] = response.text
        return extracted

    def _extract_links(self, html: str, base_url: str) -> list[str]:
        """Extrait et normalise les liens présents sur la page."""
        soup = BeautifulSoup(html, "lxml")
        base_domain = urlparse(base_url).netloc
        links = []
        for tag in soup.select(self.config.link_selector):
            href = tag.get("href", "")
            full_url = urljoin(base_url, href)
            parsed = urlparse(full_url)
            # Rester sur le même domaine
            if parsed.netloc == base_domain and parsed.scheme in ("http", "https"):
                links.append(full_url.split("#")[0])  # Ignorer les ancres
        return list(dict.fromkeys(links))  # Dédupliquer en conservant l'ordre
