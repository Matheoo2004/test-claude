"""Outil de scraping web avec stockage en base de données."""
from .scraper import Scraper
from .database import Database

__all__ = ["Scraper", "Database"]
