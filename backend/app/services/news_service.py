import httpx
from datetime import datetime, timedelta
from app.config import settings


def fetch_news(ticker: str, company_name: str) -> list[dict]:
    """
    Fetch last 30 days of news articles for a given ticker/company.
    Returns list of articles with title, description, url, publishedAt.
    """
    if not settings.news_api_key:
        return []

    # Clean ticker for search — remove .NS suffix
    search_query = company_name if company_name and company_name != ticker else ticker.replace(".NS", "")

    from_date = (datetime.now() - timedelta(days=30)).strftime("%Y-%m-%d")
    to_date = datetime.now().strftime("%Y-%m-%d")

    try:
        response = httpx.get(
            "https://newsapi.org/v2/everything",
            params={
                "q": search_query,
                "from": from_date,
                "to": to_date,
                "language": "en",
                "sortBy": "relevancy",
                "pageSize": 15,
                "apiKey": settings.news_api_key,
            },
            timeout=10.0
        )
        data = response.json()
        if data.get("status") != "ok":
            return []

        articles = []
        for a in data.get("articles", []):
            if not a.get("title") or a["title"] == "[Removed]":
                continue
            articles.append({
                "title": a.get("title", ""),
                "description": a.get("description", ""),
                "url": a.get("url", ""),
                "source": a.get("source", {}).get("name", ""),
                "published_at": a.get("publishedAt", ""),
            })
        return articles

    except Exception as e:
        print(f"News fetch error: {e}")
        return []