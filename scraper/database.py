"""
Database module - gestion du stockage SQLite via SQLAlchemy.
"""
from datetime import datetime
from sqlalchemy import (
    create_engine, Column, Integer, String, Text, DateTime, Float, Index
)
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from sqlalchemy.exc import SQLAlchemyError

Base = declarative_base()


class ScrapedPage(Base):
    """Représente une page web scrapée."""
    __tablename__ = "scraped_pages"

    id = Column(Integer, primary_key=True, autoincrement=True)
    url = Column(String(2048), nullable=False, unique=True)
    title = Column(String(512))
    status_code = Column(Integer)
    scraped_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index("ix_scraped_pages_url", "url"),
        Index("ix_scraped_pages_scraped_at", "scraped_at"),
    )

    def __repr__(self) -> str:
        return f"<ScrapedPage id={self.id} url={self.url!r}>"


class ScrapedItem(Base):
    """Représente un élément extrait d'une page scrapée."""
    __tablename__ = "scraped_items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    page_id = Column(Integer, nullable=False)
    url = Column(String(2048), nullable=False)
    selector = Column(String(256))
    field = Column(String(128), nullable=False)
    value = Column(Text)
    numeric_value = Column(Float)
    created_at = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (
        Index("ix_scraped_items_url", "url"),
        Index("ix_scraped_items_field", "field"),
    )

    def __repr__(self) -> str:
        return f"<ScrapedItem field={self.field!r} value={self.value!r}>"


class Database:
    """Gestionnaire de base de données SQLite."""

    def __init__(self, db_url: str = "sqlite:///scraper.db") -> None:
        self.engine = create_engine(db_url, echo=False)
        Base.metadata.create_all(self.engine)
        self._Session = sessionmaker(bind=self.engine)

    def get_session(self) -> Session:
        return self._Session()

    # ------------------------------------------------------------------
    # Pages
    # ------------------------------------------------------------------

    def upsert_page(self, url: str, title: str | None, status_code: int) -> ScrapedPage:
        """Insère ou met à jour une page dans la BDD."""
        with self.get_session() as session:
            page = session.query(ScrapedPage).filter_by(url=url).first()
            if page is None:
                page = ScrapedPage(url=url, title=title, status_code=status_code)
                session.add(page)
            else:
                page.title = title
                page.status_code = status_code
                page.scraped_at = datetime.utcnow()
            session.commit()
            session.refresh(page)
            return page

    def get_all_pages(self) -> list[ScrapedPage]:
        with self.get_session() as session:
            return session.query(ScrapedPage).order_by(ScrapedPage.scraped_at.desc()).all()

    # ------------------------------------------------------------------
    # Items
    # ------------------------------------------------------------------

    def save_item(
        self,
        page_id: int,
        url: str,
        field: str,
        value: str,
        selector: str | None = None,
    ) -> ScrapedItem:
        """Enregistre un élément extrait dans la BDD."""
        numeric = None
        try:
            numeric = float(value.replace(",", ".").replace(" ", ""))
        except (ValueError, AttributeError):
            pass

        with self.get_session() as session:
            item = ScrapedItem(
                page_id=page_id,
                url=url,
                field=field,
                value=value,
                selector=selector,
                numeric_value=numeric,
            )
            session.add(item)
            session.commit()
            session.refresh(item)
            return item

    def get_items_by_url(self, url: str) -> list[ScrapedItem]:
        with self.get_session() as session:
            return (
                session.query(ScrapedItem)
                .filter_by(url=url)
                .order_by(ScrapedItem.created_at.desc())
                .all()
            )

    def get_items_by_field(self, field: str) -> list[ScrapedItem]:
        with self.get_session() as session:
            return (
                session.query(ScrapedItem)
                .filter_by(field=field)
                .order_by(ScrapedItem.created_at.desc())
                .all()
            )

    def stats(self) -> dict:
        """Retourne des statistiques sur la BDD."""
        with self.get_session() as session:
            return {
                "pages": session.query(ScrapedPage).count(),
                "items": session.query(ScrapedItem).count(),
            }
