from transformers import pipeline
import functools

# Load FinBERT once at startup and cache it
@functools.lru_cache(maxsize=1)
def get_sentiment_pipeline():
    """
    Load FinBERT — a BERT model fine-tuned on financial text.
    Cached so it only loads once per server session.
    """
    return pipeline(
        "text-classification",
        model="ProsusAI/finbert",
        tokenizer="ProsusAI/finbert",
        top_k=None  # return all scores
    )


def analyze_sentiment(text: str) -> dict:
    """
    Run FinBERT on a single piece of text.
    Returns: { label: 'positive'|'negative'|'neutral', score: float, all_scores: dict }
    """
    if not text or len(text.strip()) < 10:
        return {"label": "neutral", "score": 0.0, "all_scores": {}}

    try:
        pipe = get_sentiment_pipeline()
        # Truncate to 512 tokens max (BERT limit)
        text = text[:512]
        results = pipe(text)

        # results is a list of lists — [[{label, score}, ...]]
        scores = {r["label"]: r["score"] for r in results[0]}

        # Pick the highest scoring label
        best_label = max(scores, key=scores.get)
        best_score = scores[best_label]

        return {
            "label": best_label,
            "score": round(best_score, 4),
            "all_scores": {k: round(v, 4) for k, v in scores.items()}
        }
    except Exception as e:
        print(f"Sentiment analysis error: {e}")
        return {"label": "neutral", "score": 0.0, "all_scores": {}}


def analyze_articles(articles: list[dict]) -> dict:
    """
    Run FinBERT on a list of news articles.
    Returns aggregated signal + per-article sentiment.
    """
    if not articles:
        return {
            "signal": "Neutral",
            "signal_score": 0.0,
            "positive_count": 0,
            "negative_count": 0,
            "neutral_count": 0,
            "articles_analyzed": 0,
            "articles": []
        }

    analyzed = []
    positive_score = 0.0
    negative_score = 0.0
    neutral_score = 0.0
    counts = {"positive": 0, "negative": 0, "neutral": 0}

    for article in articles:
        # Combine title + description for richer signal
        text = f"{article.get('title', '')}. {article.get('description', '')}"
        sentiment = analyze_sentiment(text)

        counts[sentiment["label"]] += 1
        all_scores = sentiment.get("all_scores", {})
        positive_score += all_scores.get("positive", 0)
        negative_score += all_scores.get("negative", 0)
        neutral_score += all_scores.get("neutral", 0)

        analyzed.append({
            **article,
            "sentiment": sentiment["label"],
            "sentiment_score": sentiment["score"],
            "all_scores": sentiment["all_scores"],
        })

    n = len(articles)
    avg_positive = positive_score / n
    avg_negative = negative_score / n

    # Compute net sentiment score (-1 to +1)
    net_score = avg_positive - avg_negative

    if net_score > 0.2:
        signal = "Bullish"
    elif net_score > 0.05:
        signal = "Mildly Bullish"
    elif net_score < -0.2:
        signal = "Bearish"
    elif net_score < -0.05:
        signal = "Mildly Bearish"
    else:
        signal = "Neutral"

    return {
        "signal": signal,
        "signal_score": round(net_score, 4),
        "positive_count": counts["positive"],
        "negative_count": counts["negative"],
        "neutral_count": counts["neutral"],
        "articles_analyzed": n,
        "articles": analyzed,
    }